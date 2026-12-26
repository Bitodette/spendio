/**
 * The public demo signs visitors into one shared sample account. It is off
 * unless `DEMO_ENABLED=true` and both credentials are set; the password stays
 * on the server and is never logged.
 */

type Env = Record<string, string | undefined>

export type DemoConfig =
  | { enabled: false; reason: 'disabled' | 'missing-credentials' }
  | { enabled: true; email: string; password: string }

export function readDemoConfig(env: Env = process.env): DemoConfig {
  if (env.DEMO_ENABLED !== 'true') return { enabled: false, reason: 'disabled' }

  const email = normalizeEmail(env.DEMO_EMAIL)
  // Passwords are taken exactly as written; only an empty one counts as unset.
  const password = env.DEMO_PASSWORD
  if (!email || !password) return { enabled: false, reason: 'missing-credentials' }

  return { enabled: true, email, password }
}

/**
 * The shared account to protect. This holds whenever `DEMO_EMAIL` is set, even
 * while the demo sign-in is switched off, so turning the demo off for a while
 * never leaves the account open to changes.
 */
export function readDemoEmail(env: Env = process.env): string | null {
  return normalizeEmail(env.DEMO_EMAIL)
}

export function isDemoEmail(email: unknown, demoEmail: string | null): boolean {
  if (!demoEmail || typeof email !== 'string') return false
  return normalizeEmail(email) === demoEmail
}

/** Same list, and the same default, as CORS and Better Auth's trusted origins. */
export function readWebOrigins(env: Env = process.env): string[] {
  return (env.WEB_ORIGIN ?? 'http://localhost:3000')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean)
}

/**
 * Browsers send `Origin` on every cross-origin POST, including form posts, so
 * a foreign or `null` origin is a page elsewhere trying to sign its visitor
 * into the demo (login CSRF). Requests without the header are not from a
 * browser page and carry no such risk.
 */
export function isAllowedOrigin(origin: string | undefined, allowed: string[]): boolean {
  if (origin === undefined) return true
  return allowed.includes(origin.replace(/\/$/, ''))
}

function normalizeEmail(value: string | undefined): string | null {
  const email = value?.trim().toLowerCase()
  return email ? email : null
}
