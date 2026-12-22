import { execFile } from 'node:child_process'
import { userInfo } from 'node:os'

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

/** Shell flags that run one command after loading the login profile. */
export function loginShellCommand(command: string): { file: string; args: string[] } {
  return { file: defaultShell(), args: ['-ilc', command] }
}

export function runFile(file: string, args: string[], timeout: number): Promise<string> {
  return new Promise((resolve) => {
    execFile(file, args, { timeout, env: process.env }, (_error, stdout) => resolve(String(stdout ?? '')))
  })
}
