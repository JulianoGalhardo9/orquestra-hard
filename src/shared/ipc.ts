import { z } from 'zod'
import type { AgentStatus, Transit } from './agents'
import { ROLE_IDS } from './roles'
import { launchSchema, noteBodySchema, noteIdSchema, type Adapter, type Launch, type Workspace, type WorkspaceSummary } from './workspace'

export { IPC } from './channels'

const ptyId = z.uuid()
const cells = z.number().int().min(1).max(1000)
const workspaceId = noteIdSchema

export const ptyCreateSchema = z.object({
  id: ptyId,
  cols: cells,
  rows: cells,
  workspaceId,
  nodeId: noteIdSchema,
  role: z.enum(ROLE_IDS).optional(),
  name: z.string().min(1).max(80),
  launch: launchSchema,
})
export const ptyWriteSchema = z.object({ id: ptyId, data: z.string().max(1_000_000) })
export const ptyResizeSchema = z.object({ id: ptyId, cols: cells, rows: cells })
export const ptyKillSchema = z.object({ id: ptyId })

export const busPauseSchema = z.object({ paused: z.boolean() })
export const filesListSchema = z.object({ workspaceId, path: z.string().max(4096) })
export const workspaceOpenSchema = z.object({ id: workspaceId })
export const noteReadSchema = z.object({ workspaceId, noteId: noteIdSchema })
export const noteWriteSchema = z.object({ workspaceId, noteId: noteIdSchema, body: noteBodySchema })

export type PtyCreate = z.infer<typeof ptyCreateSchema>
export type PtyWrite = z.infer<typeof ptyWriteSchema>
export type PtyResize = z.infer<typeof ptyResizeSchema>

export interface PtyCreated {
  pid: number
  /** What runs in it, for the node header ("zsh", "claude"). */
  label: string
  /** Set on Windows only. */
  windowsBuild?: number
}
export interface PtyData {
  id: string
  data: string
}
export interface PtyExit {
  id: string
  exitCode: number
}

export interface FileEntry {
  name: string
  folder: boolean
}

/** The API the preload exposes as `window.orq`. */
export interface OrqApi {
  platform: 'darwin' | 'win32' | 'linux'
  pty: {
    create(input: PtyCreate): Promise<PtyCreated>
    write(input: PtyWrite): void
    resize(input: PtyResize): void
    kill(id: string): void
    onData(listener: (event: PtyData) => void): () => void
    onExit(listener: (event: PtyExit) => void): () => void
  }
  workspace: {
    list(): Promise<WorkspaceSummary[]>
    /** Asks for a folder with the system dialog; null when cancelled. */
    pick(): Promise<Workspace | null>
    open(id: string): Promise<Workspace>
    save(workspace: Workspace): Promise<void>
    /** A folder passed on the command line, opened at launch. */
    initial(): Promise<Workspace | null>
  }
  note: {
    read(workspaceId: string, noteId: string): Promise<string>
    write(workspaceId: string, noteId: string, body: string): Promise<void>
    /** An agent wrote the note. */
    onChanged(listener: (event: { noteId: string }) => void): () => void
  }
  files: {
    /** Lists one folder; `path` is relative to the project, with `/`. */
    list(workspaceId: string, path: string): Promise<FileEntry[]>
  }
  agents: {
    /** Which terminal kinds can be started on this computer. */
    installed(): Promise<Adapter[]>
  }
  bus: {
    /** Holds every delivery until resumed. */
    pause(paused: boolean): void
    onStatus(listener: (status: AgentStatus) => void): () => void
    onTransit(listener: (transit: Transit) => void): () => void
  }
}

export type { Launch }
