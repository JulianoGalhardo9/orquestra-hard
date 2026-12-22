/** App shortcuts use ⌘ on macOS and Ctrl on Windows; plain keys belong to the terminal. */
export const isMac = window.orq.platform === 'darwin'

export function hasModifier(event: KeyboardEvent | React.KeyboardEvent): boolean {
  return isMac ? event.metaKey : event.ctrlKey
}

/** Label shown in the interface, e.g. "⌘J" or "Ctrl+J". */
export function shortcutLabel(key: string): string {
  return isMac ? `⌘${key}` : `Ctrl+${key}`
}
