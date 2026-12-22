import { create } from 'zustand'
import type { AgentState, Transit } from '@shared/agents'

/** How long a line stays lit after a message goes through it. */
const TRANSIT_MS = 1600

interface RuntimeState {
  agents: Record<string, { state: AgentState; queued: number }>
  transits: (Transit & { key: number })[]
  paused: boolean
  /** A request to bring a node into view and give it the keyboard. */
  focus: { nodeId: string; n: number } | null
  /** Set while the user is connecting nodes; `from` is the first one picked. */
  linking: { from: string | null } | null
  setLinking(on: boolean): void
  pickSource(nodeId: string | null): void
  setPaused(paused: boolean): void
  requestFocus(nodeId: string): void
}

/** What is happening now. Never saved, and never carries terminal output. */
export const useRuntime = create<RuntimeState>()((set, get) => ({
  agents: {},
  transits: [],
  paused: false,
  focus: null,
  linking: null,
  setLinking: (on) => set({ linking: on ? { from: null } : null }),
  pickSource: (from) => set({ linking: { from } }),
  setPaused: (paused) => {
    window.orq.bus.pause(paused)
    set({ paused })
  },
  requestFocus: (nodeId) => set({ focus: { nodeId, n: (get().focus?.n ?? 0) + 1 } }),
}))

let nextKey = 0

/** Listens to the main process; returns the unsubscribe. */
export function connectRuntime(): () => void {
  // A reloaded window starts unpaused, so main must agree.
  window.orq.bus.pause(useRuntime.getState().paused)
  const offStatus = window.orq.bus.onStatus(({ nodeId, state, queued }) =>
    useRuntime.setState((s) => ({ agents: { ...s.agents, [nodeId]: { state, queued } } })),
  )
  const offTransit = window.orq.bus.onTransit((transit) => {
    const key = ++nextKey
    useRuntime.setState((s) => ({ transits: [...s.transits, { ...transit, key }] }))
    setTimeout(() => useRuntime.setState((s) => ({ transits: s.transits.filter((t) => t.key !== key) })), TRANSIT_MS)
  })
  return () => {
    offStatus()
    offTransit()
  }
}

/** The next node that needs the user, after the last one visited. */
export function nextNeedingYou(nodeIds: string[], agents: RuntimeState['agents'], last: string | null): string | null {
  const waiting = nodeIds.filter((id) => agents[id]?.state === 'needs-you')
  if (!waiting.length) return null
  const after = nodeIds.slice(last ? nodeIds.indexOf(last) + 1 : 0).find((id) => waiting.includes(id))
  return after ?? waiting[0]!
}
