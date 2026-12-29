// Aplica en orden los archivos sql/cepasi_NNN_*.sql que aún no se hayan aplicado.
import { readdir, readFile } from 'node:fs/promises'
import pg from 'pg'
import { opcionesConexion } from './bd.js'

const carpeta = new URL('../sql/', import.meta.url)
const url = process.env.MIGRACION_DATABASE_URL
if (!url) throw new Error('Falta MIGRACION_DATABASE_URL')

const cliente = new pg.Client(opcionesConexion(url, process.env.DATABASE_CA_CERT))
await cliente.connect()
try {
  await cliente.query('CREATE SCHEMA IF NOT EXISTS migraciones')
  await cliente.query('CREATE TABLE IF NOT EXISTS migraciones.aplicada (archivo text PRIMARY KEY, en timestamptz DEFAULT now())')
  const archivos = (await readdir(carpeta)).filter((a) => /^cepasi_\d{3}_.+\.sql$/.test(a)).sort()
  for (const archivo of archivos) {
    const { rowCount } = await cliente.query('SELECT 1 FROM migraciones.aplicada WHERE archivo = $1', [archivo])
    if (rowCount) continue
    const sql = await readFile(new URL(archivo, carpeta), 'utf8')
    await cliente.query('BEGIN')
    try {
      await cliente.query(sql)
      await cliente.query('INSERT INTO migraciones.aplicada (archivo) VALUES ($1)', [archivo])
      await cliente.query('COMMIT')
    } catch (e) {
      await cliente.query('ROLLBACK')
      throw new Error(`${archivo}: ${e.message}`)
    }
    console.log('Aplicada', archivo)
  }
  console.log(`${archivos.length} archivo(s) en sql/`)
} finally {
  await cliente.end()
}
