/** Strips Electron's "Error invoking remote method 'x': Error: " prefix, keeping our own message. */
export function errorMessage(error: unknown, fallback: string): string {
  const raw = error instanceof Error ? error.message : String(error ?? '')
  const message = raw.replace(/^Error invoking remote method '[^']+':\s*(\w*Error:\s*)?/, '').trim()
  return message || fallback
}
