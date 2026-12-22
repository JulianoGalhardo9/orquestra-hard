import type { AwayEntry } from '@/lib/away'
import { useRuntime } from '@/store/runtime'
import { useWorkspace } from '@/store/workspace'

const count = (n: number, one: string, many: string) => (n ? `${n} ${n === 1 ? one : many}` : '')

function describeEntry(entry: AwayEntry, needsYou: boolean, note: boolean): string {
  if (note) return `atualizada ${count(entry.received, 'vez', 'vezes')}`
  return [
    needsYou ? 'precisa de você' : '',
    entry.finished ? `terminou ${count(entry.finished, 'vez', 'vezes')}` : '',
    entry.received ? `recebeu ${count(entry.received, 'mensagem', 'mensagens')}` : '',
    entry.closed ? 'foi encerrado' : '',
  ]
    .filter(Boolean)
    .join(' · ')
}

/** What the agents did while the user was in another window. */
export function AwayPanel() {
  const away = useRuntime((s) => s.away)
  const dismiss = useRuntime((s) => s.dismissAway)
  const agents = useRuntime((s) => s.agents)
  const requestFocus = useRuntime((s) => s.requestFocus)
  const nodes = useWorkspace((s) => s.nodes)
  if (!away) return null

  const rows = away.entries.flatMap((entry) => {
    const node = nodes.find((n) => n.id === entry.nodeId)
    const needsYou = agents[entry.nodeId]?.state === 'needs-you'
    const text = node ? describeEntry(entry, needsYou, node.type === 'note') : ''
    return node && text ? [{ node, needsYou, text }] : []
  })
  if (!rows.length) return null

  return (
    <section aria-label="Enquanto você esteve fora" className="rounded-node border border-line-strong bg-surface p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-ui font-semibold">Enquanto você esteve fora</h2>
        <span className="shrink-0 text-meta tabular-nums text-muted">{away.minutes} min</span>
      </div>
      <ul className="mt-2 max-h-60 overflow-y-auto">
        {rows.map(({ node, needsYou, text }) => {
          const line = (
            <>
              <span className={`size-2 shrink-0 rounded-full ${needsYou ? 'needs-you-dot' : 'bg-faint'}`} aria-hidden="true" />
              <span className="min-w-0 truncate font-semibold">{node.data.name}</span>
              <span className="ml-auto shrink-0 text-muted">{text}</span>
            </>
          )
          return (
            <li key={node.id}>
              {node.type === 'terminal' ? (
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-meta transition-colors duration-200 hover:bg-fg/10"
                  onClick={() => requestFocus(node.id)}
                >
                  {line}
                </button>
              ) : (
                <div className="flex items-center gap-2 px-2 py-1.5 text-meta">{line}</div>
              )}
            </li>
          )
        })}
      </ul>
      <div className="mt-3 flex justify-end">
        <button type="button" className="btn-secondary" onClick={dismiss}>
          Fechar resumo
        </button>
      </div>
    </section>
  )
}
