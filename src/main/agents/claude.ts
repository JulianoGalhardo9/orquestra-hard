import { access, readdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { AGENT_ENV, findExecutable, runFile } from '../platform'
import type { LaunchCommand } from './types'

/** Where Claude Code keeps its transcripts. Only file names are looked at, never contents. */
function projectsDir(env: NodeJS.ProcessEnv): string {
  return join(env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'), 'projects')
}

/**
 * True when Claude Code already has a conversation with this id. `--resume` fails on an
 * id that never got a message, so a fresh session must start with `--session-id` instead.
 */
export async function hasClaudeSession(sessionId: string, env: NodeJS.ProcessEnv = process.env): Promise<boolean> {
  const root = projectsDir(env)
  const projects = await readdir(root).catch(() => [] as string[])
  for (const project of projects) {
    try {
      await access(join(root, project, `${sessionId}.jsonl`))
      return true
    } catch {
      // Not in this project.
    }
  }
  return false
}

/** What connects a session to the canvas: state hooks and the role instructions. */
export interface ClaudeExtras {
  settings: string
  prompt: string
}

export function claudeArgs(sessionId: string, name: string, resume: boolean, extras?: ClaudeExtras): string[] {
  const args = resume ? ['--resume', sessionId, '--name', name] : ['--session-id', sessionId, '--name', name]
  if (extras) args.push('--settings', extras.settings, '--append-system-prompt', extras.prompt)
  return args
}

/**
 * The Claude Code program. npm on Windows installs a `.cmd`, and `cmd.exe` would run parts of the
 * agent's name or instructions as commands, so the real executable next to it is used instead.
 */
export async function claudeExecutable(env?: NodeJS.ProcessEnv): Promise<string> {
  const file = await findExecutable('claude', env)
  if (!file) throw new Error('Claude Code não encontrado. Instale o `claude` e confira se ele está no PATH.')
  if (!/\.(cmd|bat)$/i.test(file)) return file
  const native = join(dirname(file), 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe')
  return access(native).then(
    () => native,
    () => {
      throw new Error('Esta instalação do Claude Code não pode ser aberta com segurança. Instale a versão nativa do `claude` para Windows.')
    },
  )
}

/** Reads "2.1.308" out of `claude --version`; null when there is no version in it. */
export function parseVersion(output: string): string | null {
  return /\b(\d+\.\d+\.\d+)\b/.exec(output)?.[1] ?? null
}

/** True when `version` is `min` or newer. */
export function isAtLeast(version: string, min: string): boolean {
  const a = version.split('.').map(Number)
  const b = min.split('.').map(Number)
  for (let i = 0; i < 3; i++) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0)
  }
  return true
}

/** The installed Claude Code version; null when it is missing or does not say. */
export async function claudeVersion(): Promise<string | null> {
  const file = await claudeExecutable().catch(() => null)
  return file ? parseVersion(await runFile(file, ['--version'], 10_000)) : null
}

/** Starts a new Claude Code session, or resumes it when it already has a conversation. */
export async function claudeLaunch(sessionId: string, name: string, extras?: ClaudeExtras): Promise<LaunchCommand> {
  const file = await claudeExecutable()
  const resume = await hasClaudeSession(sessionId)
  return { file, args: claudeArgs(sessionId, name, resume, extras), label: resume ? 'claude · retomado' : 'claude', env: AGENT_ENV }
}

/** Configuration the user chose, which every terminal should keep. */
const CLAUDE_CONFIG_VARS = new Set(['CLAUDE_CONFIG_DIR'])

/**
 * Variables a running Claude Code session puts in its children's environment: session ids,
 * messaging tokens and the child-session marker. When the app itself was started from a Claude
 * Code terminal they leak into ours, so a Claude inside believes it is a sub-session and stops
 * saving its transcript. Each terminal must start as an independent session.
 */
export function isInheritedClaudeSessionVar(key: string): boolean {
  if (CLAUDE_CONFIG_VARS.has(key)) return false
  return key === 'CLAUDECODE' || key.startsWith('CLAUDE_CODE_') || key === 'CLAUDE_PID' || key === 'CLAUDE_EFFORT'
}
