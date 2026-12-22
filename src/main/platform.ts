import { execFile } from 'node:child_process'
import { access, constants } from 'node:fs/promises'
import { userInfo } from 'node:os'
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
export function forceKillTree(pid: number): void {
  if (isWindows) {
    execFile('taskkill', ['/PID', String(pid), '/T', '/F'], () => {})
    return
  }
  signalGroup(pid, 'SIGKILL')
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
