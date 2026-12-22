import { useEffect, useState } from 'react'
import { useReactFlow } from '@xyflow/react'
import { NewTerminal } from '@/components/NewTerminal'
import { shortcutLabel } from '@/lib/keys'
import { nextNeedingYou, useRuntime } from '@/store/runtime'
import { useWorkspace } from '@/store/workspace'

/** Creates nodes in the middle of what the user is looking at. */
export function CanvasActions() {
  const { screenToFlowPosition } = useReactFlow()
  const addTerminal = useWorkspace((s) => s.addTerminal)
  const [choosing, setChoosing] = useState(false)
  const addNote = useWorkspace((s) => s.addNote)
  const linking = useRuntime((s) => s.linking !== null)
  const setLinking = useRuntime((s) => s.setLinking)

  // Esc leaves the connecting mode, which also ends with the project.
  useEffect(() => {
    if (!linking) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setLinking(false)
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [linking, setLinking])
  useEffect(() => () => setLinking(false), [setLinking])
  const paused = useRuntime((s) => s.paused)
  const setPaused = useRuntime((s) => s.setPaused)
  const requestFocus = useRuntime((s) => s.requestFocus)
  const nodes = useWorkspace((s) => s.nodes)
  const agents = useRuntime((s) => s.agents)
  const waiting = nodes.filter((n) => agents[n.id]?.state === 'needs-you').length

  const viewCenter = () => {
    const pane = document.querySelector('.react-flow')?.getBoundingClientRect()
    if (!pane) return { x: 0, y: 0 }
    return screenToFlowPosition({ x: pane.left + pane.width / 2, y: pane.top + pane.height / 2 })
  }

  return (
    <>
      <button type="button" className="btn-secondary" onClick={() => setChoosing(true)}>
        Novo terminal
      </button>
      {choosing && (
        <NewTerminal
          nodes={nodes}
          onClose={() => setChoosing(false)}
          onCreate={(adapter, name, role, isolated) => {
            setChoosing(false)
            requestFocus(addTerminal(adapter, viewCenter(), name, role, isolated))
          }}
        />
      )}
      <button type="button" className="btn-secondary" onClick={() => addNote(viewCenter())}>
        Nova nota
      </button>
      <button
        type="button"
        className={linking ? 'btn-primary' : 'btn-secondary'}
        aria-pressed={linking}
        disabled={!linking && nodes.length < 2}
        title={nodes.length < 2 ? 'Crie pelo menos dois itens para conectar' : 'Conectar terminais e notas'}
        onClick={() => {
          // Leaving a terminal focused would send Esc to it instead.
          ;(document.activeElement as HTMLElement | null)?.blur()
          setLinking(!linking)
        }}
      >
        {linking ? 'Cancelar conexão' : 'Conectar'}
      </button>
      {waiting > 0 && (
        <button
          type="button"
          className="btn-secondary"
          title={`Ir ao próximo agente que precisa de você (${shortcutLabel('J')})`}
          onClick={() => {
            const next = nextNeedingYou(nodes.map((n) => n.id), agents, useRuntime.getState().focus?.nodeId ?? null)
            if (next) requestFocus(next)
          }}
        >
          <span className="needs-you-dot size-2 rounded-full" aria-hidden="true" />
          <span className="tabular-nums">{waiting}</span> esperando
        </button>
      )}
      <button type="button" className={paused ? 'btn-primary' : 'btn-secondary'} onClick={() => setPaused(!paused)}>
        {paused ? 'Retomar entregas' : 'Pausar tudo'}
      </button>
    </>
  )
}
