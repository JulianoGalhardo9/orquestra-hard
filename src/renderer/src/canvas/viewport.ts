/** At 100% every terminal takes the mouse; elsewhere only the selected one does. */
export const INTERACTIVE_ZOOM = 1
/** Below this the text is too small to work with. */
export const READABLE_ZOOM = 0.5

export function isInteractiveZoom(zoom: number): boolean {
  return Math.abs(zoom - INTERACTIVE_ZOOM) < 0.001
}

export function isReadableZoom(zoom: number): boolean {
  return zoom >= READABLE_ZOOM
}

/**
 * At 100% a fractional translate blurs every glyph. Snap the viewport to whole pixels.
 */
export function snapViewport(viewport: { x: number; y: number; zoom: number }) {
  if (!isInteractiveZoom(viewport.zoom)) return viewport
  return { x: Math.round(viewport.x), y: Math.round(viewport.y), zoom: INTERACTIVE_ZOOM }
}
