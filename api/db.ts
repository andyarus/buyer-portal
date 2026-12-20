import pg from 'pg'
import { NEON_QUERY_TIMEOUT_MS } from '../src/timeouts.ts'
import { neon } from '@neondatabase/serverless'

export interface Database {
  query(sql: string, params?: string[]): Promise<Record<string, unknown>[]>
  close(): Promise<void>
}

// The Neon HTTP driver does not keep idle TCP connections inside a function.
export function connect(uri: string | undefined): Database {
  if (!uri) throw new Error('Missing database configuration')
  const url = new URL(uri)
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw new Error('Invalid protocol')
  if (url.hostname.endsWith('.neon.tech')) {
    const client = neon(uri)
    return {
      async query(sql, params = []) {
        return await client.query(sql, params, {
          fetchOptions: { signal: AbortSignal.timeout(NEON_QUERY_TIMEOUT_MS) },
        })
      },
      async close() {},
    }
  }
  if (!['localhost', '127.0.0.1', '[::1]', 'db'].includes(url.hostname)) {
    throw new Error('Expected a local PostgreSQL or Neon project')
  }
  const pool = new pg.Pool({
    connectionString: uri,
    max: 3,
    connectionTimeoutMillis: 3000,
    idleTimeoutMillis: 5000,
    query_timeout: 8000,
  })
  pool.on('error', () => console.warn('Idle database connection closed'))
  return {
    async query(sql, params = []) {
      return (await pool.query(sql, params)).rows
    },
    async close() {
      await pool.end()
    },
  }
}
