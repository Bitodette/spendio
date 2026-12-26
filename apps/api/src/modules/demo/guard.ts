import { APIError, createAuthMiddleware, getSessionFromCtx } from 'better-auth/api'
import { isDemoEmail, readDemoEmail } from './config.js'

export const DEMO_LOCKED_MESSAGE =
  "The demo account can't be changed. Create your own account to do that."

/**
 * Endpoints that act on the signed-in user. Besides password, email and
 * deletion, linking or unlinking a sign-in method would let a visitor take over
 * the shared account or remove its password.
 */
const SESSION_USER_PATHS = new Set([
  '/change-password',
  '/change-email',
  '/delete-user',
  '/delete-user/callback',
  '/link-social',
  '/unlink-account',
])

/** Endpoints that name their target user by `body.email`. */
const EMAIL_BODY_PATHS = new Set(['/request-password-reset'])

/**
 * Better Auth `hooks.before`: keeps visitors of the shared demo account from
 * changing how it signs in or deleting it. Every other request passes through.
 */
export const demoAccountGuard = createAuthMiddleware(async ctx => {
  const isSessionPath = SESSION_USER_PATHS.has(ctx.path)
  if (!isSessionPath && !EMAIL_BODY_PATHS.has(ctx.path)) return

  const demoEmail = readDemoEmail()
  if (!demoEmail) return

  const target = isSessionPath
    ? (await getSessionFromCtx(ctx))?.user.email
    : (ctx.body as { email?: unknown } | undefined)?.email

  if (isDemoEmail(target, demoEmail)) {
    throw new APIError('FORBIDDEN', {
      code: 'DEMO_ACCOUNT_LOCKED',
      message: DEMO_LOCKED_MESSAGE,
    })
  }
})
