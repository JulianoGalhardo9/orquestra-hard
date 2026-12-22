import { BaseEdge, EdgeLabelRenderer, Position, type EdgeProps } from '@xyflow/react'
import { prefersReducedMotion } from '@/lib/motion'
import type { CanvasEdge } from '@/store/nodes'
import { useRuntime } from '@/store/runtime'
import { useWorkspace } from '@/store/workspace'
import { useRope } from './useRope'

/** A rope between two nodes; while a message travels it turns dashed in the sender's color with a pulse. */
export function MessageEdge(props: EdgeProps<CanvasEdge>) {
  const { id, source, target, selected, sourceX, sourceY, targetX, targetY } = props
  const stacked = props.sourcePosition === Position.Top || props.sourcePosition === Position.Bottom
  const { path, middle } = useRope(sourceX, sourceY, targetX, targetY, stacked, props.data?.course)
  const transit = useRuntime((s) =>
    s.transits.findLast((t) => (t.from === source && t.to === target) || (t.from === target && t.to === source)),
  )
  const senderRole = useWorkspace((s) => {
    const node = transit && s.nodes.find((n) => n.id === transit.from)
    return node?.type === 'terminal' ? (node.data.role ?? 'none') : 'none'
  })
  const removeEdge = useWorkspace((s) => s.removeEdge)
  // The path runs from source to target; a reply runs it backwards.
  const backwards = transit?.from === target

  return (
    <>
      <BaseEdge id={id} path={path} className={`message-edge ${selected ? 'selected-edge' : ''}`} />
      {transit && (
        <g key={transit.key} className={`role-${senderRole}`} data-testid="edge-transit">
          <path d={path} className={`edge-in-transit ${backwards ? 'backwards' : ''}`} />
          {!prefersReducedMotion() && (
            <circle r="3" className="edge-pulse">
              <animateMotion
                path={path}
                dur="1.2s"
                repeatCount="1"
                fill="freeze"
                keyPoints={backwards ? '1;0' : '0;1'}
                keyTimes="0;1"
                calcMode="linear"
              />
            </circle>
          )}
        </g>
      )}
      {selected && (
        <EdgeLabelRenderer>
          <button
            type="button"
            className="btn-secondary nodrag nopan pointer-events-auto absolute bg-bg"
            style={{ transform: `translate(-50%, -50%) translate(${middle.x}px, ${middle.y}px)`, zIndex: 2000 }}
            onClick={() => removeEdge(id)}
          >
            Desconectar
          </button>
        </EdgeLabelRenderer>
      )}
    </>
  )
}
