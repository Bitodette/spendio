/**
 * Applies pending Drizzle migrations from apps/api/drizzle.
 *
 * Used by deployments (`node dist/db/migrate.js` inside the API image), where
 * drizzle-kit is not installed. It records applied migrations in the same
 * table as `drizzle-kit migrate` (drizzle.__drizzle_migrations), so the two
 * can be used interchangeably against the same database.
 */
import 'dotenv/config'
import { fileURLToPath } from 'node:url'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { Pool } from 'pg'

const connectionString = process.env.DATABASE_URL
if (!connectionString) {
  console.error('DATABASE_URL is not set')
  process.exit(1)
}

// src/db/migrate.ts and dist/db/migrate.js both sit two levels below apps/api.
const migrationsFolder = fileURLToPath(new URL('../../drizzle', import.meta.url))

const pool = new Pool({ connectionString, max: 1 })

try {
  await migrate(drizzle(pool), { migrationsFolder })
  console.log('Migrations applied')
} catch (error) {
  // Drizzle wraps driver errors ("Failed query: ..."); the cause says why.
  const cause = error instanceof Error && error.cause instanceof Error ? error.cause.message : null
  console.error('Migration failed:', error instanceof Error ? error.message : error)
  if (cause) console.error('Cause:', cause)
  process.exitCode = 1
} finally {
  await pool.end()
}
