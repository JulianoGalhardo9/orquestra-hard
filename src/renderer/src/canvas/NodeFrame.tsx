import { useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { NodeResizer } from '@xyflow/react'
import { transition } from '@/lib/motion'

export const HEADER_HEIGHT = 36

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
  closeLabel: string
  /** When set, closing asks first with this text. */
  confirmClose: string | null
  onClose(): void
  /** Called after a resize ends, e.g. to refit a terminal. */
  onResizeEnd?(): void
  children: ReactNode
}

/** Card shared by every node: header to drag by, resize handles when selected, and closing with confirmation. */
export function NodeFrame(props: NodeFrameProps) {
  const [confirming, setConfirming] = useState(false)

  const requestClose = () => {
    if (props.confirmClose) setConfirming(true)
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
        className={`flex h-full w-full flex-col overflow-hidden rounded-node border bg-surface transition-colors duration-200 ${
          props.selected ? 'border-fg' : 'border-line'
        }`}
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
      </motion.div>
    </>
  )
}
