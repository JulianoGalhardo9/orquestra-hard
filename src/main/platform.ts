import { execFile } from 'node:child_process'
import { access, constants } from 'node:fs/promises'
import { release, userInfo } from 'node:os'
import { delimiter, join } from 'node:path'

/** Everything that differs between macOS and Windows lives here. */
export const isWindows = process.platform === 'win32'
export const isMac = process.platform === 'darwin'

/** The user's shell: login shell on macOS, PowerShell on Windows. */
export function defaultShell(): string {
  if (isWindows) return 'powershell.exe'
  return process.env.SHELL || userInfo().shell || '/bin/zsh'
}

/** A login shell on macOS loads the user's profile; PowerShell needs no flag. */
export function defaultShellArgs(): string[] {
  return isWindows ? ['-NoLogo'] : ['-l']
}

/** Asks a process tree to close: SIGHUP to the group on macOS, a plain close on Windows. */
export function hangUpTree(pid: number, close: () => void): void {
  if (isWindows) {
    close()
    return
  }
  signalGroup(pid, 'SIGHUP')
}

/** Kills whatever is left of the tree. */
export function forceKillTree(pid: number): Promise<void> {
  if (isWindows) {
    return new Promise((resolve) => {
      execFile('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true }, () => resolve())
    })
  }
  signalGroup(pid, 'SIGKILL')
  return Promise.resolve()
}

/** The PTY leads its own process group, so a negative pid reaches every child. */
function signalGroup(pid: number, signal: NodeJS.Signals): void {
  try {
    process.kill(-pid, signal)
  } catch {
    // Group already gone.
  }
}

/** Shell flags that run one command after loading the login profile (macOS). */
export function loginShellCommand(command: string): { file: string; args: string[] } {
  return { file: defaultShell(), args: ['-ilc', command] }
}

export function runFile(file: string, args: string[], timeout: number): Promise<string> {
  return new Promise((resolve) => {
    execFile(file, args, { timeout, env: process.env }, (_error, stdout) => resolve(String(stdout ?? '')))
  })
}

/**
 * Finds a program on the PATH, like `which`. On Windows it also tries each PATHEXT
 * extension (`claude.exe`, `claude.cmd`). Returns null when it is not installed.
 */
export async function findExecutable(name: string, env: NodeJS.ProcessEnv = process.env): Promise<string | null> {
  const dirs = (env.PATH ?? env.Path ?? '').split(delimiter).filter(Boolean)
  const exts = isWindows ? (env.PATHEXT ?? '.EXE;.CMD;.BAT').split(';').filter(Boolean) : ['']
  for (const dir of dirs) {
    for (const ext of exts) {
      const candidate = join(dir, name + ext.toLowerCase())
      try {
        await access(candidate, isWindows ? constants.F_OK : constants.X_OK)
        return candidate
      } catch {
        // Not here.
      }
    }
  }
  return null
}

/** Where the bus listens: a named pipe on Windows, a Unix socket elsewhere. */
export function busAddress(home: string, unique: string): string {
  if (isWindows) return `\\\\.\\pipe\\orquestra-${unique}`
  const path = join(home, 'run', `${unique}.sock`)
  // Unix socket paths are limited to about 100 bytes.
  return path.length < 100 ? path : `/tmp/orq-${unique}.sock`
}

/**
 * The `orq` launchers put on each terminal's PATH. Both run the CLI with the app's own
 * Node, so agents need nothing installed. `sh` also serves Git Bash on Windows.
 */
export function orqShims(): { name: string; content: string }[] {
  const sh = { name: 'orq', content: '#!/bin/sh\nELECTRON_RUN_AS_NODE=1 exec "$ORQ_NODE" "$ORQ_CLI" "$@"\n' }
  const cmd = {
    name: 'orq.cmd',
    content: '@echo off\r\nsetlocal\r\nset ELECTRON_RUN_AS_NODE=1\r\n"%ORQ_NODE%" "%ORQ_CLI%" %*\r\n',
  }
  return isWindows ? [sh, cmd] : [sh]
}

/** npm installs CLIs as `.cmd` files on Windows, which only `cmd.exe` can start. */
export function runnable(file: string): { file: string; args: string[] } {
  if (isWindows && /\.(cmd|bat)$/i.test(file)) return { file: 'cmd.exe', args: ['/d', '/c', file] }
  return { file, args: [] }
}

/** The Windows build, which xterm needs to agree with ConPTY about wrapped lines. */
export function windowsBuild(): number | undefined {
  return isWindows ? Number(release().split('.')[2]) : undefined
}
