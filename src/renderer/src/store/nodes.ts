import type { Node, Viewport, XYPosition } from '@xyflow/react'
import type { Launch, Workspace, WorkspaceNode } from '@shared/workspace'

export type TerminalFlowNode = Node<{ name: string; launch: Launch }, 'terminal'>
export type NoteFlowNode = Node<{ name: string }, 'note'>
export type CanvasNode = TerminalFlowNode | NoteFlowNode

export const TERMINAL_SIZE = { width: 760, height: 480 }
export const TERMINAL_MIN = { width: 420, height: 240 }
export const NOTE_SIZE = { width: 340, height: 260 }
export const NOTE_MIN = { width: 200, height: 120 }

/** Nodes are dragged by their header only, so the body stays free for typing and selecting. */
export const DRAG_HANDLE = '.node-drag-handle'

export function toFlowNode(node: WorkspaceNode): CanvasNode {
  const base = {
    id: node.id,
    position: node.position,
    width: node.size.width,
    height: node.size.height,
    dragHandle: DRAG_HANDLE,
  }
  return node.kind === 'terminal'
    ? { ...base, type: 'terminal', data: { name: node.name, launch: node.launch } }
    : { ...base, type: 'note', data: { name: node.name } }
}

export function toWorkspaceNode(node: CanvasNode): WorkspaceNode {
  const base = {
    id: node.id,
    name: node.data.name,
    position: { x: Math.round(node.position.x), y: Math.round(node.position.y) },
    size: {
      width: Math.round(node.width ?? node.measured?.width ?? 0),
      height: Math.round(node.height ?? node.measured?.height ?? 0),
    },
  }
  return node.type === 'terminal'
    ? { ...base, kind: 'terminal', launch: node.data.launch }
    : { ...base, kind: 'note' }
}

export function toWorkspace(meta: Pick<Workspace, 'id' | 'path' | 'name'>, nodes: CanvasNode[], viewport: Viewport): Workspace {
  return {
    version: 1,
    ...meta,
    nodes: nodes.map(toWorkspaceNode),
    viewport,
    updatedAt: new Date().toISOString(),
  }
}

/** "Claude 3" after "Claude 1" and "Claude 2": the next free number for a prefix. */
export function nextName(prefix: string, nodes: CanvasNode[]): string {
  const pattern = new RegExp(`^${prefix} (\\d+)$`)
  const taken = nodes.map((n) => Number(pattern.exec(n.data.name)?.[1] ?? 0))
  return `${prefix} ${Math.max(0, ...taken) + 1}`
}

const GAP = 24

interface Box {
  x: number
  y: number
  width: number
  height: number
}

function boxOf(node: CanvasNode): Box {
  return { ...node.position, width: node.width ?? 0, height: node.height ?? 0 }
}

function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.width + GAP && b.x < a.x + a.width + GAP && a.y < b.y + b.height + GAP && b.y < a.y + a.height + GAP
}

/**
 * Where a new node goes: centred on the view when that spot is free, otherwise the
 * nearest free spot beside the nodes in the way, so nothing is created hidden underneath.
 */
export function freeSpot(nodes: CanvasNode[], size: { width: number; height: number }, center: XYPosition): XYPosition {
  const start = { x: Math.round(center.x - size.width / 2), y: Math.round(center.y - size.height / 2) }
  const boxes = nodes.map(boxOf)
  const isFree = (p: XYPosition) => !boxes.some((b) => overlaps({ ...p, ...size }, b))
  if (isFree(start)) return start

  // Candidates hug each existing node on its four sides; the closest free one wins.
  const candidates = boxes.flatMap((b) => [
    { x: b.x + b.width + GAP, y: b.y },
    { x: b.x, y: b.y + b.height + GAP },
    { x: b.x - size.width - GAP, y: b.y },
    { x: b.x, y: b.y - size.height - GAP },
  ])
  const distance = (p: XYPosition) => Math.hypot(p.x - start.x, p.y - start.y)
  const best = candidates.filter(isFree).sort((a, b) => distance(a) - distance(b))[0]
  return best ?? start
}
