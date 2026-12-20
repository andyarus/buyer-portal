import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../api/app.ts'
import { connect } from '../api/db.ts'
import handler from '../netlify/functions/api.ts'
import order from '../src/order.json' with { type: 'json' }

const app = createApp(connect(process.env.DATABASE_URL))
const path = '/api/orders/' + order.number
after(() => app.close())

test('Проверка готовности читает PostgreSQL', async () => {
  const response = await app.inject('/api/health')
  assert.equal(response.statusCode, 200)
  assert.equal(response.json().database, 'postgresql')
  assert.match(response.json().version, /^\d+\.\d+/)
  assert.equal(response.headers['cache-control'], 'no-store')
})

test('Заявка из БД совпадает с учебными данными, включая пустые поля', async () => {
  const response = await app.inject(path)
  assert.equal(response.statusCode, 200)
  assert.deepEqual(response.json(), order)
})

test('Нельзя запросить список, другой номер или изменить данные', async () => {
  for (const url of ['/api/orders', '/api/orders/999999', '/api/orders/abc', '/api/probes']) {
    assert.equal((await app.inject(url)).statusCode, 404)
  }
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE'] as const) {
    const response = await app.inject({ method, url: path })
    assert.equal(response.statusCode, 405)
    assert.equal(response.headers.allow, 'GET, HEAD')
  }
})

test('Без загруженного образца приложение не сообщает о готовности', async (t) => {
  const empty = createApp({
    async query() {
      return []
    },
    async close() {},
  })
  t.after(() => empty.close())
  for (const url of [path, '/api/health']) {
    const response = await empty.inject(url)
    assert.equal(response.statusCode, 503)
    assert.equal(response.json().error, 'order_unavailable')
  }
})

test('Сбой БД не раскрывает текст ошибки и не маскируется данными из файла', async (t) => {
  const down = createApp({
    async query() {
      throw new Error('confidential')
    },
    async close() {},
  })
  t.after(() => down.close())
  const response = await down.inject(path)
  assert.equal(response.statusCode, 503)
  assert.deepEqual(response.json(), { ok: false, error: 'database_unavailable' })
  assert.equal((await down.inject('/api/orders/123456')).statusCode, 404)
})

test('Облачный обработчик выдаёт ту же заявку и принимает только GET и HEAD', async () => {
  const base = 'https://example.invalid'
  const get = await handler(new Request(base + path))
  assert.equal(get.status, 200)
  assert.deepEqual(await get.json(), order)
  const head = await handler(new Request(base + path, { method: 'HEAD' }))
  assert.equal(head.status, 200)
  assert.equal(await head.text(), '')
  assert.equal((await handler(new Request(base + '/api/orders/0'))).status, 404)
  assert.equal((await handler(new Request(base + '/api/probes', { method: 'POST' }))).status, 405)
})
