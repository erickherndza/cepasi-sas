import Fastify from 'fastify'
import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
import limite from '@fastify/rate-limit'
import { rutasPanel } from './panel.js'

const INCIDENTES = { uso: 'Se usó', averia: 'Está averiado', falta: 'No está en su sitio', otro: 'Otro incidente' }

export async function crearApp({ pool, origenes = [], maximoPorMinuto = 300, alRegistrarRuta, sesion, organizacionCampo }) {
  const app = Fastify({ logger: false, bodyLimit: 1024 * 1024 })

  if (alRegistrarRuta) app.addHook('onRoute', alRegistrarRuta)
  await app.register(helmet)
  await app.register(cors, { origin: origenes })
  // El límite se registra ANTES de declarar rutas; si no, no se aplica.
  await app.register(limite, { max: maximoPorMinuto, timeWindow: '1 minute' })

  app.setErrorHandler((error, peticion, respuesta) => {
    const estado = error.statusCode ?? 500
    if (estado >= 500) console.error(error.message)
    respuesta.code(estado).send({ error: estado >= 500 ? 'Error interno' : error.message })
  })

  app.get('/salud', async (peticion, respuesta) => {
    try {
      await pool.query('SELECT 1')
      return { ok: true }
    } catch {
      respuesta.code(503).header('retry-after', '5')
      return { ok: false }
    }
  })

  // Lo que se ve al escanear sin sesión. Límite más estricto contra quien pruebe códigos.
  app.get('/ficha/:codigo', { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } },
    async (peticion, respuesta) => {
      const codigo = peticion.params.codigo.toUpperCase()
      const { rows } = /^[A-Z0-9]{8,16}$/.test(codigo)
        ? await pool.query(
          `SELECT numero, categoria, articulo, datos, estado, vencido,
             ultimo_mantenimiento::text, proximo_mantenimiento::text, ultima_revision::text, instalado::text
           FROM ficha_publica($1)`, [codigo])
        : { rows: [] }
      if (!rows.length) return respuesta.code(404).send({ error: 'Código no encontrado' })
      return rows[0]
    })

  // Cualquiera que escanee puede avisar de un problema; un técnico lo confirma después.
  app.post('/ficha/:codigo/reporte', { config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
    schema: { body: { type: 'object', additionalProperties: false, required: ['id', 'tipo', 'mensaje'], properties: {
      id: { type: 'string', format: 'uuid' }, tipo: { enum: Object.keys(INCIDENTES) },
      ocurrido_en: { type: 'string', format: 'date-time' }, mensaje: { type: 'string', maxLength: 1000 }, contacto: { type: 'string', maxLength: 200 },
    } } },
  }, async (peticion, respuesta) => {
    const codigo = peticion.params.codigo.toUpperCase()
    const { id, tipo, mensaje, contacto, ocurrido_en: cuando } = peticion.body
    if (cuando && Date.parse(cuando) > Date.now() + 5 * 60_000) return respuesta.code(400).send({ error: 'La fecha no puede ser futura' })
    const texto = [INCIDENTES[tipo], mensaje.trim()].filter(Boolean).join(': ')
    const { rows } = /^[A-Z0-9]{8,16}$/.test(codigo)
      ? await pool.query('SELECT reportar_publico($1, $2, $3, $4, $5) AS ok', [codigo, texto, contacto?.trim() || null, `qr-${id}`, cuando ?? null])
      : { rows: [] }
    if (rows[0]?.ok === null) return respuesta.code(409).send({ error: 'Este equipo ya tiene varios reportes pendientes' })
    if (!rows[0]?.ok) return respuesta.code(404).send({ error: 'Código no encontrado' })
    return { ok: true }
  })

  rutasPanel(app, { pool, sesion, origenes, organizacionCampo })

  return app
}
