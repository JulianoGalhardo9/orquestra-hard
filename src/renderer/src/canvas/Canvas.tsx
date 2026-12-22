import { useCallback, useState } from 'react'
import { Background, BackgroundVariant, Panel, ReactFlow, useReactFlow, useViewport, type Viewport } from '@xyflow/react'
import { isMac } from '@/lib/keys'
import { useWorkspace } from '@/store/workspace'
import { NoteNode } from './NoteNode'
import { TerminalNode } from './TerminalNode'
import { snapViewport } from './viewport'

const nodeTypes = { terminal: TerminalNode, note: NoteNode }

function ZoomControls() {
  const { zoom } = useViewport()
  const { fitView, zoomTo } = useReactFlow()

  return (
    <Panel position="bottom-left" className="flex items-center gap-2">
      <button type="button" className="btn-secondary bg-bg" onClick={() => void zoomTo(1, { duration: 200 })} title="Voltar para 100%">
        <span className="tabular-nums">{Math.round(zoom * 100)}%</span>
      </button>
      <button type="button" className="btn-secondary bg-bg" onClick={() => void fitView({ duration: 200, padding: 0.2 })}>
        Ver tudo
      </button>
    </Panel>
  )
}

function EmptyHint() {
  return (
    <Panel position="top-center" className="pointer-events-none mt-[30vh] text-center">
      <p className="text-panel font-semibold">Canvas vazio</p>
      <p className="mt-1 text-ui text-muted">Crie um terminal, um Claude ou uma nota pela barra acima.</p>
    </Panel>
  )
}

export function Canvas() {
  const nodes = useWorkspace((s) => s.nodes)
  const applyNodeChanges = useWorkspace((s) => s.applyNodeChanges)
  const setStoredViewport = useWorkspace((s) => s.setViewport)
  // Read once: the canvas owns the viewport while mounted and reports it back on each move.
  const [initialViewport] = useState(() => useWorkspace.getState().viewport)
  const { setViewport } = useReactFlow()

  const onMoveEnd = useCallback(
    (_event: unknown, viewport: Viewport) => {
      const snapped = snapViewport(viewport)
      if (snapped.x !== viewport.x || snapped.y !== viewport.y || snapped.zoom !== viewport.zoom) {
        void setViewport(snapped)
      }
      setStoredViewport(snapped)
    },
    [setViewport, setStoredViewport],
  )

  return (
    <ReactFlow
      nodes={nodes}
      onNodesChange={applyNodeChanges}
      nodeTypes={nodeTypes}
      defaultViewport={initialViewport}
      minZoom={0.2}
      maxZoom={1.5}
      onMoveEnd={onMoveEnd}
      // Terminals own the keyboard: no canvas shortcuts on plain keys.
      deleteKeyCode={null}
      selectionKeyCode={null}
      panActivationKeyCode={null}
      multiSelectionKeyCode={isMac ? 'Meta' : 'Control'}
      zoomOnDoubleClick={false}
      className="bg-canvas"
    >
      <Background variant={BackgroundVariant.Dots} gap={24} size={2} color="rgb(var(--fg) / 0.08)" />
      {nodes.length === 0 && <EmptyHint />}
      <ZoomControls />
    </ReactFlow>
  )
}
