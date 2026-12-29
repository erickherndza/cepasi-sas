import { test } from 'node:test'
import assert from 'node:assert/strict'
import { crearPool, exigirRolSinPrivilegios, conOrganizacion } from '../src/bd.js'

const app = process.env.DATABASE_URL
const duenio = process.env.MIGRACION_DATABASE_URL
const omitir = app && duenio ? false : 'sin base de datos'

test('la API rechaza un rol privilegiado', { skip: omitir }, async () => {
  const malo = crearPool(duenio)
  const bueno = crearPool(app)
  await assert.rejects(exigirRolSinPrivilegios(malo))
  await exigirRolSinPrivilegios(bueno)
  await malo.end()
  await bueno.end()
})

test('la organización se fija solo dentro de la transacción', { skip: omitir }, async () => {
  const pool = crearPool(app)
  pool.options.max = 1
  const leer = "SELECT current_setting('cepasi.organizacion', true) AS o"
  const id = '00000000-0000-4000-8000-000000000001'
  const dentro = await conOrganizacion(pool, id, async (c) => (await c.query(leer)).rows[0].o)
  assert.equal(dentro, id)
  assert.ok(!(await pool.query(leer)).rows[0].o)
  await pool.end()
})

test('toda tabla tiene RLS forzada', { skip: omitir }, async (t) => {
  const pool = crearPool(duenio)
  const { rows } = await pool.query(
    `SELECT relname, relrowsecurity AND relforcerowsecurity AS ok FROM pg_class
     WHERE relkind IN ('r','p') AND relnamespace = 'public'::regnamespace`)
  await pool.end()
  if (!rows.length) return t.skip('aún no hay tablas')
  assert.deepEqual(rows.filter((r) => !r.ok).map((r) => r.relname), [])
})
