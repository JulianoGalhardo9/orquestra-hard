import { describe, expect, it } from 'vitest'
import { AWAY_MS, AwayLog } from './away'

describe('AwayLog', () => {
  it('counts only what happened while away', () => {
    const log = new AwayLog()
    log.received('dev')
    log.leave(0)
    log.status('dev', 'idle', 'working')
    log.status('dev', 'working', 'idle')
    log.received('dev')
    log.status('lead', 'working', 'needs-you')
    expect(log.comeBack(AWAY_MS * 5)).toEqual({
      minutes: 5,
      entries: [
        { nodeId: 'dev', finished: 1, received: 1, closed: false },
        { nodeId: 'lead', finished: 0, received: 0, closed: false },
      ],
    })
    expect(log.comeBack(AWAY_MS * 9)).toBeNull()
  })

  it('stays quiet after a short absence or when nothing happened', () => {
    const log = new AwayLog()
    log.leave(0)
    log.received('dev')
    expect(log.comeBack(AWAY_MS - 1)).toBeNull()
    log.leave(0)
    expect(log.comeBack(AWAY_MS * 2)).toBeNull()
  })
})
