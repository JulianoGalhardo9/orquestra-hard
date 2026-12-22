import { useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { Handle, NodeResizeControl, NodeResizer, Position, useNodeConnections } from '@xyflow/react'
import { transition } from '@/lib/motion'
import { LinkOverlay } from './LinkOverlay'

export const HEADER_HEIGHT = 36

const SIDES = [
  ['left', Position.Left],
  ['right', Position.Right],
  ['top', Position.Top],
  ['bottom', Position.Bottom],
] as const

interface NodeFrameProps {
  id: string
  selected: boolean
  minWidth: number
  minHeight: number
  /** Kind of node, with its glyph: "Shell", "Claude", "Nota". */
  kind: ReactNode
  name: string
  status?: ReactNode
  meta?: ReactNode
  /** Extra buttons in the header. */
  actions?: ReactNode
  closeLabel: string
  /** Extra classes on the card, e.g. the role color. */
  className?: string
  /** When set, closing asks first with this text. */
  confirmClose: string | null
  /** Takes over the close button, e.g. to show what would be lost. */
  onCloseRequest?(): void
  onClose(): void
  /** Called after a resize ends, e.g. to refit a terminal. */
  onResizeEnd?(): void
  children: ReactNode
}

/** Card shared by every node: header to drag by, resize handles when selected, and closing with confirmation. */
export function NodeFrame(props: NodeFrameProps) {
  const [confirming, setConfirming] = useState(false)
  // Sides where a line arrives keep their dot visible: it is the end of the line.
  const linked = new Set(
    useNodeConnections({ id: props.id }).map((c) => (c.source === props.id ? c.sourceHandle : c.targetHandle)),
  )

  const requestClose = () => {
    if (props.onCloseRequest) props.onCloseRequest()
    else if (props.confirmClose) setConfirming(true)
    else props.onClose()
  }

  return (
    <>
      <NodeResizer
        nodeId={props.id}
        isVisible={props.selected}
        minWidth={props.minWidth}
        minHeight={props.minHeight}
        lineClassName="node-resize-line"
        handleClassName="node-resize-handle"
        onResizeEnd={props.onResizeEnd}
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={transition.enter}
        className={`node-card relative flex h-full w-full flex-col overflow-hidden rounded-node border bg-surface transition-colors duration-200 ${
          props.selected ? 'border-fg' : 'border-line'
        } ${props.className ?? ''}`}
        data-node-id={props.id}
      >
        <header
          className="node-drag-handle flex shrink-0 cursor-grab items-center gap-3 border-b border-line pl-3 pr-1.5 active:cursor-grabbing"
          style={{ height: HEADER_HEIGHT }}
        >
          <span className="inline-flex shrink-0 items-center gap-1.5 text-meta font-semibold text-muted">{props.kind}</span>
          <span className="truncate text-ui font-semibold">{props.name}</span>
          {props.status}
          <span className="ml-auto truncate font-mono text-meta text-faint">{props.meta}</span>
          {props.actions}
          <button
            type="button"
            className="nodrag grid size-6 shrink-0 place-items-center rounded-full text-muted transition-colors duration-200 hover:bg-fg/10 hover:text-fg"
            aria-label={props.closeLabel}
            title={props.closeLabel}
            onClick={requestClose}
          >
            <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
              <path d="M1 1 L9 9 M9 1 L1 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </header>

        <div className="relative min-h-0 flex-1">
          {props.children}

          {confirming && props.confirmClose && (
            <div
              role="alertdialog"
              aria-label={props.closeLabel}
              className="nodrag absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-surface px-3 py-2"
            >
              <span className="text-meta text-fg">{props.confirmClose}</span>
              <span className="flex shrink-0 gap-2">
                <button type="button" className="btn-secondary" onClick={() => setConfirming(false)} autoFocus>
                  Cancelar
                </button>
                <button type="button" className="btn-primary" onClick={props.onClose}>
                  {props.closeLabel}
                </button>
              </span>
            </div>
          )}
        </div>
        <LinkOverlay id={props.id} name={props.name} />
      </motion.div>
      {/* Always there, so resizing does not depend on finding an invisible edge. */}
      <NodeResizeControl
        nodeId={props.id}
        position="bottom-right"
        minWidth={props.minWidth}
        minHeight={props.minHeight}
        className="node-grip"
        onResizeEnd={props.onResizeEnd}
      >
        <svg width="12" height="12" viewBox="0 0 12 12" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true">
          <path d="M11 3 L3 11 M11 7.5 L7.5 11" />
        </svg>
      </NodeResizeControl>
      {/* Loose connection mode: a line can start and end on any side. */}
      {SIDES.map(([id, position]) => (
        <Handle
          key={id}
          type="source"
          position={position}
          id={id}
          className={linked.has(id) ? 'linked' : ''}
          aria-label={`Ponto de conexão de ${props.name}`}
        />
      ))}
    </>
  )
}
