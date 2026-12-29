import Fastify from 'fastify'
import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
import limite from '@fastify/rate-limit'
import { rutasPanel } from './panel.js'

export async function crearApp({ pool, origenes = [], maximoPorMinuto = 300, alRegistrarRuta, sesion }) {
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
             ultimo_mantenimiento::text, proximo_mantenimiento::text, ultima_revision::text
           FROM ficha_publica($1)`, [codigo])
        : { rows: [] }
      if (!rows.length) return respuesta.code(404).send({ error: 'Código no encontrado' })
      return rows[0]
    })

  rutasPanel(app, { pool, sesion, origenes })

  return app
}
