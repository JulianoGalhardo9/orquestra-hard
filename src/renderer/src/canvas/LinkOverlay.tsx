import { useRuntime } from '@/store/runtime'
import { useWorkspace } from '@/store/workspace'

/** Covers a node while connecting: the first click picks the source, the second links and leaves the mode. */
export function LinkOverlay({ id, name }: { id: string; name: string }) {
  const linking = useRuntime((s) => s.linking)
  const pickSource = useRuntime((s) => s.pickSource)
  const setLinking = useRuntime((s) => s.setLinking)
  const connect = useWorkspace((s) => s.connect)
  const removeEdge = useWorkspace((s) => s.removeEdge)
  const source = linking?.from ?? null
  const sourceName = useWorkspace((s) => s.nodes.find((n) => n.id === source)?.data.name)
  const edge = useWorkspace((s) =>
    s.edges.find((e) => (e.source === source && e.target === id) || (e.target === source && e.source === id)),
  )
  if (!linking) return null

  const isSource = source === id
  const label = !source
    ? `Começar por ${name}`
    : isSource
      ? `${name}: escolha com quem conectar`
      : edge
        ? `Desconectar de ${sourceName}`
        : `Conectar com ${sourceName}`

  return (
    <button
      type="button"
      className={`nodrag nopan absolute inset-0 z-30 grid place-items-center rounded-node bg-bg/70 transition-colors duration-200 hover:bg-bg/50 ${
        isSource ? 'ring-2 ring-inset ring-fg' : ''
      }`}
      onClick={() => {
        if (!source || isSource) return pickSource(isSource ? null : id)
        if (edge) removeEdge(edge.id)
        else connect({ source, target: id, sourceHandle: null, targetHandle: null })
        // The second click completes the job.
        setLinking(false)
      }}
    >
      <span className={`${edge || isSource ? 'btn-secondary bg-bg' : 'btn-primary'} pointer-events-none`}>{label}</span>
    </button>
  )
}
