import { readdir, realpath } from 'node:fs/promises'
import { isAbsolute, join, relative, sep } from 'node:path'
import type { FileEntry } from '@shared/ipc'

/** Internal to git, never useful to browse. */
const HIDDEN = new Set(['.git'])
const MAX_ENTRIES = 2000

/**
 * Lists one folder of the project, folders first. The path comes from the renderer, so its
 * real location must stay inside the project, links included.
 */
export async function listFolder(root: string, path: string): Promise<FileEntry[]> {
  const base = await realpath(root)
  const folder = await realpath(join(base, path))
  const inside = relative(base, folder)
  if (inside === '..' || inside.startsWith(`..${sep}`) || isAbsolute(inside)) {
    throw new Error('A pasta fica fora do projeto.')
  }
  const entries = await readdir(folder, { withFileTypes: true })
  return entries
    .filter((e) => !HIDDEN.has(e.name))
    .map((e) => ({ name: e.name, folder: e.isDirectory() }))
    .sort((a, b) => Number(b.folder) - Number(a.folder) || a.name.localeCompare(b.name, 'pt-BR', { numeric: true }))
    .slice(0, MAX_ENTRIES)
}
