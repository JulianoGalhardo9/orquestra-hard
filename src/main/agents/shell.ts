import { basename } from 'node:path'
import { defaultShell, defaultShellArgs } from '../platform'
import type { LaunchCommand } from './types'

export function shellLaunch(): LaunchCommand {
  const file = defaultShell()
  return { file, args: defaultShellArgs(), label: basename(file).replace(/\.exe$/i, '') }
}
