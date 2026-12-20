import Fastify from 'fastify'
import type { Database } from './db.ts'

const uuid = {type:'string', pattern:'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'}
const fields = {type:'object', properties: {id: uuid}, required: ['id'], additionalProperties:false}
const find = 'SELECT id, created_at AS "createdAt" FROM connectivity.probes WHERE id=$1 AND created_at > now() - interval \'24 hours\''

export function createApp(db: Database, environment: 'local' | 'netlify' | 'netlify-dev' = 'local') {
  const app = Fastify({logger:false, bodyLimit:256, ajv: {customOptions: {removeAdditional:false, coerceTypes:false}}})
  app.addHook('onRequest', async (_request, reply) => {
    reply.header('Cache-Control','no-store').header('X-Content-Type-Options','nosniff')
  })
  app.addHook('onClose', async () => db.close())
  app.setErrorHandler((error, _req, reply) => {
    const status = (error as {statusCode?:number}).statusCode
    if (status && [400,413,415].includes(status)) {
      return reply.code(status).send({error:'invalid_request'})
    }
    const cause = (error as {code?:string}).code
    console.warn('Database operation failed', cause && /^[A-Z0-9_]{3,16}$/.test(cause) ? cause : 'unavailable')
    return reply.code(503).send({ok:false, error:'database_unavailable'})
  })
  app.get('/api/health', async () => {
    const [row] = await db.query(`SELECT split_part(current_setting('server_version'), ' ', 1) AS version,
      now() AS time, 'connectivity.store_probe(uuid)'::regprocedure AS writer,
      EXISTS(SELECT 1 FROM connectivity.probes LIMIT 1) AS initialized`)
    return {ok:true, database:'postgresql', version:row.version, time:row.time, environment}
  })
  app.get<{Params:{id:string}}>('/api/probes/:id', {schema:{params:fields}}, async (req, reply) => {
    const [row] = await db.query(find,[req.params.id])
    if (!row) return reply.code(404).send({error:'not_found'})
    return row
  })
  app.post<{Body:{id:string}}>('/api/probes', {schema:{body:fields}}, async (req, reply) => {
    const [row] = await db.query('SELECT * FROM connectivity.store_probe($1::uuid)', [req.body.id])
    if (!row) return reply.code(429).send({error:'demo_limit'})
    return reply.code(row.inserted ? 201 : 200).send({id:row.id, createdAt:row.createdAt})
  })
  return app
}
