import { Router } from 'express'
import { fromNodeHeaders } from 'better-auth/node'
import { auth } from '../../auth/auth.js'
import { HttpError } from '../../lib/http-error.js'
import { isAllowedOrigin, readDemoConfig, readWebOrigins } from './config.js'
import { createRateLimiter } from './rate-limit.js'

export const demoRouter = Router()

const limiter = createRateLimiter({ limit: 10, windowMs: 60_000 })
let warnedMissingCredentials = false

/**
 * One-click demo: signs the browser into the shared sample account with a
 * normal Better Auth session. The credentials never leave the server.
 */
demoRouter.post('/session', async (req, res) => {
  const config = readDemoConfig()
  if (!config.enabled) {
    if (config.reason === 'missing-credentials' && !warnedMissingCredentials) {
      warnedMissingCredentials = true
      console.warn('DEMO_ENABLED is true but DEMO_EMAIL or DEMO_PASSWORD is not set; the demo is off.')
    }
    // Same response as an unknown route.
    throw new HttpError(404, 'NOT_FOUND', 'Not found')
  }

  if (!isAllowedOrigin(req.get('origin'), readWebOrigins())) {
    throw new HttpError(403, 'INVALID_ORIGIN', 'This origin cannot open the demo')
  }

  const limit = limiter.hit(req.ip ?? 'unknown')
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSeconds))
    throw new HttpError(429, 'RATE_LIMITED', 'Too many attempts. Try again in a minute.')
  }

  // A direct server call: Better Auth builds the session and its cookies
  // exactly as for POST /api/auth/sign-in/email. The request headers give the
  // session the visitor's IP and user agent.
  const response = await auth.api.signInEmail({
    body: { email: config.email, password: config.password },
    headers: fromNodeHeaders(req.headers),
    asResponse: true,
  })

  if (!response.ok) {
    // Status only: the body would just repeat Better Auth's sign-in error.
    console.error(`Demo sign-in failed with status ${response.status}`)
    throw new HttpError(503, 'DEMO_UNAVAILABLE', "The demo isn't available right now")
  }

  for (const cookie of response.headers.getSetCookie()) {
    res.append('Set-Cookie', cookie)
  }
  res.setHeader('Cache-Control', 'no-store')
  res.json({ ok: true })
})
