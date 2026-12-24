import { join } from 'node:path'
import { chmod } from 'node:fs/promises'
import { app, BrowserWindow, dialog, ipcMain, Menu, session, shell, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron'
import {
  busPauseSchema,
  filesListSchema,
  IPC,
  noteReadSchema,
  noteWriteSchema,
  ptyCreateSchema,
  ptyKillSchema,
  ptyResizeSchema,
  ptyWriteSchema,
  spawnDecideSchema,
  workspaceOpenSchema,
  worktreeActionSchema,
  worktreeSchema,
  type WorktreeAction,
} from '@shared/ipc'
import { workspaceSchema, type Workspace } from '@shared/workspace'
import { APP_URL, registerAppScheme, serveApp } from './appProtocol'
import { claudeLaunch, claudeVersion } from './agents/claude'
import { cliLaunch, PLAIN_CLIS } from './agents/cli'
import { agentPrompt, stateFromHook, writeHookSettings } from './agents/orchestra'
import { shellLaunch } from './agents/shell'
import { Router } from './bus/router'
import { startBus, type BusHandler } from './bus/server'
import { installShims } from './bus/shims'
import { resolveLoginPath } from './env'
import { Worktrees } from './git/worktree'
import { findExecutable, isMac, isWindows } from './platform'
import { PtyManager, type OrqEnv } from './pty/manager'
import { listFolder } from './store/files'
import { orqHome, WorkspaceStore } from './store/workspaces'

registerAppScheme()

let mainWindow: BrowserWindow | null = null

const store = new WorkspaceStore()
const worktrees = new Worktrees(orqHome())

/** The last process of each terminal node, to close it before deleting its folder. */
const nodePtys = new Map<string, string>()

/** Workspaces opened in this run. The renderer refers to them by id; paths stay here. */
const opened = new Map<string, string>()

/** Last saved canvas of each open workspace: who is connected to whom. */
const graphs = new Map<string, Workspace>()

const send = (channel: string, payload: unknown) => {
  if (mainWindow && !mainWindow.webContents.isDestroyed()) mainWindow.webContents.send(channel, payload)
}

const ptys = new PtyManager({
  data: (id, data) => send(IPC.ptyData, { id, data }),
  exit: (id, exitCode) => {
    router.exited(id)
    send(IPC.ptyExit, { id, exitCode })
  },
})

const router = new Router({
  graph: (workspaceId) => graphs.get(workspaceId),
  write: (ptyId, data) => ptys.write(ptyId, data),
  log: (workspaceId, entry) => void store.logMessage(workspaceId, entry).catch(() => {}),
  status: (status) => send(IPC.agentStatus, status),
  transit: (transit) => send(IPC.transit, transit),
  spawnRequests: (requests) => send(IPC.spawnRequests, requests),
  readNote: (workspaceId, noteId) => store.readNote(workspaceId, noteId),
  writeNote: async (workspaceId, noteId, body) => {
    await store.writeNote(workspaceId, noteId, body)
    send(IPC.noteChanged, { noteId })
  },
})

const onBusRequest: BusHandler = async (request, signal) => {
  if (request.command !== 'hook') return router.handle(request, signal)
  const terminal = router.terminalFor(request.token)
  const state = stateFromHook(request.event, request.payload)
  if (terminal && state) router.setState(terminal.ptyId, state)
  return { ok: true, output: '' }
}

/** Filled once at startup: where the bus listens and where `orq` lives. */
let orchestra: { address: string; bin: string; settings: string }

/** Only the page of our own window may drive the main process, never a frame inside it. */
function fromMainWindow(event: IpcMainEvent | IpcMainInvokeEvent): boolean {
  return mainWindow !== null && event.sender === mainWindow.webContents && event.senderFrame === mainWindow.webContents.mainFrame
}

function guard(event: IpcMainInvokeEvent): void {
  if (!fromMainWindow(event)) throw new Error('Origem não autorizada.')
}

function remember(workspace: Workspace): Workspace {
  opened.set(workspace.id, workspace.path)
  graphs.set(workspace.id, workspace)
  return workspace
}

function openedPath(workspaceId: string): string {
  const path = opened.get(workspaceId)
  if (!path) throw new Error('Workspace não está aberto.')
  return path
}

/** `--workspace=<folder>` opens that folder at launch. */
function initialFolder(): string | null {
  const arg = process.argv.find((a) => a.startsWith('--workspace='))
  return arg ? arg.slice('--workspace='.length) : null
}

/** Copies being deleted. The window does not wait for them, but quitting does. */
const removals = new Set<Promise<void>>()

async function removeCopy({ workspaceId, nodeId, tree }: WorktreeAction): Promise<void> {
  const project = openedPath(workspaceId)
  // The whole process tree at once: helpers of the agent would keep the folder in use.
  await ptys.kill(nodePtys.get(nodeId) ?? '', { force: true })
  nodePtys.delete(nodeId)
  await worktrees.check(project, workspaceId, nodeId, tree).catch((error: unknown) => {
    throw new Error(`A cópia foi mantida em ${worktrees.dir(workspaceId, nodeId)}.`, { cause: error })
  })
  await worktrees.remove(project, workspaceId, nodeId)
}

function registerIpc(): void {
  ipcMain.handle(IPC.ptyCreate, async (event, raw) => {
    guard(event)
    const input = ptyCreateSchema.parse(raw)
    const project = openedPath(input.workspaceId)
    const cwd = input.isolated ? await worktrees.ensure(project, input.workspaceId, input.nodeId) : project
    const isClaude = input.launch.adapter === 'claude'
    const command =
      input.launch.adapter === 'claude'
        ? await claudeLaunch(input.launch.sessionId, input.name, {
            settings: orchestra.settings,
            prompt: agentPrompt(input.name, input.role, input.isolated),
          })
        : input.launch.adapter === 'shell'
          ? shellLaunch()
          : await cliLaunch(input.launch.adapter)
    const token = router.register({
      ptyId: input.id,
      nodeId: input.nodeId,
      workspaceId: input.workspaceId,
      receives: isClaude,
    })
    const env: OrqEnv = {
      bin: orchestra.bin,
      vars: {
        ORQ_SOCKET: orchestra.address,
        ORQ_NODE_ID: input.nodeId,
        ORQ_TOKEN: token,
        ORQ_NODE: process.execPath,
        ORQ_CLI: join(__dirname, 'orq.js'),
      },
    }
    nodePtys.set(input.nodeId, input.id)
    try {
      return ptys.create(input.id, input, cwd, command, env)
    } catch (error) {
      router.exited(input.id)
      throw error
    }
  })
  ipcMain.on(IPC.ptyWrite, (event, raw) => {
    const input = ptyWriteSchema.safeParse(raw)
    if (!fromMainWindow(event) || !input.success) return
    router.userInput(input.data.id, input.data.data)
    ptys.write(input.data.id, input.data.data)
  })
  ipcMain.on(IPC.ptyResize, (event, raw) => {
    const input = ptyResizeSchema.safeParse(raw)
    if (fromMainWindow(event) && input.success) ptys.resize(input.data.id, input.data.cols, input.data.rows)
  })
  ipcMain.on(IPC.ptyKill, (event, raw) => {
    const input = ptyKillSchema.safeParse(raw)
    if (fromMainWindow(event) && input.success) void ptys.kill(input.data.id)
  })

  ipcMain.handle(IPC.filesList, (event, raw) => {
    guard(event)
    const { workspaceId, path } = filesListSchema.parse(raw)
    return listFolder(openedPath(workspaceId), path)
  })
  ipcMain.handle(IPC.agentsInstalled, async (event) => {
    guard(event)
    const names = { claude: 'claude', ...PLAIN_CLIS }
    const found = await Promise.all(
      Object.entries(names).map(async ([adapter, name]) => ((await findExecutable(name)) ? adapter : null)),
    )
    return ['shell', ...found.filter(Boolean)]
  })

  ipcMain.handle(IPC.worktreeSupported, (event, raw) => {
    guard(event)
    return worktrees.supported(openedPath(workspaceOpenSchema.parse(raw).id))
  })
  ipcMain.handle(IPC.worktreeChanges, (event, raw) => {
    guard(event)
    const { workspaceId, nodeId } = worktreeSchema.parse(raw)
    return worktrees.changes(openedPath(workspaceId), workspaceId, nodeId)
  })
  ipcMain.handle(IPC.worktreeBring, (event, raw) => {
    guard(event)
    const { workspaceId, nodeId, tree } = worktreeActionSchema.parse(raw)
    return worktrees.bring(openedPath(workspaceId), workspaceId, nodeId, tree)
  })
  ipcMain.handle(IPC.worktreeDiscard, (event, raw) => {
    guard(event)
    const { workspaceId, nodeId, tree } = worktreeActionSchema.parse(raw)
    return worktrees.discard(openedPath(workspaceId), workspaceId, nodeId, tree)
  })
  ipcMain.handle(IPC.worktreeRemove, (event, raw) => {
    guard(event)
    const removal = removeCopy(worktreeActionSchema.parse(raw))
    removals.add(removal)
    return removal.finally(() => removals.delete(removal))
  })

  ipcMain.on(IPC.busPause, (event, raw) => {
    const input = busPauseSchema.safeParse(raw)
    if (fromMainWindow(event) && input.success) router.setPaused(input.data.paused)
  })

  ipcMain.on(IPC.spawnDecide, (event, raw) => {
    const input = spawnDecideSchema.safeParse(raw)
    if (fromMainWindow(event) && input.success) router.decide(input.data.id, input.data.nodeId)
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
    const saved = { ...workspace, path: openedPath(workspace.id), updatedAt: new Date().toISOString() }
    graphs.set(saved.id, saved)
    await store.save(saved)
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
    // Packaged, the icon comes from the executable itself.
    icon: app.isPackaged ? undefined : join(__dirname, '../../resources/icon.png'),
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
    if (URL.canParse(url) && new URL(url).protocol === 'https:') void shell.openExternal(url)
    return { action: 'deny' }
  })
  mainWindow.webContents.on('will-navigate', (event) => event.preventDefault())
  mainWindow.webContents.on('will-attach-webview', (event) => event.preventDefault())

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
    void mainWindow.loadURL(APP_URL)
  }
}

let quitting = false
app.on('before-quit', (event) => {
  if (quitting) return
  event.preventDefault()
  quitting = true
  void Promise.allSettled([ptys.killAll(), ...removals]).finally(() => app.quit())
})

app.on('window-all-closed', () => app.quit())

void app.whenReady().then(async () => {
  await resolveLoginPath()
  const home = orqHome()
  const { address } = await startBus(home, onBusRequest)
  // Notes and messages are the user's only. Windows already keeps the profile folder private.
  if (!isWindows) await chmod(home, 0o700)
  orchestra = { address, bin: await installShims(home), settings: await writeHookSettings(home, await claudeVersion()) }
  // The default menu has hidden shortcuts that zoom the whole window or reload it, which would
  // close every terminal. macOS keeps it: copy and paste depend on it there.
  if (!isMac) Menu.setApplicationMenu(null)
  serveApp(join(__dirname, '../renderer'))
  // Camera, microphone, location, notifications: the window uses none of them.
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, answer) => answer(false))
  session.defaultSession.setPermissionCheckHandler(() => false)
  registerIpc()
  void worktrees.sweep()
  createWindow()
})
