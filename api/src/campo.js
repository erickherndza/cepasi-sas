// Acceso de la app del técnico: ficha y PIN. La oficina genera el PIN; aquí solo queda su huella.
import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { conOrganizacion } from './bd.js'

const derivar = promisify(scrypt)
const huella = (texto) => createHash('sha256').update(texto).digest('hex')
const INTENTOS = 5
const MAL = 'Ficha o PIN incorrectos. Tras 5 intentos fallidos se bloquea 15 minutos.'

export async function cifrarPin(pin) {
  const sal = randomBytes(16)
  return `${sal.toString('hex')}:${(await derivar(pin, sal, 32)).toString('hex')}`
}

async function coincide(pin, guardado) {
  // Sin PIN guardado se calcula igual, para no delatar qué fichas existen.
  const [sal, clave] = (guardado ?? `${'0'.repeat(32)}:${'0'.repeat(64)}`).split(':')
  return timingSafeEqual(await derivar(pin, Buffer.from(sal, 'hex'), 32), Buffer.from(clave, 'hex')) && Boolean(guardado)
}

/** Sesión del técnico a partir de la cabecera x-campo. Devuelve null si no vale. */
export async function sesionDeCampo(pool, token) {
  if (typeof token !== 'string' || !token.startsWith('campo_')) return null
  const h = huella(token)
  const c = await pool.connect()
  let fila
  try {
    await c.query('BEGIN')
    await c.query("SELECT set_config('cepasi.huella', $1, true)", [h])
    fila = (await c.query('SELECT organizacion_id, usuario_id FROM sesion_campo WHERE huella = $1 AND revocada_en IS NULL AND vence_en > now()', [h])).rows[0]
    await c.query('COMMIT')
  } finally {
    c.release()
  }
  if (!fila) return null
  const activo = await conOrganizacion(pool, fila.organizacion_id, async (o) =>
    (await o.query('SELECT 1 FROM usuario WHERE id = $1 AND activo', [fila.usuario_id])).rowCount)
  return activo ? { organizacionId: fila.organizacion_id, usuarioId: fila.usuario_id, huella: h } : null
}

export function rutasCampo(app, { pool, exigirSesion, organizacionCampo }) {
  // Mientras haya una sola empresa, la organización sale de la configuración. Con una segunda hará falta pedir su código.
  // La oficina genera 6 cifras. Se admiten 4 para un PIN de prueba puesto a mano en la base.
  app.post('/campo/entrar', {
    config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
    schema: { body: { type: 'object', additionalProperties: false, required: ['ficha', 'pin'], properties: {
      ficha: { type: 'string', minLength: 1, maxLength: 20 }, pin: { type: 'string', pattern: '^[0-9]{4,6}$' } } } },
  }, async (peticion, respuesta) => {
    if (!organizacionCampo) return respuesta.code(503).send({ error: 'La entrada de técnicos no está configurada' })
    const { ficha, pin } = peticion.body
    const entrada = await conOrganizacion(pool, organizacionCampo, async (c) => {
      // El bloqueo de la fila impide probar muchos PIN a la vez.
      const { rows: [u] } = await c.query(`SELECT id, ficha, nombre, pin_hash, pin_intentos,
          coalesce(pin_bloqueado_hasta > now(), false) AS bloqueado
        FROM usuario WHERE upper(ficha) = upper($1) AND activo AND rol = 'tecnico' FOR UPDATE`, [ficha.trim()])
      const bien = await coincide(pin, u?.pin_hash)
      if (!u || u.bloqueado) return null
      if (!bien) {
        const fallos = u.pin_intentos + 1
        await c.query(`UPDATE usuario SET pin_intentos = $2,
          pin_bloqueado_hasta = CASE WHEN $3 THEN now() + interval '15 minutes' END WHERE id = $1`,
          [u.id, fallos >= INTENTOS ? 0 : fallos, fallos >= INTENTOS])
        return null
      }
      await c.query('UPDATE usuario SET pin_intentos = 0, pin_bloqueado_hasta = NULL WHERE id = $1', [u.id])
      const token = `campo_${randomBytes(32).toString('base64url')}`
      await c.query('INSERT INTO sesion_campo (organizacion_id, usuario_id, huella) VALUES (org_actual(), $1, $2)', [u.id, huella(token)])
      return { token, tecnico: { id: u.id, ficha: u.ficha, nombre: u.nombre } }
    })
    return entrada ?? respuesta.code(401).send({ error: MAL })
  })

  app.post('/campo/salir', { onRequest: exigirSesion, config: { campo: true } }, async (peticion) => {
    const { organizacionId, huella: h } = peticion.sesion
    if (h) await conOrganizacion(pool, organizacionId, (c) => c.query('UPDATE sesion_campo SET revocada_en = now() WHERE huella = $1', [h]))
    return { ok: true }
  })

  // La oficina genera el PIN y se muestra una sola vez. Cierra las sesiones que hubiera.
  app.post('/panel/tecnicos/:id/pin', { onRequest: exigirSesion }, async (peticion, respuesta) => {
    const { id } = peticion.params
    const pin = String(randomInt(1_000_000)).padStart(6, '0')
    const hecho = /^[0-9a-f-]{36}$/i.test(id) && await conOrganizacion(pool, peticion.sesion.organizacionId, async (c) => {
      const { rowCount } = await c.query(`UPDATE usuario SET pin_hash = $2, pin_intentos = 0, pin_bloqueado_hasta = NULL
        WHERE id = $1 AND activo AND rol = 'tecnico'`, [id, await cifrarPin(pin)])
      if (rowCount) await c.query('UPDATE sesion_campo SET revocada_en = now() WHERE usuario_id = $1 AND revocada_en IS NULL', [id])
      return rowCount
    })
    if (!hecho) return respuesta.code(404).send({ error: 'Técnico no encontrado' })
    return { pin }
  })
}
