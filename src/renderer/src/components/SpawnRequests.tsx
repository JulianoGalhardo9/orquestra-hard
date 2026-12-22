import { useEffect, useState } from 'react'
import type { SpawnRequest } from '@shared/agents'
import { ROLES } from '@shared/roles'
import { useRuntime } from '@/store/runtime'
import { useWorkspace } from '@/store/workspace'

/** A Lead asks for a new agent: it spends the user's tokens, so the user decides each one. */
function Request({ request, lead, canIsolate }: { request: SpawnRequest; lead: string; canIsolate: boolean }) {
  const [isolated, setIsolated] = useState(request.isolated)
  const addRequested = useWorkspace((s) => s.addRequested)
  const role = ROLES[request.role].name

  return (
    <section aria-label={`${lead} quer criar um agente`} className={`rounded-node border border-line-strong bg-surface p-4 role-${request.role}`}>
      <h2 className="flex items-center gap-2 text-ui font-semibold">
        <span className="needs-you-dot size-2 shrink-0 rounded-full" aria-hidden="true" />
        <span className="min-w-0 truncate">{lead} quer criar um agente</span>
      </h2>
      <p className="mt-2 flex items-center gap-2 text-ui">
        <span className="size-2 shrink-0 rounded-full bg-accent" aria-hidden="true" />
        {request.name ? `${request.name} (${role})` : role}
      </p>
      <p className="mt-2 max-h-40 select-text overflow-y-auto whitespace-pre-wrap break-words rounded-lg bg-bg p-3 text-meta text-muted">
        {request.task}
      </p>
      <label className="pick-check mt-3 text-meta">
        <input
          type="checkbox"
          className="mt-px size-4 shrink-0"
          checked={isolated && canIsolate}
          disabled={!canIsolate}
          onChange={(e) => setIsolated(e.target.checked)}
        />
        {canIsolate ? 'Trabalhar numa cópia separada' : 'Cópia separada: precisa de um projeto git com um commit'}
      </label>
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" className="btn-secondary" onClick={() => window.orq.bus.decideSpawn(request.id, null)}>
          Recusar
        </button>
        <button
          type="button"
          className="btn-primary"
          onClick={() => window.orq.bus.decideSpawn(request.id, addRequested(request, isolated && canIsolate))}
        >
          Criar agente
        </button>
      </div>
    </section>
  )
}

export function SpawnRequests() {
  const spawns = useRuntime((s) => s.spawns)
  const nodes = useWorkspace((s) => s.nodes)
  const workspaceId = useWorkspace((s) => s.meta?.id)
  const [canIsolate, setCanIsolate] = useState(false)
  const any = spawns.length > 0

  useEffect(() => {
    if (any && workspaceId) void window.orq.worktree.supported(workspaceId).then(setCanIsolate, () => setCanIsolate(false))
  }, [any, workspaceId])

  return spawns.map((request) => (
    <Request
      key={request.id}
      request={request}
      canIsolate={canIsolate}
      lead={nodes.find((n) => n.id === request.from)?.data.name ?? 'Líder'}
    />
  ))
}
