/**
 * Characters that change how text reads without showing: direction overrides, zero-width marks
 * and Unicode tags. What the user approves must be what the agent gets. The joiners that emoji
 * and some scripts need (U+200C, U+200D) stay.
 */
const HIDDEN = '\\u00ad\\u061c\\u180e\\u200b\\u200e\\u200f\\u2028-\\u202e\\u2060-\\u206f\\ufeff\\u{e0000}-\\u{e0fff}'
const HIDDEN_CHARS = new RegExp(`[${HIDDEN}]`, 'gu')
/** Control characters too, except tab and the line ends. */
const UNSEEN = new RegExp(`(?![\\t\\n]|\\r\\n)[\\p{Cc}${HIDDEN}]`, 'gu')

export const stripHidden = (text: string): string => text.replace(HIDDEN_CHARS, '')

/** Shows hidden characters as their code, for text the user reviews: `‹U+202E›`. */
export function revealHidden(text: string): string {
  return text.replace(UNSEEN, (char) => `‹U+${char.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}›`)
}

/**
 * A node name goes into terminals, prompts and command arguments: one visible line that can
 * never be read as an option.
 */
export function cleanName(name: string): string {
  return stripHidden(name).replace(/\p{Cc}+/gu, ' ').trim().replace(/^[-\s]+/, '') || 'Sem nome'
}
