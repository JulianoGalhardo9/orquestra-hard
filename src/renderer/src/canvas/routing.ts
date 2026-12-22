import type { CanvasEdge, CanvasNode } from '@/store/nodes'

/** Each line leaves from the sides that face each other: across the wider gap between the two nodes. */
export function routeEdges(nodes: CanvasNode[], edges: CanvasEdge[]): CanvasEdge[] {
  const byId = new Map(nodes.map((n) => [n.id, n]))
  return edges.map((edge) => {
    const a = byId.get(edge.source)
    const b = byId.get(edge.target)
    if (!a || !b) return edge
    const size = (n: CanvasNode) => ({ w: n.width ?? 0, h: n.height ?? 0 })
    const dx = b.position.x + size(b).w / 2 - (a.position.x + size(a).w / 2)
    const dy = b.position.y + size(b).h / 2 - (a.position.y + size(a).h / 2)
    const gapX = Math.abs(dx) - (size(a).w + size(b).w) / 2
    const gapY = Math.abs(dy) - (size(a).h + size(b).h) / 2
    const [sourceHandle, targetHandle] =
      gapX >= gapY ? (dx >= 0 ? ['right', 'left'] : ['left', 'right']) : dy >= 0 ? ['bottom', 'top'] : ['top', 'bottom']
    return { ...edge, sourceHandle, targetHandle }
  })
}
