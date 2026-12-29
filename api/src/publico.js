// Puerta única para mostrar el proyecto por un enlace temporal: reparte entre web y API.
// Pide contraseña para todo, menos para lo que abre quien escanea un QR (ficha y reporte).
// Solo para demostraciones con datos ficticios. No es el acceso real del sistema.
import http from 'node:http'
import { createHash, timingSafeEqual } from 'node:crypto'
import { pathToFileURL } from 'node:url'

const CODIGO = '[A-Za-z0-9]{1,32}'
const LIBRES = [
  ['GET', new RegExp(`^/e/${CODIGO}$`)],
  ['GET', /^\/_next\/static\/[\w\-./~]+$/],
  ['GET', /^\/(favicon\.ico|manifest\.webmanifest)$/],
  ['GET', new RegExp(`^/api/ficha/${CODIGO}$`)],
  ['POST', new RegExp(`^/api/ficha/${CODIGO}/reporte$`)],
  ['OPTIONS', new RegExp(`^/api/ficha/${CODIGO}/reporte$`)],
]

export function esLibre(metodo, url) {
  const ruta = url.split('?')[0]
  return !ruta.includes('..') && LIBRES.some(([m, patron]) => (m === metodo || (m === 'GET' && metodo === 'HEAD')) && patron.test(ruta))
}

export function crearPuerta({ clave, usuario = 'cepasi', interno = { api: ['api', 8080], web: ['web_publico', 3000] } }) {
  if (!clave || clave.length < 10) throw new Error('Falta CLAVE_DEMO (10 caracteres o más)')
  const resumen = (t) => createHash('sha256').update(t).digest()
  const esperado = resumen(`Basic ${Buffer.from(`${usuario}:${clave}`).toString('base64')}`)

  return http.createServer((peticion, respuesta) => {
    const identificado = timingSafeEqual(resumen(peticion.headers.authorization ?? ''), esperado)
    if (!identificado && !esLibre(peticion.method, peticion.url)) {
      // La ventana de contraseña solo al abrir una página; una consulta de fondo de la ficha no debe mostrarla.
      const pagina = (peticion.headers['sec-fetch-mode'] ?? 'navigate') === 'navigate'
      respuesta.writeHead(401, { ...(pagina && { 'www-authenticate': 'Basic realm="Cepasi", charset="UTF-8"' }), 'content-type': 'text/plain; charset=utf-8' })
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
      // La sesión de prueba solo atiende a "localhost": sin contraseña no se le presenta así.
      cabeceras.host = identificado ? 'localhost' : 'publico'
    }
    const [destino, puerto] = api ? interno.api : interno.web
    const interna = http.request({
      host: destino, port: puerto, method: peticion.method,
      path: api ? peticion.url.slice(4) : peticion.url, headers: cabeceras,
    }, (r) => {
      respuesta.writeHead(r.statusCode, { ...r.headers, 'x-robots-tag': 'noindex, nofollow' })
      r.pipe(respuesta)
    })
    interna.on('error', () => { if (!respuesta.headersSent) respuesta.writeHead(502); respuesta.end() })
    peticion.pipe(interna)
  })
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { CLAVE_DEMO: clave, USUARIO_DEMO: usuario } = process.env
  crearPuerta({ clave, usuario }).listen(3100, () => console.log('Puerta de demostración en 3100'))
}
