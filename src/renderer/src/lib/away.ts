import type { AgentState } from '@shared/agents'

/** Shorter absences are just a glance at another window. */
export const AWAY_MS = 60_000

export interface AwayEntry {
  nodeId: string
  /** Times it went from working to idle. */
  finished: number
  received: number
  closed: boolean
}

export interface AwaySummary {
  minutes: number
  entries: AwayEntry[]
}

/** Counts what each node did between the window losing focus and getting it back. */
export class AwayLog {
  private since: number | null = null
  private entries = new Map<string, AwayEntry>()

  leave(now: number): void {
    this.since = now
    this.entries.clear()
  }

  status(nodeId: string, before: AgentState | undefined, state: AgentState): void {
    if (before === 'working' && state === 'idle') this.entry(nodeId).finished++
    if (before && before !== 'exited' && state === 'exited') this.entry(nodeId).closed = true
    // Waiting for the user is worth telling even if nothing else happened.
    if (before !== 'needs-you' && state === 'needs-you') this.entry(nodeId)
  }

  received(nodeId: string): void {
    this.entry(nodeId).received++
  }

  /** Null after a short absence or when nothing happened. */
  comeBack(now: number): AwaySummary | null {
    const gone = this.since === null ? 0 : now - this.since
    this.since = null
    if (gone < AWAY_MS || !this.entries.size) return null
    return { minutes: Math.round(gone / 60_000), entries: [...this.entries.values()] }
  }

  private entry(nodeId: string): AwayEntry {
    const found = this.entries.get(nodeId) ?? { nodeId, finished: 0, received: 0, closed: false }
    // Nothing is kept while the user is here.
    if (this.since !== null) this.entries.set(nodeId, found)
    return found
  }
}
