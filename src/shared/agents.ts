/** Runtime facts about agents and messages, sent from the main process to the canvas. */
export type AgentState = 'starting' | 'working' | 'idle' | 'needs-you' | 'exited'

export interface AgentStatus {
  nodeId: string
  state: AgentState
  /** Messages waiting to be delivered to this agent. */
  queued: number
}

/** A message just travelled from one node to another. */
export interface Transit {
  from: string
  to: string
}
