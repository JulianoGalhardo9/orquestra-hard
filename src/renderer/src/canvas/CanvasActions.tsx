import { useReactFlow } from '@xyflow/react'
import { useWorkspace } from '@/store/workspace'

/** Creates nodes in the middle of what the user is looking at. */
export function CanvasActions() {
  const { screenToFlowPosition } = useReactFlow()
  const addTerminal = useWorkspace((s) => s.addTerminal)
  const addNote = useWorkspace((s) => s.addNote)

  const viewCenter = () => {
    const pane = document.querySelector('.react-flow')?.getBoundingClientRect()
    if (!pane) return { x: 0, y: 0 }
    return screenToFlowPosition({ x: pane.left + pane.width / 2, y: pane.top + pane.height / 2 })
  }

  return (
    <>
      <button type="button" className="btn-secondary" onClick={() => addTerminal('shell', viewCenter())}>
        Novo terminal
      </button>
      <button type="button" className="btn-secondary" onClick={() => addTerminal('claude', viewCenter())}>
        Novo Claude
      </button>
      <button type="button" className="btn-secondary" onClick={() => addNote(viewCenter())}>
        Nova nota
      </button>
    </>
  )
}
