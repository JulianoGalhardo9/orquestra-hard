import { useState } from 'react'
import { motion } from 'framer-motion'
import type { Workspace, WorkspaceSummary } from '@shared/workspace'
import { transition } from '@/lib/motion'
import { matches, since, useProjects } from '@/lib/projects'
import { useRuntime } from '@/store/runtime'
import { useWorkspace } from '@/store/workspace'
import { CanvasMiniature } from './CanvasMiniature'

/** With fewer than this, looking is faster than typing. */
const SEARCH_FROM = 6
const NAMES = 4

function Team({ nodes }: Pick<WorkspaceSummary, 'nodes'>) {
  const terminals = nodes.filter((n) => n.kind === 'terminal')
  if (!terminals.length) return <span className="text-faint">{nodes.length ? 'Só notas' : 'Nenhum terminal'}</span>
  return (
    <>
      {terminals.slice(0, NAMES).map(({ id, name, role }) => (
        <span key={id} className={`role-${role ?? 'none'} flex min-w-0 items-center gap-1.5`}>
          <span className="size-1.5 shrink-0 rounded-full bg-accent" />
          <span className="truncate">{name}</span>
        </span>
      ))}
      {terminals.length > NAMES && <span className="shrink-0 tabular-nums text-faint">+{terminals.length - NAMES}</span>}
    </>
  )
}

function ProjectCard({ project, current, waiting, index, onClick }: {
  project: WorkspaceSummary
  current: boolean
  waiting: number
  index: number
  onClick(): void
}) {
  return (
    <motion.li
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...transition.enter, delay: Math.min(index, 8) * 0.04 }}
    >
      <button
        type="button"
        autoFocus={current}
        className={`group flex w-full flex-col overflow-hidden rounded-node border bg-surface text-left transition-colors duration-200 hover:border-fg ${
          current ? 'border-fg/60' : 'border-line-strong'
        }`}
        onClick={onClick}
      >
        <span className="home-dots relative block h-48 w-full overflow-hidden border-b border-line bg-canvas">
          {project.nodes.length ? (
            <CanvasMiniature nodes={project.nodes} edges={project.edges} />
          ) : (
            <span className="absolute inset-0 grid place-items-center text-ui text-faint">Canvas vazio</span>
          )}
        </span>
        <span className="block w-full px-4 pb-4 pt-3">
          <span className="flex items-baseline justify-between gap-3">
            <span className="truncate text-panel font-semibold">{project.name}</span>
            <span className="shrink-0 text-meta tabular-nums text-muted">{current ? 'Aberto agora' : since(project.updatedAt)}</span>
          </span>
          <span className="mt-0.5 block truncate font-mono text-meta text-faint" title={project.path}>
            {project.path}
          </span>
          <span className="mt-3 flex h-4 items-center gap-3 overflow-hidden text-meta text-muted">
            {waiting > 0 ? (
              <span className="flex items-center gap-2 font-semibold text-fg">
                <span className="needs-you-dot size-2 rounded-full" />
                {waiting === 1 ? '1 agente precisa de você' : `${waiting} agentes precisam de você`}
              </span>
            ) : (
              <Team nodes={project.nodes} />
            )}
          </span>
        </span>
      </button>
    </motion.li>
  )
}

/** Every project as a small picture of its canvas. Over an open one, whose terminals keep running below. */
export function Projects({ onOpen, onBack }: { onOpen(workspace: Workspace): void; onBack(): void }) {
  const { projects, error, pick, open } = useProjects(onOpen)
  const [search, setSearch] = useState('')
  const current = useWorkspace((s) => s.meta)
  const running = useWorkspace((s) => s.nodes.some((n) => n.type === 'terminal'))
  const nodes = useWorkspace((s) => s.nodes)
  const agents = useRuntime((s) => s.agents)
  const spawns = useRuntime((s) => s.spawns)
  // A Lead asking for an agent waits for the user too.
  const waiting = nodes.filter((n) => agents[n.id]?.state === 'needs-you' || spawns.some((s) => s.from === n.id)).length

  // The open one comes first.
  const shown = (projects ?? [])
    .filter((p) => matches(p, search))
    .sort((a, b) => Number(b.id === current?.id) - Number(a.id === current?.id))

  return (
    <section aria-labelledby="projects-title" className="h-full overflow-y-auto bg-canvas">
      <div className="mx-auto max-w-6xl px-8 py-10">
        <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <div>
            <h1 id="projects-title" className="text-hero font-bold">
              Projetos
            </h1>
            {current && running && (
              <p className="mt-3 max-w-2xl text-ui text-muted">
                Os terminais de {current.name} continuam rodando. Se abrir outro projeto, eles são encerrados.
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {(projects?.length ?? 0) >= SEARCH_FROM && (
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Buscar projeto"
                placeholder="Buscar projeto"
                className="h-8 w-56 rounded-full border border-line-strong bg-transparent px-4 text-ui placeholder:text-muted"
              />
            )}
            <button type="button" className="btn-primary" onClick={() => void pick()}>
              Abrir outra pasta
            </button>
          </div>
        </header>

        {error && (
          <p role="alert" className="mt-5 text-ui text-fg">
            {error}
          </p>
        )}

        {projects && !shown.length && (
          <p className="mt-10 text-ui text-muted">
            {search ? `Nenhum projeto com “${search}”.` : 'Nenhum projeto ainda. Abra uma pasta para criar o primeiro.'}
          </p>
        )}
        <ul className="mt-8 grid grid-cols-[repeat(auto-fill,minmax(320px,1fr))] gap-5">
          {shown.map((project, i) => {
            const isCurrent = project.id === current?.id
            return (
              <ProjectCard
                key={project.id}
                project={project}
                current={isCurrent}
                waiting={isCurrent ? waiting : 0}
                index={i}
                onClick={() => (isCurrent ? onBack() : void open(project))}
              />
            )
          })}
        </ul>
      </div>
    </section>
  )
}
