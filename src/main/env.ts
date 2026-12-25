import { isMac, loginShellCommand, runFile } from './platform'

const MARKER = '__ORQ_PATH__'

/** Pulls the PATH out of the shell output, ignoring anything rc files print around it. */
export function extractPath(output: string): string | null {
  const start = output.indexOf(MARKER)
  const end = output.lastIndexOf(MARKER)
  if (start === -1 || end <= start) return null
  const path = output.slice(start + MARKER.length, end).trim()
  return path || null
}

/**
 * An app opened from Finder gets a bare PATH, so `claude` and friends are missing.
 * Ask the login shell for the real one and adopt it. Windows already hands apps the full PATH, and
 * on Linux (the Docker image) the entrypoint sets it: Debian's login profile would rebuild it.
 */
export async function resolveLoginPath(): Promise<void> {
  if (!isMac) return
  const { file, args } = loginShellCommand(`printf '%s%s%s' '${MARKER}' "$PATH" '${MARKER}'`)
  const path = extractPath(await runFile(file, args, 5000))
  if (path) process.env.PATH = path
}
