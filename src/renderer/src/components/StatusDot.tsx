export type TerminalStatus = 'starting' | 'running' | 'exited'

const LABEL: Record<TerminalStatus, string> = {
  starting: 'Iniciando',
  running: 'Em execução',
  exited: 'Encerrado',
}

/** State is always dot plus text: color is never the only signal. */
export function StatusDot({ status }: { status: TerminalStatus }) {
  const dot =
    status === 'exited' ? 'border border-faint bg-transparent' : status === 'running' ? 'bg-accent' : 'bg-faint'
  return (
    <span className="inline-flex items-center gap-1.5 text-meta text-muted">
      <span className={`size-2 rounded-full ${dot}`} aria-hidden="true" />
      {LABEL[status]}
    </span>
  )
}
