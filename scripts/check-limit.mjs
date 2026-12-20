// Exercise the single-demo boundary on a temporary table with the real constraints.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import pg from 'pg'

const uri = process.env.DATABASE_URL
if (!uri || !['127.0.0.1', 'localhost', '[::1]'].includes(new URL(uri).hostname)) {
  throw new Error('A local test PostgreSQL server is required')
}

const order = JSON.parse(await readFile(new URL('../src/order.json', import.meta.url), 'utf8'))
const client = new pg.Client({ connectionString: uri })
try {
  await client.connect()
  await client.query('CREATE TEMPORARY TABLE demo_check (LIKE portal.demo_orders INCLUDING ALL)')
  const insert = (doc) => client.query('INSERT INTO demo_check VALUES ($1, $2)', [doc.number, doc])

  await assert.rejects(insert({ ...order, number: '999999' }), { code: '23514' })
  await assert.rejects(insert({ ...order, payer: { isFictional: false } }), { code: '23514' })
  await assert.rejects(insert({ ...order, invoice: { isTraining: false } }), { code: '23514' })
  await insert(order)
  await assert.rejects(insert(order), { code: '23505' })
  console.log('PASS: one demo order, fictional payer and training invoice only')
} finally {
  await client.end()
}
