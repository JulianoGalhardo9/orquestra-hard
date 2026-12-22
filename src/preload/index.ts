import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { IPC } from '@shared/channels'
import type { AgentStatus, SpawnRequest, Transit } from '@shared/agents'
import type { OrqApi, PtyData, PtyExit } from '@shared/ipc'

/** Subscribes to a main→renderer channel without leaking the IPC event object. */
function subscribe<T>(channel: string, listener: (payload: T) => void): () => void {
  const handler = (_event: IpcRendererEvent, payload: T) => listener(payload)
  ipcRenderer.on(channel, handler)
  return () => ipcRenderer.removeListener(channel, handler)
}

const api: OrqApi = {
  platform: process.platform === 'win32' || process.platform === 'linux' ? process.platform : 'darwin',
  pty: {
    create: (input) => ipcRenderer.invoke(IPC.ptyCreate, input),
    write: (input) => ipcRenderer.send(IPC.ptyWrite, input),
    resize: (input) => ipcRenderer.send(IPC.ptyResize, input),
    kill: (id) => ipcRenderer.send(IPC.ptyKill, { id }),
    onData: (listener) => subscribe<PtyData>(IPC.ptyData, listener),
    onExit: (listener) => subscribe<PtyExit>(IPC.ptyExit, listener),
  },
  workspace: {
    list: () => ipcRenderer.invoke(IPC.workspaceList),
    pick: () => ipcRenderer.invoke(IPC.workspacePick),
    open: (id) => ipcRenderer.invoke(IPC.workspaceOpen, { id }),
    save: (workspace) => ipcRenderer.invoke(IPC.workspaceSave, workspace),
    initial: () => ipcRenderer.invoke(IPC.workspaceInitial),
  },
  note: {
    read: (workspaceId, noteId) => ipcRenderer.invoke(IPC.noteRead, { workspaceId, noteId }),
    write: (workspaceId, noteId, body) => ipcRenderer.invoke(IPC.noteWrite, { workspaceId, noteId, body }),
    onChanged: (listener) => subscribe<{ noteId: string }>(IPC.noteChanged, listener),
  },
  files: {
    list: (workspaceId, path) => ipcRenderer.invoke(IPC.filesList, { workspaceId, path }),
  },
  worktree: {
    supported: (id) => ipcRenderer.invoke(IPC.worktreeSupported, { id }),
    changes: (workspaceId, nodeId) => ipcRenderer.invoke(IPC.worktreeChanges, { workspaceId, nodeId }),
    bring: (input) => ipcRenderer.invoke(IPC.worktreeBring, input),
    discard: (input) => ipcRenderer.invoke(IPC.worktreeDiscard, input),
    remove: (input) => ipcRenderer.invoke(IPC.worktreeRemove, input),
  },
  agents: {
    installed: () => ipcRenderer.invoke(IPC.agentsInstalled),
  },
  bus: {
    pause: (paused) => ipcRenderer.send(IPC.busPause, { paused }),
    onStatus: (listener) => subscribe<AgentStatus>(IPC.agentStatus, listener),
    onSpawnRequests: (listener) => subscribe<SpawnRequest[]>(IPC.spawnRequests, listener),
    decideSpawn: (id, nodeId) => ipcRenderer.send(IPC.spawnDecide, { id, nodeId }),
    onTransit: (listener) => subscribe<Transit>(IPC.transit, listener),
  },
}

contextBridge.exposeInMainWorld('orq', api)
