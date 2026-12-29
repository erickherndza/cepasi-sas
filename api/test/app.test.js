import { test } from 'node:test'
import assert from 'node:assert/strict'
import { crearApp } from '../src/app.js'
import { opcionesConexion } from '../src/bd.js'

const pool = { query: async () => ({ rows: [] }) }

test('salud responde 200 con la base disponible y 503 si cae', async () => {
  const bien = await crearApp({ pool })
  assert.equal((await bien.inject('/salud')).statusCode, 200)
  const mal = await crearApp({ pool: { query: async () => { throw new Error('caída') } } })
  assert.equal((await mal.inject('/salud')).statusCode, 503)
})

test('el límite de peticiones se aplica a las rutas', async () => {
  const app = await crearApp({ pool, maximoPorMinuto: 2 })
  const estados = []
  for (let i = 0; i < 3; i++) estados.push((await app.inject('/salud')).statusCode)
  assert.deepEqual(estados, [200, 200, 429])
})

test('una base remota exige certificado', () => {
  assert.throws(() => opcionesConexion('postgres://a:b@bd.ejemplo.com/cepasi', ''))
  const o = opcionesConexion('postgres://a:b@bd.ejemplo.com/cepasi?sslmode=require', 'CA')
  assert.equal(o.ssl.rejectUnauthorized, true)
})

test('BD_SIN_TLS exime solo al equipo nombrado', () => {
  assert.equal(opcionesConexion('postgres://a:b@bd/cepasi', '', 'bd').ssl, undefined)
  assert.throws(() => opcionesConexion('postgres://a:b@bd.ejemplo.com/cepasi', '', 'bd'))
})
