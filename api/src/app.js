import Fastify from 'fastify'
import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
import limite from '@fastify/rate-limit'

export async function crearApp({ pool, origenes = [], maximoPorMinuto = 300 }) {
  const app = Fastify({ logger: false, bodyLimit: 1024 * 1024 })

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

  return app
}
