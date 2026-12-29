// Puerta única para mostrar el proyecto por un enlace temporal: pide contraseña y reparte entre web y API.
// Solo para demostraciones con datos ficticios. No es el acceso real del sistema.
import http from 'node:http'
import { createHash, timingSafeEqual } from 'node:crypto'

const { CLAVE_DEMO: clave, USUARIO_DEMO: usuario = 'cepasi' } = process.env
if (!clave || clave.length < 10) throw new Error('Falta CLAVE_DEMO (10 caracteres o más)')

const resumen = (t) => createHash('sha256').update(t).digest()
const esperado = resumen(`Basic ${Buffer.from(`${usuario}:${clave}`).toString('base64')}`)

http.createServer((peticion, respuesta) => {
  if (!timingSafeEqual(resumen(peticion.headers.authorization ?? ''), esperado)) {
    respuesta.writeHead(401, { 'www-authenticate': 'Basic realm="Cepasi", charset="UTF-8"', 'content-type': 'text/plain; charset=utf-8' })
    return setTimeout(() => respuesta.end('Se necesita usuario y contraseña.'), 500)
  }
  const api = peticion.url.startsWith('/api/')
  const cabeceras = { ...peticion.headers }
  delete cabeceras.authorization
  if (api) {
    // Una escritura enviada desde otra página se rechaza aunque el navegador mande la contraseña.
    const { origin, host } = peticion.headers
    if (origin && new URL(origin).host !== host) return respuesta.writeHead(403).end()
    if (origin) cabeceras.origin = 'http://localhost:3000'
    // La sesión de prueba solo atiende a "localhost".
    cabeceras.host = 'localhost'
  }
  const interna = http.request({
    host: api ? 'api' : 'web_publico', port: api ? 8080 : 3000, method: peticion.method,
    path: api ? peticion.url.slice(4) : peticion.url, headers: cabeceras,
  }, (r) => {
    respuesta.writeHead(r.statusCode, { ...r.headers, 'x-robots-tag': 'noindex, nofollow' })
    r.pipe(respuesta)
  })
  interna.on('error', () => { if (!respuesta.headersSent) respuesta.writeHead(502); respuesta.end() })
  peticion.pipe(interna)
}).listen(3100, () => console.log('Puerta de demostración en 3100'))
