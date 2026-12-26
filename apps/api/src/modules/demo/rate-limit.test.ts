import { describe, expect, it } from 'vitest'
import { createRateLimiter } from './rate-limit.js'

function clock(start = 1_000_000) {
  let t = start
  return {
    now: () => t,
    advance: (ms: number) => {
      t += ms
    },
  }
}

describe('createRateLimiter', () => {
  it('allows up to the limit per window, then blocks with a retry time', () => {
    const time = clock()
    const limiter = createRateLimiter({ limit: 10, windowMs: 60_000, now: time.now })

    for (let i = 0; i < 10; i++) {
      expect(limiter.hit('1.2.3.4')).toEqual({ allowed: true, retryAfterSeconds: 0 })
      time.advance(1_000)
    }

    // First hit was 10 s ago, so it leaves the window in 50 s.
    expect(limiter.hit('1.2.3.4')).toEqual({ allowed: false, retryAfterSeconds: 50 })
  })

  it('counts each key separately', () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 60_000, now: clock().now })

    expect(limiter.hit('a').allowed).toBe(true)
    expect(limiter.hit('a').allowed).toBe(false)
    expect(limiter.hit('b').allowed).toBe(true)
  })

  it('slides: each hit frees its slot one window later', () => {
    const time = clock()
    const limiter = createRateLimiter({ limit: 2, windowMs: 60_000, now: time.now })

    limiter.hit('ip')
    time.advance(30_000)
    limiter.hit('ip')
    expect(limiter.hit('ip').allowed).toBe(false)

    time.advance(30_000) // the first hit is now exactly one window old
    expect(limiter.hit('ip').allowed).toBe(true)
    expect(limiter.hit('ip').allowed).toBe(false)
  })

  it('does not count blocked hits against the client', () => {
    const time = clock()
    const limiter = createRateLimiter({ limit: 1, windowMs: 60_000, now: time.now })

    limiter.hit('ip')
    for (let i = 0; i < 5; i++) {
      time.advance(10_000)
      expect(limiter.hit('ip').allowed).toBe(false)
    }

    time.advance(10_000)
    expect(limiter.hit('ip').allowed).toBe(true)
  })

  it('never reports a retry time under one second', () => {
    const time = clock()
    const limiter = createRateLimiter({ limit: 1, windowMs: 60_000, now: time.now })

    limiter.hit('ip')
    time.advance(59_999)
    expect(limiter.hit('ip')).toEqual({ allowed: false, retryAfterSeconds: 1 })
  })

  it('stays within maxKeys, dropping expired keys first', () => {
    const time = clock()
    const limiter = createRateLimiter({ limit: 1, windowMs: 60_000, now: time.now, maxKeys: 2 })

    limiter.hit('old')
    time.advance(60_000)
    limiter.hit('a')
    // Full: "old" has expired, so it goes and "a" keeps its count.
    limiter.hit('b')
    expect(limiter.hit('a').allowed).toBe(false)

    // Full with live keys only: the oldest ("a") is dropped for "c".
    limiter.hit('c')
    expect(limiter.hit('b').allowed).toBe(false)
    expect(limiter.hit('a').allowed).toBe(true)
  })
})
