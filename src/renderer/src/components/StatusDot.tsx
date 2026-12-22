import type { AgentState } from '@shared/agents'

/** `running` is a shell: it has no state to report beyond being alive. */
export type TerminalStatus = AgentState | 'running'

const LABEL: Record<TerminalStatus, string> = {
  starting: 'Iniciando',
  running: 'Em execução',
  working: 'Trabalhando',
  idle: 'Ocioso',
  'needs-you': 'Precisa de você',
  exited: 'Encerrado',
}

const DOT: Record<TerminalStatus, string> = {
  starting: 'bg-faint',
  running: 'bg-accent',
  working: 'bg-accent',
  idle: 'bg-faint',
  'needs-you': 'needs-you-dot',
  exited: 'border border-faint bg-transparent',
}

/** State is always dot plus text: color is never the only signal. */
export function StatusDot({ status }: { status: TerminalStatus }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 text-meta text-muted">
      <span className={`size-2 rounded-full ${DOT[status]}`} aria-hidden="true" />
      {LABEL[status]}
    </span>
  )
}
