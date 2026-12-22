import { useCallback, useEffect, useRef, useState } from 'react'
import { useReactFlow, useViewportStore, type NodeProps } from '@xyflow/react'
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import { WebglAddon } from '@xterm/addon-webgl'
import { StatusDot, type TerminalStatus } from '@/components/StatusDot'
import { errorMessage } from '@/lib/errors'
import { prefersReducedMotion } from '@/lib/motion'
import { TERMINAL_MIN, type TerminalFlowNode } from '@/store/nodes'
import { useWorkspace } from '@/store/workspace'
import { NodeFrame } from './NodeFrame'
import { snapViewport, terminalMode } from './viewport'
import { xtermTheme } from './xtermTheme'

const SUMMARY_LINES = 8
const FONT = '"JetBrains Mono Variable", "JetBrains Mono", ui-monospace, monospace'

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

function KindLabel({ adapter }: { adapter: 'shell' | 'claude' }) {
  return adapter === 'claude' ? (
    <>
      <svg width="11" height="11" viewBox="0 0 12 12" className="text-accent" aria-hidden="true">
        <path d="M6 0.5 V11.5 M0.5 6 H11.5 M2.1 2.1 L9.9 9.9 M9.9 2.1 L2.1 9.9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
      Claude
    </>
  ) : (
    <>
      <span className="font-mono text-accent" aria-hidden="true">
        &gt;_
      </span>
      Shell
    </>
  )
}

export function TerminalNode({ id, data, selected, positionAbsoluteX, positionAbsoluteY, width, height }: NodeProps<TerminalFlowNode>) {
  const hostRef = useRef<HTMLDivElement>(null)
  const termRef = useRef<Terminal | null>(null)
  const fitRef = useRef<FitAddon | null>(null)
  const [status, setStatus] = useState<TerminalStatus>('starting')
  const [label, setLabel] = useState('')
  const [generation, setGeneration] = useState(0)
  const [ready, setReady] = useState(false)
  const [summary, setSummary] = useState<string[]>([])

  const workspaceId = useWorkspace((s) => s.meta?.id ?? '')
  const removeNode = useWorkspace((s) => s.removeNode)
  const zoom = useViewportStore((s) => s.transform[2])
  const mode = terminalMode(zoom)
  const { setCenter, getViewport, setViewport } = useReactFlow()

  // The launch is fixed for the life of the node; read it once per generation.
  const launchRef = useRef({ launch: data.launch, name: data.name })

  // One PTY per generation: restarting bumps the generation and starts over.
  useEffect(() => {
    const host = hostRef.current
    if (!host || !workspaceId) return
    let disposed = false
    const ptyId = crypto.randomUUID()
    const term = new Terminal({
      fontFamily: FONT,
      fontSize: 13,
      lineHeight: 1.2,
      cursorBlink: true,
      macOptionIsMeta: true,
      scrollback: 5000,
      theme: xtermTheme(),
    })
    const fit = new FitAddon()
    term.loadAddon(fit)

    const offData = window.orq.pty.onData((event) => {
      if (event.id === ptyId) term.write(event.data)
    })
    const offExit = window.orq.pty.onExit((event) => {
      if (event.id === ptyId) setStatus('exited')
    })
    term.onData((input) => window.orq.pty.write({ id: ptyId, data: input }))
    term.onResize(({ cols, rows }) => window.orq.pty.resize({ id: ptyId, cols, rows }))

    const resize = new ResizeObserver(() => fit.fit())

    // Measure cells only after the mono font is in, or the grid comes out wrong.
    void document.fonts.load(`13px ${FONT}`).then(async () => {
      if (disposed) return
      term.open(host)
      fit.fit()
      resize.observe(host)
      termRef.current = term
      fitRef.current = fit
      setReady(true)
      try {
        const { launch, name } = launchRef.current
        const created = await window.orq.pty.create({ id: ptyId, cols: term.cols, rows: term.rows, workspaceId, name, launch })
        if (disposed) return
        setLabel(created.label)
        setStatus('running')
      } catch (error) {
        if (disposed) return
        term.write(`\r\n${errorMessage(error, 'Não foi possível abrir o terminal.')}\r\n`)
        setStatus('exited')
      }
    })

    return () => {
      disposed = true
      resize.disconnect()
      offData()
      offExit()
      window.orq.pty.kill(ptyId)
      termRef.current = null
      fitRef.current = null
      setReady(false)
      term.dispose()
    }
  }, [generation, workspaceId])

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

  const restart = () => {
    setStatus('starting')
    setGeneration((g) => g + 1)
  }

  const interactive = mode === 'interactive'
  const isClaude = data.launch.adapter === 'claude'

  return (
    <NodeFrame
      id={id}
      selected={selected}
      minWidth={TERMINAL_MIN.width}
      minHeight={TERMINAL_MIN.height}
      kind={<KindLabel adapter={data.launch.adapter} />}
      name={data.name}
      status={<StatusDot status={status} />}
      meta={label}
      closeLabel="Encerrar terminal"
      confirmClose={status === 'exited' ? null : `Encerrar ${data.name}? O processo será finalizado.`}
      onClose={() => removeNode(id)}
      onResizeEnd={() => fitRef.current?.fit()}
    >
      <div
        ref={hostRef}
        className={`terminal-host nodrag absolute inset-0 px-2.5 py-2 ${interactive ? 'nowheel nopan' : 'pointer-events-none'} ${
          // Opacity, not visibility: a hidden element cannot take focus.
          mode === 'summary' ? 'opacity-0' : ''
        }`}
      />

      {mode === 'summary' && (
        <div data-testid="terminal-summary" className="absolute inset-0 flex flex-col justify-end gap-1 p-4 font-mono text-[13px] leading-snug text-muted">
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
