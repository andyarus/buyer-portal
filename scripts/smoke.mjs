import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const base = new URL(process.argv[2] || 'http://127.0.0.1:4173')
if (base.protocol !== 'https:' && !['127.0.0.1', 'localhost'].includes(base.hostname)) {
  throw new Error('Use HTTPS for a remote deployment')
}
const fixture = JSON.parse(await readFile(new URL('../src/order.json', import.meta.url), 'utf8'))

async function get(path, type, status = 200) {
  const response = await fetch(new URL(path, base), { redirect: 'error', signal: AbortSignal.timeout(30000) })
  assert.equal(response.status, status, path + ' returned ' + response.status)
  assert.ok(response.headers.get('content-type')?.startsWith(type), path + ' must return ' + type)
  return response
}

assert.match(await (await get('/', 'text/html')).text(), /id="app"/)
const health = await (await get('/api/health', 'application/json')).json()
assert.equal(health.ok, true)
assert.equal(health.database, 'postgresql')

const order = await (await get('/api/orders/' + fixture.number, 'application/json')).json()
assert.deepEqual(order, fixture)
await get('/api/orders/999999', 'application/json', 404)

const invoice = await get(order.invoice.url, 'application/pdf')
assert.match(invoice.headers.get('content-disposition') ?? '', /^attachment/i)
const original = await readFile(new URL('../public' + fixture.invoice.url, import.meta.url))
assert.deepEqual(Buffer.from(await invoice.arrayBuffer()), original)
console.log(
  'PASS',
  health.environment,
  'PostgreSQL',
  health.version,
  'order',
  order.number,
  '404, PDF',
  original.length,
  'bytes',
)
