import { useCallback, useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useReactFlow, useViewportStore, type Node, type NodeProps } from '@xyflow/react'
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import { WebglAddon } from '@xterm/addon-webgl'
import { StatusDot, type TerminalStatus } from '@/components/StatusDot'
import { transition, prefersReducedMotion } from '@/lib/motion'
import { snapViewport, terminalMode } from './viewport'
import { xtermTheme } from './xtermTheme'

export type TerminalNodeType = Node<{ name: string }, 'terminal'>

const HEADER_HEIGHT = 36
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

export function TerminalNode({ id, data, selected, positionAbsoluteX, positionAbsoluteY, width, height }: NodeProps<TerminalNodeType>) {
  const hostRef = useRef<HTMLDivElement>(null)
  const termRef = useRef<Terminal | null>(null)
  const [status, setStatus] = useState<TerminalStatus>('starting')
  const [shell, setShell] = useState('')
  const [generation, setGeneration] = useState(0)
  const [ready, setReady] = useState(false)
  const [summary, setSummary] = useState<string[]>([])

  const zoom = useViewportStore((s) => s.transform[2])
  const mode = terminalMode(zoom)
  const { setCenter, getViewport, setViewport } = useReactFlow()

  // One PTY per generation: restarting bumps the generation and starts over.
  useEffect(() => {
    const host = hostRef.current
    if (!host) return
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
      setReady(true)
      try {
        const created = await window.orq.pty.create({ id: ptyId, cols: term.cols, rows: term.rows })
        if (disposed) return
        setShell(created.shell)
        setStatus('running')
      } catch {
        if (disposed) return
        term.write('\r\nNão foi possível abrir o terminal. Tente reiniciar.\r\n')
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
      setReady(false)
      term.dispose()
    }
  }, [generation])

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

  const interactive = mode === 'interactive'

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={transition.enter}
      className={`flex h-full w-full flex-col overflow-hidden rounded-node border bg-surface transition-colors duration-200 ${
        selected ? 'border-fg' : 'border-line'
      }`}
      data-node-id={id}
    >
      <header
        className="node-drag-handle flex shrink-0 cursor-grab items-center gap-3 border-b border-line px-3 active:cursor-grabbing"
        style={{ height: HEADER_HEIGHT }}
      >
        <span className="inline-flex items-center gap-1.5 text-meta font-semibold text-muted">
          <span className="font-mono text-accent" aria-hidden="true">
            &gt;_
          </span>
          Shell
        </span>
        <span className="truncate text-ui font-semibold">{data.name}</span>
        <StatusDot status={status} />
        <span className="ml-auto font-mono text-meta text-faint">{shell}</span>
      </header>

      <div className="relative min-h-0 flex-1">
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
            <span className="text-meta text-muted">O processo terminou.</span>
            <button type="button" className="btn-secondary" onClick={() => { setStatus('starting'); setGeneration((g) => g + 1) }}>
              Reiniciar terminal
            </button>
          </div>
        )}
      </div>
    </motion.div>
  )
}
