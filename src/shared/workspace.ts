import { z } from 'zod'
import { ROLE_IDS } from './roles'
import { cleanName } from './text'

export const WORKSPACE_VERSION = 2

const id = z.string().regex(/^[a-z0-9-]{1,64}$/)
/** Agents can choose a name too, through `orq create`. */
export const nodeNameSchema = z.string().min(1).max(80).transform(cleanName)
const finite = z.number().finite()

const position = z.object({ x: finite, y: finite })
const size = z.object({ width: finite.min(80).max(8000), height: finite.min(60).max(8000) })

/** Which program a terminal runs. A Claude terminal keeps its session id to resume later. */
export const launchSchema = z.discriminatedUnion('adapter', [
  z.object({ adapter: z.literal('shell') }),
  z.object({ adapter: z.literal('codex') }),
  z.object({ adapter: z.literal('gemini') }),
  z.object({ adapter: z.literal('opencode') }),
  z.object({ adapter: z.literal('claude'), sessionId: z.uuid() }),
])

export const terminalNodeSchema = z.object({
  kind: z.literal('terminal'),
  id,
  name: nodeNameSchema,
  position,
  size,
  launch: launchSchema,
  role: z.enum(ROLE_IDS).optional(),
  /** Works in its own git worktree instead of the project folder. */
  isolated: z.boolean().optional(),
  /** The Lead that asked for this agent; it counts towards that Lead's limit. */
  createdBy: id.optional(),
})

export const noteNodeSchema = z.object({
  kind: z.literal('note'),
  id,
  name: nodeNameSchema,
  position,
  size,
})

export const workspaceNodeSchema = z.discriminatedUnion('kind', [terminalNodeSchema, noteNodeSchema])

/** A line between two nodes. It is also the permission: no line, no access. */
export const edgeSchema = z.object({ id, source: id, target: id })

export const workspaceSchema = z.object({
  version: z.literal(WORKSPACE_VERSION),
  id,
  path: z.string().min(1),
  name: z.string().min(1),
  nodes: z.array(workspaceNodeSchema).max(500),
  edges: z.array(edgeSchema).max(1000),
  viewport: z.object({ x: finite, y: finite, zoom: finite.min(0.05).max(4) }),
  updatedAt: z.iso.datetime(),
})

export type Launch = z.infer<typeof launchSchema>
export type Adapter = Launch['adapter']
export type TerminalNodeData = z.infer<typeof terminalNodeSchema>
export type NoteNodeData = z.infer<typeof noteNodeSchema>
export type WorkspaceNode = z.infer<typeof workspaceNodeSchema>
export type WorkspaceEdge = z.infer<typeof edgeSchema>
export type Workspace = z.infer<typeof workspaceSchema>

/** What the project lists show, including the canvas in miniature. */
export type WorkspaceSummary = Pick<Workspace, 'id' | 'name' | 'path' | 'updatedAt' | 'nodes' | 'edges'>

/**
 * Brings a workspace read from disk up to the current version.
 * Each future version adds one step here; unknown versions are refused, never guessed.
 */
export function migrateWorkspace(raw: unknown): Workspace {
  let version = typeof raw === 'object' && raw !== null && 'version' in raw ? raw.version : undefined
  // 1 → 2: connections between nodes.
  if (version === 1) {
    raw = { ...(raw as object), version: 2, edges: [] }
    version = 2
  }
  if (version !== WORKSPACE_VERSION) {
    throw new Error(`Versão de workspace não suportada: ${String(version)}.`)
  }
  return workspaceSchema.parse(raw)
}

export const noteIdSchema = id
export const noteBodySchema = z.string().max(1_000_000)
