import { z } from 'zod'

export const WORKSPACE_VERSION = 1

const id = z.string().regex(/^[a-z0-9-]{1,64}$/)
const finite = z.number().finite()

const position = z.object({ x: finite, y: finite })
const size = z.object({ width: finite.min(80).max(8000), height: finite.min(60).max(8000) })

/** Which program a terminal runs. A Claude terminal keeps its session id to resume later. */
export const launchSchema = z.discriminatedUnion('adapter', [
  z.object({ adapter: z.literal('shell') }),
  z.object({ adapter: z.literal('claude'), sessionId: z.uuid() }),
])

export const terminalNodeSchema = z.object({
  kind: z.literal('terminal'),
  id,
  name: z.string().min(1).max(80),
  position,
  size,
  launch: launchSchema,
})

export const noteNodeSchema = z.object({
  kind: z.literal('note'),
  id,
  name: z.string().min(1).max(80),
  position,
  size,
})

export const workspaceNodeSchema = z.discriminatedUnion('kind', [terminalNodeSchema, noteNodeSchema])

export const workspaceSchema = z.object({
  version: z.literal(WORKSPACE_VERSION),
  id,
  path: z.string().min(1),
  name: z.string().min(1),
  nodes: z.array(workspaceNodeSchema).max(500),
  viewport: z.object({ x: finite, y: finite, zoom: finite.min(0.05).max(4) }),
  updatedAt: z.iso.datetime(),
})

export type Launch = z.infer<typeof launchSchema>
export type TerminalNodeData = z.infer<typeof terminalNodeSchema>
export type NoteNodeData = z.infer<typeof noteNodeSchema>
export type WorkspaceNode = z.infer<typeof workspaceNodeSchema>
export type Workspace = z.infer<typeof workspaceSchema>

/** What the welcome screen lists. */
export interface WorkspaceSummary {
  id: string
  name: string
  path: string
  updatedAt: string
}

/**
 * Brings a workspace read from disk up to the current version.
 * Each future version adds one step here; unknown versions are refused, never guessed.
 */
export function migrateWorkspace(raw: unknown): Workspace {
  const version = typeof raw === 'object' && raw !== null && 'version' in raw ? raw.version : undefined
  if (version !== WORKSPACE_VERSION) {
    throw new Error(`Versão de workspace não suportada: ${String(version)}.`)
  }
  return workspaceSchema.parse(raw)
}

export const noteIdSchema = id
export const noteBodySchema = z.string().max(1_000_000)
