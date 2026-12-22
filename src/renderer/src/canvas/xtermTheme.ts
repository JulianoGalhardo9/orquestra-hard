import type { ITheme } from '@xterm/xterm'

/** Reads a token like `--surface: 28 31 36` as `#1c1f24`. */
function token(name: string): string {
  const channels = getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim().split(/\s+/)
  return `#${channels.map((c) => Number(c).toString(16).padStart(2, '0')).join('')}`
}

export function xtermTheme(): ITheme {
  const fg = token('fg')
  return {
    background: token('surface'),
    foreground: fg,
    cursor: fg,
    cursorAccent: token('surface'),
    selectionBackground: `${fg}40`,
  }
}
