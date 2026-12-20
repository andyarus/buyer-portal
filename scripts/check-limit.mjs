// An isolated schema on local PostgreSQL. Never fill a shared demo table.
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import pg from 'pg'
const uri = process.env.DATABASE_URL
if (!uri || !['127.0.0.1', 'localhost', '[::1]'].includes(new URL(uri).hostname)) {
  throw new Error('A local test PostgreSQL server is required')
}
const pool = new pg.Pool({connectionString:uri,max:8})
const schema = 'limit_test_' + randomUUID().replaceAll('-','')
try {
  for (const name of ['001_probes.sql','002_store_probe.sql']) {
    const sql = await readFile(new URL('../migrations/' + name, import.meta.url),'utf8')
    await pool.query(sql.replaceAll('connectivity',schema))
  }
  const read = async (sql,args=[]) => (await pool.query(sql,args)).rows
  const write = async id => (await read('SELECT * FROM '+schema+'.store_probe($1)',[id]))[0]
  await pool.query('INSERT INTO '+schema+'.probes(id) SELECT gen_random_uuid() FROM generate_series(1,999)')
  const ids = Array.from({length:8},()=>randomUUID())
  const created = (await Promise.all(ids.map(write))).filter(Boolean)
  assert.equal(created.length,1)
  const first=created[0]
  assert.equal(first.inserted,true)
  assert.deepEqual(await write(first.id),{...first,inserted:false})
  await pool.query("UPDATE "+schema+".probes SET created_at=now()-interval '25 hours' WHERE id=$1",[first.id])
  assert.equal((await write(randomUUID())).inserted,true)
  const [rows]=await read('SELECT count(*)::int AS total, count(*) FILTER(WHERE id=$1)::int AS expired FROM '+schema+'.probes',[first.id])
  assert.deepEqual(rows,{total:1000,expired:0})
  console.log('PASS: 999 + 8 concurrent distinct IDs = 1000 rows, stable retry at capacity, expired row replaced')
} finally {
  try { await pool.query('DROP SCHEMA IF EXISTS '+schema+' CASCADE') } finally { await pool.end() }
}
