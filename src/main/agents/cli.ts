import { AGENT_ENV, findExecutable, runnable } from '../platform'
import type { LaunchCommand } from './types'

/** CLIs that run as they are: no state hooks yet, so they are never pasted into. */
export const PLAIN_CLIS = { codex: 'codex', gemini: 'gemini', opencode: 'opencode' } as const

export async function cliLaunch(adapter: keyof typeof PLAIN_CLIS): Promise<LaunchCommand> {
  const name = PLAIN_CLIS[adapter]
  const file = await findExecutable(name)
  if (!file) throw new Error(`\`${name}\` não encontrado. Instale e confira se ele está no PATH.`)
  return { ...runnable(file), label: name, env: AGENT_ENV }
}
