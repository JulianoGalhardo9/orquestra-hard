import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { IPC } from '@shared/channels'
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
  },
}

contextBridge.exposeInMainWorld('orq', api)
