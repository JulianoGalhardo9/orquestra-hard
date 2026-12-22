import { create } from 'zustand'
import type { Connection, EdgeChangeset, NodeChangeset, Viewport, XYPosition } from '@xyflow/react'
import type { SpawnRequest } from '@shared/agents'
import type { RoleId } from '@shared/roles'
import type { Adapter, Workspace } from '@shared/workspace'
import {
  NOTE_SIZE,
  TERMINAL_SIZE,
  DRAG_HANDLE,
  defaultName,
  freeSpot,
  nameTaken,
  nextName,
  toFlowEdge,
  toFlowNode,
  toWorkspace,
  type CanvasEdge,
  type CanvasNode,
} from './nodes'

type Meta = Pick<Workspace, 'id' | 'path' | 'name'>

interface WorkspaceState {
  meta: Meta | null
  nodes: CanvasNode[]
  edges: CanvasEdge[]
  viewport: Viewport
  /** Last save failure, shown until the next save works. */
  saveError: string | null
  /** Something that ended badly after the user moved on; stays until dismissed. */
  notice: string | null
  load(workspace: Workspace): void
  close(): void
  applyNodeChanges(changes: NodeChangeset<CanvasNode>): void
  setViewport(viewport: Viewport): void
  applyEdgeChanges(changes: EdgeChangeset<CanvasEdge>): void
  connect(connection: Connection): void
  removeEdge(id: string): void
  addTerminal(adapter: Adapter, center: XYPosition, name?: string, role?: RoleId, isolated?: boolean): string
  /** Creates the agent a Lead asked for, beside it and already connected. */
  addRequested(request: SpawnRequest, isolated: boolean): string | null
  addNote(center: XYPosition): string
  removeNode(id: string): void
}

function newId(): string {
  return crypto.randomUUID()
}

/** A new node is selected alone, so it sits on top and is ready to use. */
function withNew(nodes: CanvasNode[], node: CanvasNode): CanvasNode[] {
  return [...nodes.map((n) => (n.selected ? { ...n, selected: false } : n)), { ...node, selected: true }]
}

export const useWorkspace = create<WorkspaceState>()((set, get) => ({
  meta: null,
  nodes: [],
  edges: [],
  viewport: { x: 0, y: 0, zoom: 1 },
  saveError: null,
  notice: null,

  load: (workspace) =>
    set({
      meta: { id: workspace.id, path: workspace.path, name: workspace.name },
      nodes: workspace.nodes.map(toFlowNode),
      edges: workspace.edges.map(toFlowEdge),
      viewport: workspace.viewport,
      saveError: null,
    }),

  close: () => set({ meta: null, nodes: [], edges: [], viewport: { x: 0, y: 0, zoom: 1 } }),

  applyNodeChanges: (changes) => set({ nodes: changes.applyTo(get().nodes) }),

  setViewport: (viewport) => set({ viewport }),

  addTerminal: (adapter, center, chosen, role, isolated) => {
    const { nodes } = get()
    const id = newId()
    const name = chosen ?? defaultName(adapter, nodes, role)
    const node: CanvasNode = {
      id,
      type: 'terminal',
      position: freeSpot(nodes, TERMINAL_SIZE, center),
      ...TERMINAL_SIZE,
      dragHandle: DRAG_HANDLE,
      data: { name, role, isolated, launch: adapter === 'claude' ? { adapter, sessionId: crypto.randomUUID() } : { adapter } },
    }
    set({ nodes: withNew(nodes, node) })
    return id
  },

  addRequested: ({ from, role, name }, isolated) => {
    const { nodes, edges } = get()
    const lead = nodes.find((n) => n.id === from)
    if (!lead) return null
    const id = newId()
    const center = {
      x: lead.position.x + (lead.width ?? 0) / 2,
      y: lead.position.y + (lead.height ?? 0) / 2,
    }
    const node: CanvasNode = {
      id,
      type: 'terminal',
      position: freeSpot(nodes, TERMINAL_SIZE, center),
      ...TERMINAL_SIZE,
      dragHandle: DRAG_HANDLE,
      data: {
        name: name && !nameTaken(name, nodes) ? name : defaultName('claude', nodes, role),
        role,
        isolated: isolated || undefined,
        createdBy: from,
        launch: { adapter: 'claude', sessionId: crypto.randomUUID() },
      },
    }
    // Not selected: the user keeps working where they are.
    set({ nodes: [...nodes, node], edges: [...edges, toFlowEdge({ id: newId(), source: from, target: id })] })
    flushSave()
    return id
  },

  addNote: (center) => {
    const { nodes } = get()
    const id = newId()
    const node: CanvasNode = {
      id,
      type: 'note',
      position: freeSpot(nodes, NOTE_SIZE, center),
      ...NOTE_SIZE,
      dragHandle: DRAG_HANDLE,
      data: { name: nextName('Nota', nodes) },
    }
    set({ nodes: withNew(nodes, node) })
    return id
  },

  applyEdgeChanges: (changes) => set({ edges: changes.applyTo(get().edges) }),

  // One line per pair: it carries messages both ways.
  connect: ({ source, target }) => {
    const { edges } = get()
    const linked = edges.some(
      (e) => (e.source === source && e.target === target) || (e.source === target && e.target === source),
    )
    if (source === target || linked) return
    set({ edges: [...edges, toFlowEdge({ id: newId(), source, target })] })
    flushSave()
  },

  removeEdge: (id) => {
    set({ edges: get().edges.filter((e) => e.id !== id) })
    flushSave()
  },

  // The main process learns of a removal at once: a line or node gone means no more access.
  removeNode: (id) => {
    const { nodes, edges } = get()
    set({ nodes: nodes.filter((n) => n.id !== id), edges: edges.filter((e) => e.source !== id && e.target !== id) })
    flushSave()
  },
}))

const SAVE_DELAY_MS = 400
let timer: ReturnType<typeof setTimeout> | null = null

/** Saves a moment after the layout stops changing. Selection alone does not count as a change. */
function scheduleSave(): void {
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => {
    timer = null
    const { meta, nodes, edges, viewport } = useWorkspace.getState()
    if (!meta) return
    window.orq.workspace
      .save(toWorkspace(meta, nodes, edges, viewport))
      .then(() => useWorkspace.setState({ saveError: null }))
      .catch(() => useWorkspace.setState({ saveError: 'Não foi possível salvar o projeto. Suas mudanças seguem abertas aqui.' }))
  }, SAVE_DELAY_MS)
}

/** Saves right away, e.g. before the window closes. */
export function flushSave(): void {
  if (!timer) return
  clearTimeout(timer)
  timer = null
  const { meta, nodes, edges, viewport } = useWorkspace.getState()
  if (meta) void window.orq.workspace.save(toWorkspace(meta, nodes, edges, viewport))
}

/** A layout fingerprint without selection or other UI-only state. */
function layoutKey(state: WorkspaceState): string {
  if (!state.meta) return ''
  return JSON.stringify(toWorkspace(state.meta, state.nodes, state.edges, state.viewport), (key, value) =>
    key === 'updatedAt' ? undefined : value,
  )
}

let lastKey = ''
useWorkspace.subscribe((state, previous) => {
  if (state.meta?.id !== previous.meta?.id) {
    lastKey = layoutKey(state)
    return
  }
  const key = layoutKey(state)
  if (key !== lastKey) {
    lastKey = key
    scheduleSave()
  }
})
