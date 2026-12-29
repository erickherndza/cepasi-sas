// Fitness functions: reglas que no se rompen.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { crearApp } from '../src/app.js'
import { sesionLocal } from '../src/acceso.js'

const fuente = new URL('../src/', import.meta.url)
const archivos = async () => Promise.all((await readdir(fuente, { recursive: true }))
  .filter((a) => a.endsWith('.js')).map(async (a) => [a, await readFile(new URL(a, fuente), 'utf8')]))

// Toda ruta nueva sin sesión tiene que anotarse aquí a propósito.
const PUBLICAS = ['/salud', '/ficha/:codigo', '/ficha/:codigo/reporte', '/integracion/clientes']

test('toda ruta está en la lista de públicas o responde 401 sin sesión', async () => {
  const rutas = []
  const app = await crearApp({ pool: { query: async () => ({ rows: [] }) }, alRegistrarRuta: (r) => rutas.push(r) })
  for (const { url, method } of rutas) {
    if (PUBLICAS.includes(url) || method === 'HEAD' || method === 'OPTIONS') continue
    assert.equal((await app.inject({ method, url })).statusCode, 401, `${method} ${url}`)
  }
  assert.ok(rutas.some((r) => r.url === '/salud'))
  assert.ok(rutas.some((r) => r.url === '/panel/resumen'))
})

test('ninguna consulta interpola valores en el SQL', async () => {
  for (const [nombre, texto] of await archivos()) {
    assert.doesNotMatch(texto, /query\(\s*`[^`]*\$\{|query\(\s*(['"])(?:(?!\1).)*\1\s*\+/, nombre)
  }
})

test('la sesión de prueba no arranca en producción ni con base remota', async () => {
  const base = { SESION_LOCAL: 'x', DATABASE_URL: 'postgres://a:b@bd/cepasi', BD_SIN_TLS: 'bd' }
  assert.throws(() => sesionLocal({ ...base, NODE_ENV: 'production' }))
  assert.throws(() => sesionLocal({ ...base, DATABASE_URL: 'postgres://a:b@bd.ejemplo.com/cepasi' }))
  assert.equal(sesionLocal({ ...base, SESION_LOCAL: '' }), undefined)
  const sesion = sesionLocal(base)
  assert.ok(await sesion({ hostname: 'localhost' }))
  assert.equal(await sesion({ hostname: 'atacante.ejemplo.com' }), null)
})

test('la entrada para otros sistemas exige llave', async () => {
  const app = await crearApp({ pool: { query: async () => ({ rows: [] }) } })
  const sin = await app.inject({ method: 'POST', url: '/integracion/clientes', payload: { clientes: [{ nombre: 'x' }] } })
  assert.equal(sin.statusCode, 401)
})
