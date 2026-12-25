import { useCallback, useEffect, useRef, useState } from 'react'
import { useReactFlow, useViewportStore, type NodeProps } from '@xyflow/react'
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import type { Adapter } from '@shared/workspace'
import { ROLES } from '@shared/roles'
import { AgentLogo } from '@/components/AgentLogo'
import { ChangesDialog } from '@/components/ChangesDialog'
import { StatusDot, type TerminalStatus } from '@/components/StatusDot'
import { errorMessage } from '@/lib/errors'
import { hasModifier } from '@/lib/keys'
import { prefersReducedMotion } from '@/lib/motion'
import { TERMINAL_MIN, type TerminalFlowNode } from '@/store/nodes'
import { useRuntime } from '@/store/runtime'
import { useWorkspace } from '@/store/workspace'
import { NodeFrame } from './NodeFrame'
import { isInteractiveZoom, isReadableZoom, snapViewport } from './viewport'

const FONT_SIZE = 14
/** The system's own terminal fonts and xterm's default colors, so CLIs draw as they expect. */
const FONT = '"Cascadia Mono", Consolas, Menlo, monospace'

interface MouseService {
  getCoords(event: MouseEvent, element: HTMLElement, ...rest: unknown[]): unknown
  getMouseReportCoords(event: MouseEvent, element: HTMLElement): unknown
}

/**
 * The canvas scales the terminal as a whole, but xterm measures the mouse in screen pixels.
 * This gives it the position the mouse would have at 100%. No public API covers it.
 */
function scaleMouse(term: Terminal): void {
  const service = (term as unknown as { _core?: { _mouseService?: MouseService } })._core?._mouseService
  if (!service) return
  const unscaled = (event: MouseEvent, element: HTMLElement) => {
    const rect = element.getBoundingClientRect()
    const scale = rect.width / element.offsetWidth || 1
    return {
      clientX: rect.left + (event.clientX - rect.left) / scale,
      clientY: rect.top + (event.clientY - rect.top) / scale,
    } as MouseEvent
  }
  const { getCoords, getMouseReportCoords } = service
  service.getCoords = (event, element, ...rest) => getCoords.call(service, unscaled(event, element), element, ...rest)
  service.getMouseReportCoords = (event, element) => getMouseReportCoords.call(service, unscaled(event, element), element)
}

const KIND: Record<Adapter, string> = { shell: 'Shell', claude: 'Claude', codex: 'GPT', gemini: 'Gemini', opencode: 'OpenCode' }

function KindLabel({ adapter }: { adapter: Adapter }) {
  return (
    <>
      <span className="text-accent">
        <AgentLogo adapter={adapter} size={13} />
      </span>
      {KIND[adapter]}
    </>
  )
}

export function TerminalNode({ id, data, selected, positionAbsoluteX, positionAbsoluteY, width, height }: NodeProps<TerminalFlowNode>) {
  const hostRef = useRef<HTMLDivElement>(null)
  const termRef = useRef<Terminal | null>(null)
  const [process, setProcess] = useState<'starting' | 'running' | 'exited'>('starting')
  const [label, setLabel] = useState('')
  const [generation, setGeneration] = useState(0)
  const [changes, setChanges] = useState<'review' | 'close' | null>(null)

  const workspaceId = useWorkspace((s) => s.meta?.id ?? '')
  const removeNode = useWorkspace((s) => s.removeNode)
  const agent = useRuntime((s) => s.agents[id])
  const focusRequest = useRuntime((s) => (s.focus?.nodeId === id ? s.focus.n : 0))
  const zoom = useViewportStore((s) => s.transform[2])
  const { setCenter, getViewport, setViewport } = useReactFlow()

  // Fixed for the life of the node; read when the process starts.
  const launchRef = useRef({ launch: data.launch, name: data.name, role: data.role, isolated: data.isolated })

  // One PTY per generation: restarting bumps the generation and starts over.
  useEffect(() => {
    const host = hostRef.current
    if (!host || !workspaceId) return
    let disposed = false
    const ptyId = crypto.randomUUID()
    const term = new Terminal({
      fontFamily: FONT,
      fontSize: FONT_SIZE,
      cursorBlink: true,
      macOptionIsMeta: true,
      scrollback: 5000,
    })
    const fit = new FitAddon()
    term.loadAddon(fit)
    // App shortcuts must not reach the program in the terminal.
    term.attachCustomKeyEventHandler((event) => !(hasModifier(event) && event.key.toLowerCase() === 'j'))

    const offData = window.orq.pty.onData((event) => {
      if (event.id === ptyId) term.write(event.data)
    })
    const offExit = window.orq.pty.onExit((event) => {
      if (event.id === ptyId) setProcess('exited')
    })
    term.onData((input) => window.orq.pty.write({ id: ptyId, data: input }))
    term.onResize(({ cols, rows }) => window.orq.pty.resize({ id: ptyId, cols, rows }))

    // Refit once the size settles: refitting on every pixel makes ConPTY redraw garbage.
    let settle: ReturnType<typeof setTimeout> | undefined
    const resize = new ResizeObserver(() => {
      clearTimeout(settle)
      settle = setTimeout(() => fit.fit(), 80)
    })

    // Measure cells only after the font is in, or the grid comes out wrong.
    void document.fonts.load(`14px ${FONT}`).then(async () => {
      if (disposed) return
      term.open(host)
      fit.fit()
      scaleMouse(term)
      resize.observe(host)
      termRef.current = term
      try {
        const { launch, name, role, isolated } = launchRef.current
        const size = { cols: term.cols, rows: term.rows }
        const created = await window.orq.pty.create({ id: ptyId, ...size, workspaceId, nodeId: id, name, role, launch, isolated })
        if (disposed) return
        if (created.windowsBuild) term.options.windowsPty = { backend: 'conpty', buildNumber: created.windowsBuild }
        setLabel(created.label)
        setProcess('running')
      } catch (error) {
        if (disposed) return
        term.write(`\r\n${errorMessage(error, 'Não foi possível abrir o terminal.')}\r\n`)
        setProcess('exited')
      }
    })

    return () => {
      disposed = true
      clearTimeout(settle)
      resize.disconnect()
      offData()
      offExit()
      window.orq.pty.kill(ptyId)
      termRef.current = null
      term.dispose()
    }
  }, [generation, workspaceId, id])

  /**
   * Brings the canvas to this terminal at 100%. The keyboard is handed over right away,
   * so nothing typed during the move is lost.
   */
  const focusTerminal = useCallback(async () => {
    termRef.current?.focus()
    const before = document.activeElement
    const w = width ?? 0
    const h = height ?? 0
    await setCenter(positionAbsoluteX + w / 2, positionAbsoluteY + h / 2, {
      zoom: 1,
      duration: prefersReducedMotion() ? 0 : 300,
    })
    await setViewport(snapViewport(getViewport()))
    // The move can end late, e.g. after the user opened a note: whoever took the keyboard keeps it.
    const now = document.activeElement
    if (!now || now === document.body || now === before) termRef.current?.focus()
  }, [setCenter, setViewport, getViewport, positionAbsoluteX, positionAbsoluteY, width, height])

  useEffect(() => {
    if (focusRequest) void focusTerminal()
    // Only a new request moves the canvas, not a node that merely moved.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRequest])

  const restart = () => {
    setProcess('starting')
    setGeneration((g) => g + 1)
  }

  // Away from 100% the first click picks the terminal, so the wheel can still zoom over the others.
  const readable = isReadableZoom(zoom)
  const usable = isInteractiveZoom(zoom) || (readable && selected)
  const isClaude = data.launch.adapter === 'claude'
  // The hooks know what Claude is doing; a shell is just running or not.
  const status: TerminalStatus =
    process === 'exited' ? 'exited' : isClaude && agent ? agent.state : process
  // The role also shows as text: color is never the only signal.
  const meta = [data.role ? ROLES[data.role].name : '', label, agent?.queued ? `${agent.queued} na fila` : '']
    .filter(Boolean)
    .join(' · ')

  return (
    <NodeFrame
      id={id}
      selected={selected}
      minWidth={TERMINAL_MIN.width}
      minHeight={TERMINAL_MIN.height}
      kind={<KindLabel adapter={data.launch.adapter} />}
      name={data.name}
      status={<StatusDot status={status} />}
      meta={meta}
      className={`role-${data.role ?? 'none'}`}
      actions={
        data.isolated && (
          <button
            type="button"
            className="nodrag shrink-0 rounded-full border border-line-strong px-2.5 py-0.5 text-meta font-semibold transition-colors duration-200 hover:border-fg"
            onClick={() => setChanges('review')}
          >
            Mudanças
          </button>
        )
      }
      onCloseRequest={data.isolated ? () => setChanges('close') : undefined}
      closeLabel="Encerrar terminal"
      confirmClose={status === 'exited' ? null : `Encerrar ${data.name}? O processo será finalizado.`}
      onClose={() => removeNode(id)}
    >
      {changes && (
        <ChangesDialog
          workspaceId={workspaceId}
          nodeId={id}
          name={data.name}
          closing={changes === 'close'}
          onClose={() => setChanges(null)}
          onRemoved={() => removeNode(id)}
        />
      )}
      <div className="absolute inset-0 bg-black">
        {/* xterm measures this element, so the spacing lives in the insets, never as padding. It is
            drawn once, as text, and only scaled by the canvas: zooming never changes its content. */}
        <div
          ref={hostRef}
          className={`terminal-host nodrag absolute inset-x-2.5 inset-y-2 overflow-hidden ${usable ? 'nowheel nopan' : 'pointer-events-none'}`}
        />
      </div>

      {!usable && (
        <button
          type="button"
          className="group absolute inset-0 flex cursor-text items-end justify-center pb-4"
          aria-label={`Usar ${data.name}`}
          onClick={() => (readable ? termRef.current?.focus() : void focusTerminal())}
        >
          {/* Too small to read: a click goes there instead. */}
          {!readable && (
            <span className="btn-primary opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
              Abrir em 100%
            </span>
          )}
        </button>
      )}

      {status === 'exited' && (
        <div className="nodrag absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 border-t border-line bg-surface px-3 py-2">
          <span className="text-meta text-muted">{isClaude ? 'O Claude foi encerrado.' : 'O processo terminou.'}</span>
          <button type="button" className="btn-secondary" onClick={restart}>
            {isClaude ? 'Retomar sessão' : 'Reiniciar terminal'}
          </button>
        </div>
      )}
    </NodeFrame>
  )
}
