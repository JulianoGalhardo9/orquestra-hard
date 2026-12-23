import { readFile } from 'node:fs/promises'
import { extname, join, relative, isAbsolute, sep } from 'node:path'
import { protocol } from 'electron'

/**
 * The window is served from its own origin instead of `file://`. There, `'self'` in the content
 * policy covers every file of the computer and, on Windows, network shares.
 */
const SCHEME = 'orquestra'
export const APP_URL = `${SCHEME}://app/index.html`

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
}

/** The file a URL of the app stands for, or null when it is not one of ours. */
export function appFile(root: string, url: string): string | null {
  const { host, pathname } = new URL(url)
  if (host !== 'app') return null
  let path: string
  try {
    path = decodeURIComponent(pathname)
  } catch {
    return null
  }
  if (path.includes('\0') || !TYPES[extname(path)]) return null
  const file = join(root, path)
  const inside = relative(root, file)
  return inside === '..' || inside.startsWith(`..${sep}`) || isAbsolute(inside) ? null : file
}

/** Must run before the app is ready. */
export function registerAppScheme(): void {
  protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } }])
}

export function serveApp(root: string): void {
  protocol.handle(SCHEME, async (request) => {
    const file = request.method === 'GET' ? appFile(root, request.url) : null
    const body = file && (await readFile(file).catch(() => null))
    if (!file || !body) return new Response(null, { status: 404 })
    return new Response(new Uint8Array(body), {
      headers: { 'Content-Type': TYPES[extname(file)]!, 'X-Content-Type-Options': 'nosniff' },
    })
  })
}
