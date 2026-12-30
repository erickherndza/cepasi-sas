import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { crearPuerta } from '../src/publico.js'

const escuchar = (servidor) => new Promise((listo) => servidor.listen(0, '127.0.0.1', () => listo(servidor.address().port)))

test('/web muestra el sitio con contraseña y no le reenvía nada de la petición', async () => {
  const vistas = []
  const sitio = http.createServer((p, r) => { vistas.push(p); r.writeHead(200, { 'content-type': 'text/html' }).end('hola') })
  const origen = `http://127.0.0.1:${await escuchar(sitio)}/cepasi/`
  const puerta = crearPuerta({ clave: 'clave-de-prueba', sitio: origen })
  const puerto = await escuchar(puerta)
  const authorization = `Basic ${Buffer.from('cepasi:clave-de-prueba').toString('base64')}`
  // http.request no normaliza la ruta, como sí haría fetch.
  const pedir = (path, { method = 'GET', con = true } = {}) => new Promise((listo, mal) => {
    http.request({ host: '127.0.0.1', port: puerto, path, method, headers: con ? { authorization, cookie: 'x=1' } : {} }, (r) => {
      r.resume()
      r.on('end', () => listo(r))
    }).on('error', mal).end()
  })
  try {
    assert.equal((await pedir('/web/contacto.html', { con: false })).statusCode, 401)
    assert.equal((await pedir('/web')).headers.location, '/web/')
    assert.equal((await pedir('/web/contacto.html')).statusCode, 200)
    assert.equal(vistas.at(-1).url, '/cepasi/contacto.html')
    assert.equal(vistas.at(-1).headers.authorization, undefined)
    assert.equal(vistas.at(-1).headers.cookie, undefined)
    const antes = vistas.length
    assert.equal((await pedir('/web/%2e%2e/otro')).statusCode, 404)
    assert.equal((await pedir('/web/contacto.html', { method: 'POST' })).statusCode, 405)
    assert.equal(vistas.length, antes)
  } finally {
    puerta.close()
    sitio.close()
  }
})
