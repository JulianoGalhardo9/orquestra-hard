import { z } from 'zod'

export { IPC } from './channels'

const ptyId = z.uuid()
const cells = z.number().int().min(1).max(1000)

export const ptyCreateSchema = z.object({ id: ptyId, cols: cells, rows: cells })
export const ptyWriteSchema = z.object({ id: ptyId, data: z.string().max(1_000_000) })
export const ptyResizeSchema = z.object({ id: ptyId, cols: cells, rows: cells })
export const ptyKillSchema = z.object({ id: ptyId })

export type PtyCreate = z.infer<typeof ptyCreateSchema>
export type PtyWrite = z.infer<typeof ptyWriteSchema>
export type PtyResize = z.infer<typeof ptyResizeSchema>

export interface PtyCreated {
  pid: number
  shell: string
}
export interface PtyData {
  id: string
  data: string
}
export interface PtyExit {
  id: string
  exitCode: number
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
}
