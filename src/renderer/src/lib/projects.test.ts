import { describe, expect, it } from 'vitest'
import { matches, since } from './projects'

const now = Date.parse('2026-12-22T12:00:00Z')

describe('since', () => {
  it.each([
    ['2026-12-22T11:59:40Z', 'agora'],
    ['2026-12-22T11:45:00Z', 'há 15 minutos'],
    ['2026-12-22T09:10:00Z', 'há 2 horas'],
    ['2026-12-21T10:00:00Z', 'ontem'],
  ])('%s is "%s"', (iso, text) => expect(since(iso, now)).toBe(text))

  it('is a date after a week', () => expect(since('2026-11-03T12:00:00Z', now)).toContain('2026'))
})

describe('matches', () => {
  const project = { name: 'Gestão', path: 'C:\\code\\erp' }
  it.each([
    ['gestao', true],
    ['ERP', true],
    ['  ', true],
    ['site', false],
  ])('"%s" → %s', (search, found) => expect(matches(project, search)).toBe(found))
})
