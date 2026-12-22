/** xterm only lines up with the mouse and renders crisp at exactly 100%. */
export const INTERACTIVE_ZOOM = 1
/** Below this the terminal is unreadable, so the node shows a summary instead. */
export const SUMMARY_ZOOM = 0.5

export type TerminalMode = 'interactive' | 'preview' | 'summary'

export function isInteractiveZoom(zoom: number): boolean {
  return Math.abs(zoom - INTERACTIVE_ZOOM) < 0.001
}

export function terminalMode(zoom: number): TerminalMode {
  if (isInteractiveZoom(zoom)) return 'interactive'
  return zoom < SUMMARY_ZOOM ? 'summary' : 'preview'
}

/**
 * At 100% a fractional translate blurs every glyph. Snap the viewport to whole pixels.
 */
export function snapViewport(viewport: { x: number; y: number; zoom: number }) {
  if (!isInteractiveZoom(viewport.zoom)) return viewport
  return { x: Math.round(viewport.x), y: Math.round(viewport.y), zoom: INTERACTIVE_ZOOM }
}
