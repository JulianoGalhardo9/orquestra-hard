import { delimiter } from 'node:path'
import * as pty from 'node-pty'
import type { PtyCreated } from '@shared/ipc'
import { isInheritedClaudeSessionVar } from '../agents/claude'
import type { LaunchCommand } from '../agents/types'
import { forceKillTree, hangUpTree, windowsBuild } from '../platform'
import { OutputBatcher } from './batcher'

interface Session {
  proc: pty.IPty
  batcher: OutputBatcher
  exited: Promise<void>
  /** Set once closing starts. The native handle is gone from then on. */
  closing?: Promise<void>
}

export interface PtyEvents {
  data(id: string, data: string): void
  exit(id: string, exitCode: number): void
}

/** Grace period between asking a terminal to close and killing it. */
const KILL_GRACE_MS = 1500

function terminalEnv(): Record<string, string> {
  const env: Record<string, string> = {}
  for (const [key, value] of Object.entries(process.env)) {
    if (value === undefined || key.startsWith('ELECTRON_') || isInheritedClaudeSessionVar(key)) continue
    env[key] = value
  }
  env.TERM = 'xterm-256color'
  env.COLORTERM = 'truecolor'
  env.TERM_PROGRAM = 'OrquestraHard'
  // Finder launches have no locale, which breaks unicode in most CLIs.
  env.LANG ??= 'en_US.UTF-8'
  return env
}

export interface OrqEnv {
  bin: string
  vars: Record<string, string>
}

/** Puts `orq` on the PATH. Windows spells the variable `Path`, so the existing key is kept. */
function withOrq(env: Record<string, string>, { bin, vars }: OrqEnv): Record<string, string> {
  const key = Object.keys(env).find((k) => k.toUpperCase() === 'PATH') ?? 'PATH'
  return { ...env, ...vars, [key]: env[key] ? `${bin}${delimiter}${env[key]}` : bin }
}

/** Owns every PTY process. The renderer only ever refers to them by id. */
export class PtyManager {
  private sessions = new Map<string, Session>()

  constructor(private readonly events: PtyEvents) {}

  create(id: string, size: { cols: number; rows: number }, cwd: string, command: LaunchCommand, orq?: OrqEnv): PtyCreated {
    if (this.sessions.has(id)) throw new Error(`Terminal ${id} já existe.`)
    const proc = pty.spawn(command.file, command.args, {
      name: 'xterm-256color',
      cols: size.cols,
      rows: size.rows,
      cwd,
      env: { ...(orq ? withOrq(terminalEnv(), orq) : terminalEnv()), ...command.env },
    })
    const batcher = new OutputBatcher((data) => this.events.data(id, data))
    proc.onData((data) => batcher.push(data))
    const exited = new Promise<void>((resolve) => {
      proc.onExit(({ exitCode }) => {
        batcher.drain()
        this.sessions.delete(id)
        this.events.exit(id, exitCode)
        resolve()
      })
    })
    this.sessions.set(id, { proc, batcher, exited })
    return { pid: proc.pid, label: command.label, windowsBuild: windowsBuild() }
  }

  /**
   * The process, unless it is closing. On Windows, closing a ConPTY twice or touching it
   * afterwards corrupts memory and takes the whole app down.
   */
  private live(id: string): pty.IPty | undefined {
    const session = this.sessions.get(id)
    return session && !session.closing ? session.proc : undefined
  }

  write(id: string, data: string): void {
    this.live(id)?.write(data)
  }

  resize(id: string, cols: number, rows: number): void {
    this.live(id)?.resize(cols, rows)
  }

  /** Asks the whole process tree to close, then force-kills whatever is left after the grace period. */
  kill(id: string, { force = false } = {}): Promise<void> {
    const session = this.sessions.get(id)
    if (!session) return Promise.resolve()
    return (session.closing ??= this.close(session, force))
  }

  private async close({ proc, exited }: Session, force: boolean): Promise<void> {
    // First, while the parent is alive: afterwards its children can no longer be found.
    if (force) {
      await forceKillTree(proc.pid)
      const gone = await Promise.race([exited.then(() => true), new Promise<false>((r) => setTimeout(() => r(false), 1000))])
      if (gone) return
    }
    hangUpTree(proc.pid, () => proc.kill())
    const timeout = new Promise<'timeout'>((resolve) => setTimeout(() => resolve('timeout'), KILL_GRACE_MS))
    if ((await Promise.race([exited, timeout])) === 'timeout') await forceKillTree(proc.pid)
  }

  async killAll(): Promise<void> {
    await Promise.all([...this.sessions.keys()].map((id) => this.kill(id)))
  }
}
