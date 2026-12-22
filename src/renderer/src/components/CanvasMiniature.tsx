import type { WorkspaceSummary } from '@shared/workspace'

const PADDING = 90
/** Small canvases are not blown up: a single terminal still looks like one on a canvas. */
const MIN_VIEW = { width: 1700, height: 900 }

/** A project's canvas as it was left: same places, role colors and lines. The lines move on hover. */
export function CanvasMiniature({ nodes, edges }: Pick<WorkspaceSummary, 'nodes' | 'edges'>) {
  const left = Math.min(...nodes.map((n) => n.position.x)) - PADDING
  const top = Math.min(...nodes.map((n) => n.position.y)) - PADDING
  const right = Math.max(...nodes.map((n) => n.position.x + n.size.width)) + PADDING
  const bottom = Math.max(...nodes.map((n) => n.position.y + n.size.height)) + PADDING
  const width = Math.max(right - left, MIN_VIEW.width)
  const height = Math.max(bottom - top, MIN_VIEW.height)
  const view = [(left + right - width) / 2, (top + bottom - height) / 2, width, height]

  const center = (id: string) => {
    const node = nodes.find((n) => n.id === id)
    return node && { x: node.position.x + node.size.width / 2, y: node.position.y + node.size.height / 2 }
  }

  return (
    <svg viewBox={view.join(' ')} aria-hidden="true" className="absolute inset-0 h-full w-full">
      {edges.map(({ id, source, target }) => {
        const a = center(source)
        const b = center(target)
        if (!a || !b) return null
        const d = `M ${a.x} ${a.y} Q ${(a.x + b.x) / 2} ${Math.max(a.y, b.y) + 60} ${b.x} ${b.y}`
        return (
          <g key={id}>
            <path d={d} fill="none" strokeWidth="1.5" vectorEffect="non-scaling-stroke" className="stroke-fg/50" />
            <path d={d} vectorEffect="non-scaling-stroke" className="edge-in-transit opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100" />
          </g>
        )
      })}
      {nodes.map((node) => {
        const { x, y } = node.position
        const { width: w, height: h } = node.size
        const terminal = node.kind === 'terminal'
        const role = terminal ? node.role : undefined
        return (
          <g key={node.id} className={`role-${role ?? 'none'}`}>
            <rect x={x} y={y} width={w} height={h} rx="22" strokeWidth="1" vectorEffect="non-scaling-stroke" className={`stroke-fg/40 ${terminal ? 'fill-black' : 'fill-surface'}`} />
            {terminal && <path d={`M ${x} ${y + 66} V ${y + 22} Q ${x} ${y} ${x + 22} ${y} H ${x + w - 22} Q ${x + w} ${y} ${x + w} ${y + 22} V ${y + 66} Z`} className="fill-surface" />}
            {terminal && <circle cx={x + 38} cy={y + 34} r="13" className="fill-accent" />}
            {/* Stand-ins for text, too small to read here anyway. */}
            {(terminal ? [0.5, 0.72, 0.36] : [0.62, 0.78, 0.44]).map((length, i) => {
              const lineY = y + (terminal ? 112 : 52) + i * 48
              return lineY < y + h - 24 && (
                <rect key={i} x={x + 34} y={lineY} width={(w - 68) * length} height="14" rx="7" className={i === 0 ? 'fill-accent/70' : 'fill-fg/25'} />
              )
            })}
          </g>
        )
      })}
    </svg>
  )
}
