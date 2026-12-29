// Retirar un extintor dejando otro en su lugar (préstamo o sustitución) y devolver el original.
import { conOrganizacion } from './bd.js'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const VIGENTE = 'NOT EXISTS (SELECT 1 FROM evento x WHERE x.equipo_id = v.equipo_id AND x.anula_id = v.id)'
// Libre para prestar: nunca se despachó, o volvió al almacén.
const LIBRES = `SELECT q.id, q.numero, a.nombre AS articulo FROM equipo q JOIN articulo a ON a.id = q.articulo_id
  WHERE q.estado IS NULL OR (q.estado = 'en_servicio' AND q.planta_id IS NULL) ORDER BY q.numero LIMIT 500`
// El último movimiento (instalación o retiro) dice si hay un préstamo abierto.
const MOVIMIENTO = `SELECT v.tipo, v.datos FROM evento v WHERE v.equipo_id = $1 AND v.tipo IN ('instalacion','retiro') AND ${VIGENTE}
  ORDER BY v.ocurrido_en DESC, v.recibido_en DESC LIMIT 1`

export async function prestamoDe(filas, equipo) {
  const [ultimo] = await filas(MOVIMIENTO, [equipo.id])
  const d = ultimo?.datos ?? {}
  const otro = async (id) => (id ? (await filas('SELECT id, numero FROM equipo WHERE id = $1', [id]))[0] ?? null : null)
  return {
    // Este equipo está fuera y dejó otro; o este equipo es el que quedó prestado.
    dejado: d.reemplazo === 'prestamo' && ultimo.tipo === 'retiro' ? await otro(d.reemplazo_id) : null,
    sustituye: d.reemplazo === 'prestamo' && ultimo.tipo === 'instalacion' ? await otro(d.sustituye_a) : null,
    libres: await filas(LIBRES),
  }
}

export function rutasReemplazo(app, { pool, exigirSesion }) {
  const uuid = { type: 'string', format: 'uuid' }
  const comunes = { id: uuid, ocurrido_en: { type: 'string', format: 'date-time' }, usuario_id: uuid, nota: { type: 'string', maxLength: 1000 } }

  /** Valida lo común, bloquea los equipos y entrega cómo leer y anotar. */
  const accion = (url, extra, obligatorios, hacer) => app.post(url, {
    onRequest: exigirSesion,
    schema: { body: { type: 'object', additionalProperties: false, required: ['id', 'ocurrido_en', 'usuario_id', ...obligatorios],
      properties: { ...comunes, ...extra } } },
  }, async (peticion, respuesta) => {
    const { id } = peticion.params
    const e = peticion.body
    const rechazar = (codigo, error) => respuesta.code(codigo).send({ error })
    if (!UUID.test(id)) return rechazar(404, 'Equipo no encontrado')
    if (Date.parse(e.ocurrido_en) > Date.now() + 5 * 60_000) return rechazar(400, 'La fecha no puede ser futura')

    return conOrganizacion(pool, peticion.sesion.organizacionId, async (c) => {
      const filas = async (sql, valores) => (await c.query(sql, valores)).rows
      const bloquear = async (equipo) => (await filas(
        'SELECT id, estado, planta_id, plano_id, pos_x, pos_y FROM equipo WHERE id = $1 FOR NO KEY UPDATE', [equipo]))[0]
      const actual = await bloquear(id)
      if (!actual) return rechazar(404, 'Equipo no encontrado')
      if ((await filas('SELECT 1 FROM evento WHERE id = $1 AND equipo_id = $2', [e.id, id])).length) return { ok: true }
      if (!(await filas('SELECT 1 FROM usuario WHERE id = $1 AND activo', [e.usuario_id])).length) return rechazar(400, 'Técnico no válido')
      const ubicacion = async (equipo) => (await filas(`SELECT v.datos->>'ubicacion' AS u FROM evento v WHERE v.equipo_id = $1
        AND v.tipo IN ('despacho','instalacion') AND ${VIGENTE} ORDER BY v.ocurrido_en DESC LIMIT 1`, [equipo]))[0]?.u
      const anotar = (equipo, tipo, datos, donde = {}, eventoId = null) => c.query(
        `INSERT INTO evento (id, organizacion_id, equipo_id, tipo, ocurrido_en, usuario_id, planta_id, plano_id, pos_x, pos_y, nota, datos)
         VALUES (coalesce($1, gen_random_uuid()), org_actual(), $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [eventoId, equipo, tipo, e.ocurrido_en, e.usuario_id, donde.planta_id ?? null, donde.plano_id ?? null,
          donde.pos_x ?? null, donde.pos_y ?? null, e.nota?.trim() || null, datos])
      return hacer({ e, id, actual, rechazar, filas, bloquear, ubicacion, anotar })
    })
  })

  accion('/panel/equipos/:id/retiro', { reemplazo_id: uuid, reemplazo: { enum: ['prestamo', 'sustitucion'] }, baja: { type: 'boolean' } }, ['nota'],
    async ({ e, id, actual, rechazar, bloquear, ubicacion, anotar }) => {
      if (!['operativo', 'utilizado', 'con_falla'].includes(actual.estado)) return rechazar(409, 'Solo se retira un equipo instalado')
      if (!e.nota.trim()) return rechazar(400, 'Indique el motivo')
      if (Boolean(e.reemplazo) !== Boolean(e.reemplazo_id)) return rechazar(400, 'Elija el equipo que queda en su lugar')
      if (e.baja && e.reemplazo !== 'sustitucion') return rechazar(400, 'Solo se da de baja en una sustitución')
      if (e.reemplazo_id) {
        const otro = await bloquear(e.reemplazo_id)
        const libre = otro && otro.id !== id && (otro.estado === null || (otro.estado === 'en_servicio' && !otro.planta_id))
        if (!libre) return rechazar(409, 'El equipo elegido no está disponible')
      }
      await anotar(id, 'retiro', e.reemplazo ? { reemplazo: e.reemplazo, reemplazo_id: e.reemplazo_id } : {}, { planta_id: actual.planta_id }, e.id)
      if (e.reemplazo_id) await anotar(e.reemplazo_id, 'instalacion', { reemplazo: e.reemplazo, sustituye_a: id, ubicacion: await ubicacion(id) }, actual)
      if (e.baja) await anotar(id, 'baja', {}, { planta_id: actual.planta_id })
      return { ok: true }
    })

  accion('/panel/equipos/:id/devolucion', {}, [], async ({ e, id, actual, rechazar, filas, bloquear, ubicacion, anotar }) => {
    const { dejado } = await prestamoDe(filas, { id })
    if (actual.estado !== 'en_servicio' || !dejado) return rechazar(409, 'Este equipo no tiene un préstamo abierto')
    const prestado = await bloquear(dejado.id)
    if (!prestado.planta_id) return rechazar(409, 'El equipo prestado ya no está instalado')
    await anotar(id, 'instalacion', { ubicacion: await ubicacion(dejado.id) }, prestado, e.id)
    await anotar(dejado.id, 'retiro', { a_almacen: true })
    return { ok: true }
  })
}
