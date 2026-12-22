import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import type { Workspace, WorkspaceSummary } from '@shared/workspace'
import { errorMessage } from '@/lib/errors'
import { transition } from '@/lib/motion'

const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeStyle: 'short' })

export function Welcome({ onOpen }: { onOpen: (workspace: Workspace) => void }) {
  const [recent, setRecent] = useState<WorkspaceSummary[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void window.orq.workspace.list().then(setRecent).catch(() => setRecent([]))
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

  const open = async (summary: WorkspaceSummary) => {
    setError(null)
    try {
      onOpen(await window.orq.workspace.open(summary.id))
    } catch (e) {
      setError(`${errorMessage(e, 'Não foi possível abrir o projeto.')} Confira se a pasta ${summary.path} ainda existe.`)
    }
  }

  return (
    <div className="flex h-full items-center justify-center overflow-auto bg-canvas px-6">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={transition.enter}
        className="w-full max-w-xl py-16"
      >
        <h1 className="text-hero font-bold">Orquestra Hard</h1>
        <p className="mt-3 text-panel text-muted">Abra a pasta de um projeto para montar seu canvas de agentes.</p>
        <div className="mt-8">
          <button type="button" className="btn-primary" onClick={() => void pick()}>
            Abrir projeto
          </button>
        </div>
        {error && (
          <p role="alert" className="mt-4 text-ui text-fg">
            {error}
          </p>
        )}

        {recent.length > 0 && (
          <section className="mt-12">
            <h2 className="eyebrow">Recentes</h2>
            <ul className="mt-3 divide-y divide-line border-y border-line">
              {recent.map((w) => (
                <li key={w.id}>
                  <button
                    type="button"
                    className="flex w-full items-baseline justify-between gap-4 px-1 py-3 text-left transition-colors duration-200 hover:bg-fg/5"
                    onClick={() => void open(w)}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-ui font-semibold">{w.name}</span>
                      <span className="block truncate font-mono text-meta text-faint">{w.path}</span>
                    </span>
                    <span className="shrink-0 text-meta tabular-nums text-faint">{dateFormat.format(new Date(w.updatedAt))}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </motion.div>
    </div>
  )
}
