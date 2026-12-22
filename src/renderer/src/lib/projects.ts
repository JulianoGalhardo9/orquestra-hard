import { useEffect, useState } from 'react'
import type { Workspace, WorkspaceSummary } from '@shared/workspace'
import { errorMessage } from './errors'

/** The projects this computer knows, latest change first, and the ways to open one. */
export function useProjects(onOpen: (workspace: Workspace) => void) {
  const [projects, setProjects] = useState<WorkspaceSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void window.orq.workspace.list().then(setProjects).catch(() => setProjects([]))
  }, [])

  const pick = async () => {
    setError(null)
    try {
      const workspace = await window.orq.workspace.pick()
      if (workspace) onOpen(workspace)
    } catch (e) {
      setError(errorMessage(e, 'Não foi possível abrir a pasta. Escolha outra.'))
    }
  }

  const open = async (project: WorkspaceSummary) => {
    setError(null)
    try {
      onOpen(await window.orq.workspace.open(project.id))
    } catch (e) {
      setError(`${errorMessage(e, 'Não foi possível abrir o projeto.')} Confira se a pasta ${project.path} ainda existe.`)
    }
  }

  return { projects, error, pick, open }
}

const plain = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/** Matches the name or the folder, ignoring case and accents. */
export function matches(project: Pick<WorkspaceSummary, 'name' | 'path'>, search: string): boolean {
  const wanted = plain(search.trim())
  return plain(project.name).includes(wanted) || plain(project.path).includes(wanted)
}

const relative = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' })
const date = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' })

/** "há 2 horas", "ontem"; a date once it is over a week old. */
export function since(iso: string, now = Date.now()): string {
  const minutes = Math.floor((now - Date.parse(iso)) / 60_000)
  if (minutes < 1) return 'agora'
  if (minutes < 60) return relative.format(-minutes, 'minute')
  if (minutes < 24 * 60) return relative.format(-Math.floor(minutes / 60), 'hour')
  const days = Math.floor(minutes / (24 * 60))
  return days <= 7 ? relative.format(-days, 'day') : date.format(new Date(iso))
}
