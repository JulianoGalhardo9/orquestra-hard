import { useCallback } from 'react'
import {
  Background,
  BackgroundVariant,
  Panel,
  ReactFlow,
  useNodesState,
  useReactFlow,
  useViewport,
  type Viewport,
} from '@xyflow/react'
import { TerminalNode, type TerminalNodeType } from './TerminalNode'
import { isMac } from '@/lib/keys'
import { snapViewport } from './viewport'

const nodeTypes = { terminal: TerminalNode }

const INITIAL_NODES: TerminalNodeType[] = [
  {
    id: 'terminal-1',
    type: 'terminal',
    position: { x: 0, y: 0 },
    dragHandle: '.node-drag-handle',
    data: { name: 'Terminal 1' },
    width: 760,
    height: 480,
  },
]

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

export function Canvas() {
  const [nodes, , onNodesChange] = useNodesState(INITIAL_NODES)
  const { setViewport } = useReactFlow()

  const onMoveEnd = useCallback(
    (_event: unknown, viewport: Viewport) => {
      const snapped = snapViewport(viewport)
      if (snapped.x !== viewport.x || snapped.y !== viewport.y || snapped.zoom !== viewport.zoom) {
        void setViewport(snapped)
      }
    },
    [setViewport],
  )

  return (
    <ReactFlow
      nodes={nodes}
      onNodesChange={onNodesChange}
      nodeTypes={nodeTypes}
      defaultViewport={{ x: 120, y: 80, zoom: 1 }}
      minZoom={0.2}
      maxZoom={1.5}
      onMoveEnd={onMoveEnd}
      // Terminals own the keyboard: no canvas shortcuts on plain keys.
      deleteKeyCode={null}
      selectionKeyCode={null}
      panActivationKeyCode={null}
      multiSelectionKeyCode={isMac ? "Meta" : "Control"}
      zoomOnDoubleClick={false}
      className="bg-canvas"
    >
      <Background variant={BackgroundVariant.Dots} gap={24} size={2} color="rgb(var(--fg) / 0.08)" />
      <ZoomControls />
    </ReactFlow>
  )
}
