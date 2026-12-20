import { readFile } from 'node:fs/promises'
import { connect } from '../api/db.ts'

const read = (path: string) => readFile(new URL(path, import.meta.url), 'utf8')

try {
  const schema = await read('../migrations/003_demo_order.sql')
  const document = await read('../src/order.json')
  const db = connect(process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL)
  try {
    // The Neon HTTP driver accepts one statement per query.
    for (const statement of schema.split(/^-- statement\s*$/m)) {
      await db.query(statement)
    }
    await db.query(
      `
      INSERT INTO portal.demo_orders (number, document)
      VALUES ($1, $2::jsonb)
      ON CONFLICT (number) DO UPDATE SET document = EXCLUDED.document
    `,
      [JSON.parse(document).number, document],
    )
    console.log('Demo order imported into portal.demo_orders')
  } finally {
    await db.close()
  }
} catch (err) {
  console.error(
    'Migration failed:',
    (err as { code?: string }).code ?? 'check input and database configuration',
  )
  process.exitCode = 1
}
