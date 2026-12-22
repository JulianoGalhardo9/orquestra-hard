import { join } from 'node:path'
import { app, BrowserWindow, dialog, ipcMain, shell, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron'
import {
  IPC,
  noteReadSchema,
  noteWriteSchema,
  ptyCreateSchema,
  ptyKillSchema,
  ptyResizeSchema,
  ptyWriteSchema,
  workspaceOpenSchema,
} from '@shared/ipc'
import { workspaceSchema, type Launch, type Workspace } from '@shared/workspace'
import { claudeLaunch } from './agents/claude'
import { shellLaunch } from './agents/shell'
import type { LaunchCommand } from './agents/types'
import { resolveLoginPath } from './env'
import { isMac } from './platform'
import { PtyManager } from './pty/manager'
import { WorkspaceStore } from './store/workspaces'

let mainWindow: BrowserWindow | null = null

const store = new WorkspaceStore()

/** Workspaces opened in this run. The renderer refers to them by id; paths stay here. */
const opened = new Map<string, string>()

const ptys = new PtyManager({
  data: (id, data) => mainWindow?.webContents.send(IPC.ptyData, { id, data }),
  exit: (id, exitCode) => mainWindow?.webContents.send(IPC.ptyExit, { id, exitCode }),
})

/** Only our own window may drive the main process. */
function fromMainWindow(event: IpcMainEvent | IpcMainInvokeEvent): boolean {
  return mainWindow !== null && event.sender === mainWindow.webContents
}

function guard(event: IpcMainInvokeEvent): void {
  if (!fromMainWindow(event)) throw new Error('Origem não autorizada.')
}

function remember(workspace: Workspace): Workspace {
  opened.set(workspace.id, workspace.path)
  return workspace
}

function openedPath(workspaceId: string): string {
  const path = opened.get(workspaceId)
  if (!path) throw new Error('Workspace não está aberto.')
  return path
}

function resolveLaunch(launch: Launch, name: string): Promise<LaunchCommand> | LaunchCommand {
  return launch.adapter === 'claude' ? claudeLaunch(launch.sessionId, name) : shellLaunch()
}

/** `--workspace=<folder>` opens that folder at launch. */
function initialFolder(): string | null {
  const arg = process.argv.find((a) => a.startsWith('--workspace='))
  return arg ? arg.slice('--workspace='.length) : null
}

function registerIpc(): void {
  ipcMain.handle(IPC.ptyCreate, async (event, raw) => {
    guard(event)
    const input = ptyCreateSchema.parse(raw)
    const cwd = openedPath(input.workspaceId)
    const command = await resolveLaunch(input.launch, input.name)
    return ptys.create(input.id, input, cwd, command)
  })
  ipcMain.on(IPC.ptyWrite, (event, raw) => {
    const input = ptyWriteSchema.safeParse(raw)
    if (fromMainWindow(event) && input.success) ptys.write(input.data.id, input.data.data)
  })
  ipcMain.on(IPC.ptyResize, (event, raw) => {
    const input = ptyResizeSchema.safeParse(raw)
    if (fromMainWindow(event) && input.success) ptys.resize(input.data.id, input.data.cols, input.data.rows)
  })
  ipcMain.on(IPC.ptyKill, (event, raw) => {
    const input = ptyKillSchema.safeParse(raw)
    if (fromMainWindow(event) && input.success) void ptys.kill(input.data.id)
  })

  ipcMain.handle(IPC.workspaceList, (event) => {
    guard(event)
    return store.list()
  })
  ipcMain.handle(IPC.workspacePick, async (event) => {
    guard(event)
    if (!mainWindow) return null
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Abrir projeto',
      buttonLabel: 'Abrir',
      properties: ['openDirectory', 'createDirectory'],
    })
    const folder = result.filePaths[0]
    if (result.canceled || !folder) return null
    return remember(await store.openFolder(folder))
  })
  ipcMain.handle(IPC.workspaceOpen, async (event, raw) => {
    guard(event)
    const { id } = workspaceOpenSchema.parse(raw)
    const workspace = await store.get(id)
    // The folder may have moved or been deleted since the last session.
    return remember(await store.openFolder(workspace.path))
  })
  ipcMain.handle(IPC.workspaceInitial, async (event) => {
    guard(event)
    const folder = initialFolder()
    return folder ? remember(await store.openFolder(folder)) : null
  })
  ipcMain.handle(IPC.workspaceSave, async (event, raw) => {
    guard(event)
    const workspace = workspaceSchema.parse(raw)
    // The renderer never chooses where a workspace points.
    await store.save({ ...workspace, path: openedPath(workspace.id), updatedAt: new Date().toISOString() })
  })
  ipcMain.handle(IPC.noteRead, (event, raw) => {
    guard(event)
    const { workspaceId, noteId } = noteReadSchema.parse(raw)
    openedPath(workspaceId)
    return store.readNote(workspaceId, noteId)
  })
  ipcMain.handle(IPC.noteWrite, (event, raw) => {
    guard(event)
    const { workspaceId, noteId, body } = noteWriteSchema.parse(raw)
    openedPath(workspaceId)
    return store.writeNote(workspaceId, noteId, body)
  })
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 800,
    minHeight: 560,
    show: false,
    backgroundColor: '#0B0D10',
    // The top bar is ours on both systems: macOS keeps its traffic lights, Windows gets overlay buttons.
    ...(isMac
      ? { titleBarStyle: 'hiddenInset' as const, trafficLightPosition: { x: 14, y: 13 } }
      : { titleBarStyle: 'hidden' as const, titleBarOverlay: { color: '#121417', symbolColor: '#F2F1EC', height: 40 } }),
    webPreferences: {
      preload: join(__dirname, '../preload/index.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
    },
  })

  mainWindow.once('ready-to-show', () => mainWindow?.show())

  // The renderer never opens windows or navigates away; links go to the browser.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url)
    return { action: 'deny' }
  })
  mainWindow.webContents.on('will-navigate', (event) => event.preventDefault())

  // A reload starts a fresh canvas, so the terminals of the old one must go.
  mainWindow.webContents.on('did-start-navigation', ({ isMainFrame, isSameDocument }) => {
    if (isMainFrame && !isSameDocument) void ptys.killAll()
  })
  mainWindow.on('closed', () => {
    mainWindow = null
    void ptys.killAll()
  })

  if (!app.isPackaged && process.env.ELECTRON_RENDERER_URL) {
    void mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

let quitting = false
app.on('before-quit', (event) => {
  if (quitting) return
  event.preventDefault()
  quitting = true
  void ptys.killAll().finally(() => app.quit())
})

app.on('window-all-closed', () => app.quit())

void app.whenReady().then(async () => {
  await resolveLoginPath()
  registerIpc()
  createWindow()
})
