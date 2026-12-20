import {test, after} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {createApp} from '../api/app.ts'
import {connect} from '../api/db.ts'
import handler from '../netlify/functions/api.ts'

const db = connect(process.env.DATABASE_URL)
const app = createApp(db)
after(async () => app.close())
test('Health checks real PostgreSQL', async () => {
  const r = await app.inject({method:'GET',url:'/api/health'})
  assert.equal(r.statusCode,200)
  assert.equal(r.json().database,'postgresql')
  assert.match(r.json().version,/^\d+\.\d+/)
  assert.equal(r.headers['cache-control'],'no-store')
})
test('Accept only a UUIDv4 and no additional fields', async () => {
  for (const payload of [{}, {id:'n/a'}, {id:randomUUID(),name:'unexpected'}, {id:[randomUUID()]}]) {
    const r = await app.inject({method:'POST',url:'/api/probes',payload})
    assert.equal(r.statusCode,400)
  }
  assert.equal((await app.inject({method:'POST',url:'/api/probes',payload:{id:'x'.repeat(300)}})).statusCode,413)
})
test('Invalid identifiers and missing probes', async () => {
  assert.equal((await app.inject({method:'GET',url:'/api/probes/invalid'})).statusCode,400)
  assert.equal((await app.inject({method:'GET',url:'/api/probes/'+randomUUID()})).statusCode,404)
})
test('Concurrent retries create only one row, the first timestamp is preserved', async () => {
  const id = randomUUID()
  const responses = await Promise.all(Array.from({length:3}, () =>
    app.inject({method:'POST',url:'/api/probes',payload:{id}})))
  assert.deepEqual(responses.map(r=>r.statusCode).sort(), [200,200,201])
  const restored = await app.inject({method:'GET',url:'/api/probes/'+id})
  assert.equal(restored.statusCode,200)
  for (const r of responses) assert.deepEqual(r.json(),restored.json())
  assert.equal(restored.json().id,id)
  const [row] = await db.query('SELECT count(*)::int AS total FROM connectivity.probes WHERE id=$1',[id])
  assert.equal(row.total,1)
})
test('DB failures return a generic 503 without details', async () => {
  const failing = createApp({async query(){throw new Error('confidential')},async close(){}})
  const r = await failing.inject({method:'GET',url:'/api/health'})
  assert.equal(r.statusCode,503)
  assert.equal(r.body.includes('confidential'),false)
  await failing.close()
})
test('Netlify entry point writes and reads through the same DB as standalone Fastify', async () => {
  const id = randomUUID()
  const base = 'https://example.invalid/api/'
  const health = await handler(new Request(base+'health'))
  assert.equal(health.status,200)
  assert.equal((await health.json()).environment,process.env.NETLIFY_DEV === 'true' ? 'netlify-dev' : 'netlify')
  const post = await handler(new Request(base+'probes',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id})}))
  assert.equal(post.status,201)
  const row = await post.json()
  const get = await handler(new Request(base+'probes/'+id))
  assert.equal(get.status,200)
  assert.deepEqual(await get.json(),row)
  assert.deepEqual((await app.inject({method:'GET',url:'/api/probes/'+id})).json(),row)
  assert.equal((await handler(new Request(base+'probes',{method:'DELETE'}))).status,405)
})
