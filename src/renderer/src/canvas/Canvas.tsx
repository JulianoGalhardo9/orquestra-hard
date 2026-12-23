import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Background, BackgroundVariant, ConnectionMode, Panel, ReactFlow, useReactFlow, useViewport, type Viewport } from '@xyflow/react'
import { hasModifier, isMac } from '@/lib/keys'
import { nextNeedingYou, useRuntime } from '@/store/runtime'
import { useWorkspace } from '@/store/workspace'
import { AwayPanel } from '@/components/AwayPanel'
import { SpawnRequests } from '@/components/SpawnRequests'
import { MessageEdge } from './MessageEdge'
import { NoteNode } from './NoteNode'
import { TerminalNode } from './TerminalNode'
import { routeEdges } from './routing'
import { snapViewport } from './viewport'

const nodeTypes = { terminal: TerminalNode, note: NoteNode }
const edgeTypes = { message: MessageEdge }

/** ⌘J / Ctrl+J visits the agents waiting for the user, one after another. */
function useNextNeedingYou() {
  const last = useRef<string | null>(null)
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!hasModifier(event) || event.key.toLowerCase() !== 'j') return
      event.preventDefault()
      const ids = useWorkspace.getState().nodes.map((n) => n.id)
      const next = nextNeedingYou(ids, useRuntime.getState().agents, last.current)
      if (!next) return
      last.current = next
      useRuntime.getState().requestFocus(next)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])
}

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
      <p className="mt-1 text-ui text-muted">Crie um terminal ou uma nota pela barra acima.</p>
    </Panel>
  )
}

export function Canvas() {
  const nodes = useWorkspace((s) => s.nodes)
  const applyNodeChanges = useWorkspace((s) => s.applyNodeChanges)
  const edges = useWorkspace((s) => s.edges)
  const applyEdgeChanges = useWorkspace((s) => s.applyEdgeChanges)
  const connect = useWorkspace((s) => s.connect)
  useNextNeedingYou()
  const routed = useMemo(() => routeEdges(nodes, edges), [nodes, edges])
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
      edges={routed}
      edgeTypes={edgeTypes}
      // Ropes always stay behind the cards, also the ones of a selected card.
      elevateEdgesOnSelect={false}
      onEdgesChange={applyEdgeChanges}
      onConnect={connect}
      connectionMode={ConnectionMode.Loose}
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
      <Panel position="top-right" className="nowheel flex max-h-[calc(100%-30px)] w-[380px] max-w-[calc(100%-30px)] flex-col gap-3 overflow-y-auto">
        <SpawnRequests />
        <AwayPanel />
      </Panel>
    </ReactFlow>
  )
}
