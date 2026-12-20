import { checkRateLimit } from './rate-limit'

describe('checkRateLimit', () => {
  it('allows requests up to the limit and blocks subsequent attempts within the window', async () => {
    const key = `test-rl-${Date.now()}-${Math.random()}`

    const first = await checkRateLimit({ key, limit: 2, windowSec: 60 })
    expect(first.allowed).toBe(true)
    expect(first.remaining).toBe(1)

    const second = await checkRateLimit({ key, limit: 2, windowSec: 60 })
    expect(second.allowed).toBe(true)
    expect(second.remaining).toBe(0)

    const third = await checkRateLimit({ key, limit: 2, windowSec: 60 })
    expect(third.allowed).toBe(false)
    expect(third.remaining).toBe(0)
    expect(third.retryAfterSec).toBeGreaterThan(0)
  })
})
