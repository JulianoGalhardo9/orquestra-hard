import { useCallback, useEffect, useRef, useState } from 'react'
import { useReactFlow, useViewportStore, type NodeProps } from '@xyflow/react'
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import { WebglAddon } from '@xterm/addon-webgl'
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
import { snapViewport, terminalMode } from './viewport'

const SUMMARY_LINES = 8
/** The system's own terminal fonts and xterm's default colors, so CLIs draw as they expect. */
const FONT = '"Cascadia Mono", Consolas, Menlo, monospace'

/** Last non-empty lines of the buffer, for the zoomed-out summary. */
function tailLines(term: Terminal, count: number): string[] {
  const buffer = term.buffer.active
  const lines: string[] = []
  for (let y = buffer.baseY + buffer.cursorY; y >= 0 && lines.length < count; y--) {
    const text = buffer.getLine(y)?.translateToString(true) ?? ''
    if (text.trim()) lines.unshift(text)
  }
  return lines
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
  const fitRef = useRef<FitAddon | null>(null)
  const [process, setProcess] = useState<'starting' | 'running' | 'exited'>('starting')
  const [label, setLabel] = useState('')
  const [generation, setGeneration] = useState(0)
  const [ready, setReady] = useState(false)
  const [changes, setChanges] = useState<'review' | 'close' | null>(null)
  const [summary, setSummary] = useState<string[]>([])

  const workspaceId = useWorkspace((s) => s.meta?.id ?? '')
  const removeNode = useWorkspace((s) => s.removeNode)
  const agent = useRuntime((s) => s.agents[id])
  const focusRequest = useRuntime((s) => (s.focus?.nodeId === id ? s.focus.n : 0))
  const zoom = useViewportStore((s) => s.transform[2])
  const mode = terminalMode(zoom)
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
      fontSize: 14,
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
      resize.observe(host)
      termRef.current = term
      fitRef.current = fit
      setReady(true)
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
      fitRef.current = null
      setReady(false)
      term.dispose()
    }
  }, [generation, workspaceId, id])

  // WebGL contexts are scarce: only a visible terminal holds one.
  useEffect(() => {
    const term = termRef.current
    if (!ready || !term || mode === 'summary') return
    let webgl: WebglAddon | null = new WebglAddon()
    try {
      term.loadAddon(webgl)
    } catch {
      webgl = null
      return
    }
    // On context loss xterm falls back to its DOM renderer.
    const lost = webgl.onContextLoss(() => {
      webgl?.dispose()
      webgl = null
    })
    return () => {
      lost.dispose()
      webgl?.dispose()
    }
  }, [ready, mode])

  useEffect(() => {
    const term = termRef.current
    if (!ready || !term || mode !== 'summary') return
    setSummary(tailLines(term, SUMMARY_LINES))
    const timer = setInterval(() => setSummary(tailLines(term, SUMMARY_LINES)), 1000)
    return () => clearInterval(timer)
  }, [ready, mode])

  /**
   * Brings the canvas to this terminal at 100%. The keyboard is handed over right away,
   * so nothing typed during the move is lost; only the mouse needs 100%.
   */
  const focusTerminal = useCallback(async () => {
    termRef.current?.focus()
    const w = width ?? 0
    const h = height ?? 0
    await setCenter(positionAbsoluteX + w / 2, positionAbsoluteY + h / 2, {
      zoom: 1,
      duration: prefersReducedMotion() ? 0 : 300,
    })
    await setViewport(snapViewport(getViewport()))
    termRef.current?.focus()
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

  const interactive = mode === 'interactive'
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
      onResizeEnd={() => fitRef.current?.fit()}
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
        {/* xterm measures this element, so the spacing lives in the insets, never as padding. */}
        <div
          ref={hostRef}
          className={`terminal-host nodrag absolute inset-x-2.5 inset-y-2 overflow-hidden ${interactive ? 'nowheel nopan' : 'pointer-events-none'} ${
            // Opacity, not visibility: a hidden element cannot take focus.
            mode === 'summary' ? 'opacity-0' : ''
          }`}
        />
      </div>

      {mode === 'summary' && (
        <div data-testid="terminal-summary" className="absolute inset-0 flex flex-col justify-end gap-1 bg-black p-4 font-mono text-[13px] leading-snug text-muted">
          {summary.length ? summary.map((line, i) => <div key={i} className="truncate">{line}</div>) : <div className="text-faint">Sem saída ainda.</div>}
        </div>
      )}

      {!interactive && (
        <button
          type="button"
          className="nodrag absolute inset-0 flex items-end justify-center pb-4 opacity-0 transition-opacity duration-200 hover:opacity-100 focus-visible:opacity-100"
          onClick={() => void focusTerminal()}
        >
          <span className="btn-primary">Abrir em 100%</span>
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
