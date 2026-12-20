import { readFile } from 'node:fs/promises'
import { connect } from '../api/db.ts'

try {
  const migration = (name: string) => readFile(new URL('../migrations/' + name, import.meta.url), 'utf8')
  const db = connect(process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL)
  try {
    for (const name of ['001_probes.sql','002_store_probe.sql']) {
      const sql = await migration(name)
      // Explicit statement delimiters work with both HTTP and pg, including PL/pgSQL.
      for (const stmt of sql.split(/^-- statement$/m).map(s => s.trim()).filter(Boolean)) {
        await db.query(stmt)
      }
    }
    await db.query('SELECT id, created_at FROM connectivity.probes LIMIT 0')
    console.log('Migrations 001–002 applied and schema verified')
  } finally { await db.close() }
} catch (err) {
  const code = (err as {code?: string})?.code || 'connection or configuration'
  console.error('Migration failed:', code)
  process.exitCode = 1
}
