import { fileURLToPath } from 'node:url'
import serveStatic from '@fastify/static'
import { createApp } from '../api/app.ts'
import { connect } from '../api/db.ts'

const app = createApp(connect(process.env.DATABASE_URL))
await app.register(serveStatic, {
  root: fileURLToPath(new URL('../dist/', import.meta.url)),
  setHeaders(reply, path) {
    if (path.endsWith('invoice-demo.pdf')) {
      reply.header('Content-Disposition', 'attachment; filename="invoice-demo.pdf"')
    }
  },
})
const address = await app.listen({
  host: process.env.HOST || '127.0.0.1',
  port: Number(process.env.PORT || 4173),
})
console.log('Listening on', address)
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () => {
    void app.close()
  })
