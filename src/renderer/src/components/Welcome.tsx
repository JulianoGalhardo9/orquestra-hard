import { useCallback, useState } from 'react'
import { motion } from 'framer-motion'
import type { Workspace } from '@shared/workspace'
import { transition } from '@/lib/motion'
import { since, useProjects } from '@/lib/projects'
import { useWorkspace } from '@/store/workspace'
import { ProjectName } from './home/ProjectName'
import { Showcase } from './home/Showcase'

/** The rest is one click away, on the projects screen. */
const RECENT = 3

export function Welcome({ onOpen, onShowAll }: { onOpen(workspace: Workspace): void; onShowAll(): void }) {
  const { projects, error, pick, open } = useProjects(onOpen)
  const recent = projects?.slice(0, RECENT) ?? []
  const current = useWorkspace((s) => s.meta)
  const running = useWorkspace((s) => s.nodes.some((n) => n.type === 'terminal'))
  // The name plays again each time the team finishes its job.
  const [beat, setBeat] = useState(0)
  const playName = useCallback(() => setBeat((n) => n + 1), [])

  return (
    <div className="home-dots grid h-full grid-cols-1 overflow-auto bg-canvas lg:grid-cols-[minmax(400px,5fr)_7fr]">
      <div className="flex min-h-0 flex-col justify-center px-8 py-10 xl:pl-16">
        <ProjectName beat={beat} />
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...transition.enter, delay: 0.5 }}
          className="flex min-h-0 max-w-lg flex-col"
        >
          <p className="mt-5 max-w-sm text-panel text-muted">Reja vários agentes de código no mesmo canvas. Abra a pasta de um projeto para começar.</p>
          {current && running && (
            <p className="mt-3 max-w-sm text-ui text-muted">
              Os terminais de {current.name} continuam rodando. Se abrir outro projeto, eles são encerrados.
            </p>
          )}
          <div className="mt-7">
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
            <section className="mt-10 flex min-h-0 flex-col">
              <div className="flex items-baseline justify-between">
                <h2 className="text-ui font-semibold">Recentes</h2>
                <button type="button" className="text-meta text-muted underline-offset-4 transition-colors duration-200 hover:text-fg hover:underline" onClick={onShowAll}>
                  Ver todos
                </button>
              </div>
              <ul className="mt-2 max-h-72 divide-y divide-line overflow-y-auto border-y border-line">
                {recent.map((w) => (
                  <li key={w.id}>
                    <button
                      type="button"
                      className="flex w-full items-baseline justify-between gap-4 px-2 py-3 text-left transition-colors duration-200 hover:bg-fg/5"
                      onClick={() => void open(w)}
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-ui font-semibold">{w.name}</span>
                        <span className="block truncate font-mono text-meta text-faint">{w.path}</span>
                      </span>
                      <span className="shrink-0 text-meta tabular-nums text-faint">{w.id === current?.id ? 'Aberto agora' : since(w.updatedAt)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </motion.div>
      </div>
      {/* Only where it fits beside the projects, never pushing them away. */}
      <div className="hidden min-h-0 min-w-0 p-10 lg:block">
        <Showcase onDone={playName} />
      </div>
    </div>
  )
}
