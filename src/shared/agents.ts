import type { RoleId } from './roles'

/** Runtime facts about agents and messages, sent from the main process to the canvas. */
export type AgentState = 'starting' | 'working' | 'idle' | 'needs-you' | 'exited'

export interface AgentStatus {
  nodeId: string
  state: AgentState
  /** Messages waiting to be delivered to this agent. */
  queued: number
}

/** Agents one Lead may have on the canvas, counting requests still waiting. */
export const MAX_CREATED = 4

/** A Lead wants a new agent. Nothing starts until the user says yes. */
export interface SpawnRequest {
  id: string
  /** Node of the Lead. */
  from: string
  role: RoleId
  name?: string
  task: string
  isolated: boolean
}

/** A message just travelled from one node to another. */
export interface Transit {
  from: string
  to: string
}
