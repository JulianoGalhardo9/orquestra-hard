import { create } from 'zustand'
import type { NodeChangeset, Viewport, XYPosition } from '@xyflow/react'
import type { Workspace } from '@shared/workspace'
import {
  NOTE_SIZE,
  TERMINAL_SIZE,
  DRAG_HANDLE,
  freeSpot,
  nextName,
  toFlowNode,
  toWorkspace,
  type CanvasNode,
} from './nodes'

type Meta = Pick<Workspace, 'id' | 'path' | 'name'>

interface WorkspaceState {
  meta: Meta | null
  nodes: CanvasNode[]
  viewport: Viewport
  /** Last save failure, shown until the next save works. */
  saveError: string | null
  load(workspace: Workspace): void
  close(): void
  applyNodeChanges(changes: NodeChangeset<CanvasNode>): void
  setViewport(viewport: Viewport): void
  addTerminal(adapter: 'shell' | 'claude', center: XYPosition): string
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
  viewport: { x: 0, y: 0, zoom: 1 },
  saveError: null,

  load: (workspace) =>
    set({
      meta: { id: workspace.id, path: workspace.path, name: workspace.name },
      nodes: workspace.nodes.map(toFlowNode),
      viewport: workspace.viewport,
      saveError: null,
    }),

  close: () => set({ meta: null, nodes: [], viewport: { x: 0, y: 0, zoom: 1 } }),

  applyNodeChanges: (changes) => set({ nodes: changes.applyTo(get().nodes) }),

  setViewport: (viewport) => set({ viewport }),

  addTerminal: (adapter, center) => {
    const { nodes } = get()
    const id = newId()
    const name = nextName(adapter === 'claude' ? 'Claude' : 'Terminal', nodes)
    const node: CanvasNode = {
      id,
      type: 'terminal',
      position: freeSpot(nodes, TERMINAL_SIZE, center),
      ...TERMINAL_SIZE,
      dragHandle: DRAG_HANDLE,
      data: { name, launch: adapter === 'claude' ? { adapter, sessionId: crypto.randomUUID() } : { adapter } },
    }
    set({ nodes: withNew(nodes, node) })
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

  removeNode: (id) => set({ nodes: get().nodes.filter((n) => n.id !== id) }),
}))

const SAVE_DELAY_MS = 400
let timer: ReturnType<typeof setTimeout> | null = null

/** Saves a moment after the layout stops changing. Selection alone does not count as a change. */
function scheduleSave(): void {
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => {
    timer = null
    const { meta, nodes, viewport } = useWorkspace.getState()
    if (!meta) return
    window.orq.workspace
      .save(toWorkspace(meta, nodes, viewport))
      .then(() => useWorkspace.setState({ saveError: null }))
      .catch(() => useWorkspace.setState({ saveError: 'Não foi possível salvar o projeto. Suas mudanças seguem abertas aqui.' }))
  }, SAVE_DELAY_MS)
}

/** Saves right away, e.g. before the window closes. */
export function flushSave(): void {
  if (!timer) return
  clearTimeout(timer)
  timer = null
  const { meta, nodes, viewport } = useWorkspace.getState()
  if (meta) void window.orq.workspace.save(toWorkspace(meta, nodes, viewport))
}

/** A layout fingerprint without selection or other UI-only state. */
function layoutKey(state: WorkspaceState): string {
  if (!state.meta) return ''
  return JSON.stringify(toWorkspace(state.meta, state.nodes, state.viewport), (key, value) =>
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
