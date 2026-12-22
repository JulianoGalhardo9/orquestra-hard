import { join } from 'node:path'
import { app, BrowserWindow, ipcMain, shell, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron'
import { IPC, ptyCreateSchema, ptyKillSchema, ptyResizeSchema, ptyWriteSchema } from '@shared/ipc'
import { resolveLoginPath } from './env'
import { isMac } from './platform'
import { PtyManager } from './pty/manager'

let mainWindow: BrowserWindow | null = null

const ptys = new PtyManager({
  data: (id, data) => mainWindow?.webContents.send(IPC.ptyData, { id, data }),
  exit: (id, exitCode) => mainWindow?.webContents.send(IPC.ptyExit, { id, exitCode }),
})

/** Only our own window may drive the main process. */
function fromMainWindow(event: IpcMainEvent | IpcMainInvokeEvent): boolean {
  return mainWindow !== null && event.sender === mainWindow.webContents
}

function registerIpc(): void {
  ipcMain.handle(IPC.ptyCreate, (event, raw) => {
    if (!fromMainWindow(event)) throw new Error('Origem não autorizada.')
    return ptys.create(ptyCreateSchema.parse(raw))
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
