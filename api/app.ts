import Fastify from 'fastify'
import type { Database } from './db.ts'

// This public prototype exposes one fictional order, never arbitrary database records.
const DEMO_NUMBER = '853933'
const lookup = 'FROM portal.demo_orders WHERE number = $1'

export function createApp(db: Database, environment: 'local' | 'netlify' | 'netlify-dev' = 'local') {
  const app = Fastify({ logger: false })
  app.addHook('onClose', async () => db.close())
  app.addHook('onRequest', async (request, reply) => {
    reply.header('X-Content-Type-Options', 'nosniff')
    if (!request.url.startsWith('/api/')) return
    reply.header('Cache-Control', 'no-store')
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return reply.code(405).header('Allow', 'GET, HEAD').send({ error: 'method_not_allowed' })
    }
  })
  app.setNotFoundHandler((_request, reply) => reply.code(404).send({ error: 'not_found' }))
  app.setErrorHandler((error, _request, reply) => {
    const status = (error as { statusCode?: number }).statusCode
    if (status && status >= 400 && status < 500) {
      return reply.code(status).send({ error: 'invalid_request' })
    }
    // Driver errors may contain credentials or connection data.
    reply.code(503).send({ ok: false, error: 'database_unavailable' })
  })

  app.get('/api/health', async (_request, reply) => {
    const [row] = await db.query(
      `
      SELECT split_part(current_setting('server_version'), ' ', 1) AS version, now() AS time
      ${lookup}
    `,
      [DEMO_NUMBER],
    )
    if (!row) return reply.code(503).send({ ok: false, error: 'order_unavailable' })
    return { ok: true, database: 'postgresql', version: row.version, time: row.time, environment }
  })

  app.get(`/api/orders/${DEMO_NUMBER}`, async (_request, reply) => {
    const [row] = await db.query(`SELECT document ${lookup}`, [DEMO_NUMBER])
    if (!row) return reply.code(503).send({ ok: false, error: 'order_unavailable' })
    return row.document
  })

  return app
}
