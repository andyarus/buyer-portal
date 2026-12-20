import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
const base = new URL(process.argv[2] || 'http://127.0.0.1:4173')
if (base.protocol !== 'https:' && !['127.0.0.1','localhost'].includes(base.hostname)) throw new Error('Use HTTPS')
async function call(path, expected, options={}) {
  const res = await fetch(new URL(path,base),{redirect:'error',signal:AbortSignal.timeout(40000),...options})
  assert.equal(res.status,expected,path+' returned '+res.status)
  if (path==='/') {
    assert.match(await res.text(),/id="app"/)
    return
  }
  if (expected === 404) return
  assert.match(res.headers.get('content-type')||'',/application\/json/)
  return res.json()
}
await call('/',200)
const h = await call('/api/health',200)
assert.equal(h.ok,true)
assert.equal(h.database,'postgresql')
const id = randomUUID()
const write = {method:'POST', headers:{'content-type':'application/json'},body:JSON.stringify({id})}
await call('/api/probes/'+id,404)
const p = await call('/api/probes',201,write)
assert.equal(p.id,id)
assert.ok(Number.isFinite(Date.parse(p.createdAt)))
assert.deepEqual(await call('/api/probes/'+id,200),p)
assert.deepEqual(await call('/api/probes',200,write),p)
await call('/api/probes',400,{...write,body:'{"id":"bad"}'})
console.log('PASS',h.environment,'PostgreSQL',h.version,'GET 404 → POST 201 → GET 200 → retry 200 → invalid 400')
