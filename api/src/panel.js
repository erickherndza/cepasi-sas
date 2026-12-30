// Consultas del panel de oficina. Todas exigen sesión y corren dentro de su organización.
import { randomInt } from 'node:crypto'
import { conOrganizacion } from './bd.js'
import { rutasCampo, sesionDeCampo } from './campo.js'
import { rutasClientes } from './clientes.js'
import { rutasEquipos } from './equipos.js'
import { prestamoDe, rutasReemplazo } from './reemplazo.js'
import { armarAvisos, AVISABLES, REGLAS_INICIALES } from './avisos.js'

// Desde qué estados se puede anotar cada cosa en la oficina.
const PERMITIDOS = {
  inspeccion: ['operativo'],
  falla: ['operativo'],
  uso: ['operativo', 'con_falla'],
  recarga: ['operativo', 'utilizado', 'con_falla', 'en_servicio'],
  mantenimiento: ['operativo', 'utilizado', 'con_falla', 'en_servicio'],
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Sin 0, O, 1, I ni L: el código también se teclea a mano.
const LETRAS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
const codigoNuevo = () => Array.from({ length: 8 }, () => LETRAS[randomInt(LETRAS.length)]).join('')
const APAGAR = 'UPDATE tarjeta_qr SET activa = false WHERE equipo_id = $1 AND activa'

// Cada equipo se inspecciona cada mes. Cuenta como revisión también instalar, recargar o dar mantenimiento.
// Como "vencido", no se guarda: se calcula con la fecha.
const REVISION = `LEFT JOIN LATERAL (
    SELECT max(v.ocurrido_en) AS ultima FROM evento v WHERE v.equipo_id = q.id
      AND v.tipo IN ('inspeccion','instalacion','recarga','mantenimiento')
      AND NOT EXISTS (SELECT 1 FROM evento x WHERE x.equipo_id = q.id AND x.anula_id = v.id)
  ) r ON true`
const HOY = `(now() AT TIME ZONE 'America/Santo_Domingo')::date`
const PROXIMA = `((r.ultima AT TIME ZONE 'America/Santo_Domingo')::date + interval '1 month')::date`
// Un equipo vencido ya tiene su propia alerta.
const PENDIENTE = `(q.estado = 'operativo' AND coalesce(q.proximo_mantenimiento >= ${HOY}, true)
  AND coalesce(${PROXIMA} < ${HOY}, true))`

const RESUMEN = `SELECT
  (SELECT nombre FROM organizacion) AS organizacion,
  (SELECT count(*)::int FROM equipo) AS equipos,
  (SELECT count(*)::int FROM equipo WHERE estado = 'operativo') AS operativos,
  (SELECT count(*)::int FROM equipo WHERE estado IN ('utilizado','con_falla','en_servicio')) AS en_revision,
  (SELECT count(*)::int FROM alerta WHERE cerrada_en IS NULL)
    + (SELECT count(*)::int FROM equipo q ${REVISION} WHERE ${PENDIENTE}) AS alertas,
  (SELECT count(*)::int FROM alerta WHERE cerrada_en IS NULL AND urgente) AS urgentes,
  (SELECT count(*)::int FROM reporte WHERE estado = 'por_confirmar') AS reportes`

const ABIERTAS = `
  SELECT a.id::text AS id, a.tipo, a.urgente, a.vence::text AS vence, a.creada_en, q.id AS equipo_id, q.numero,
    nullif(concat_ws(' · ', m.nombre, p.nombre), '') AS planta, nullif(concat_ws(' · ', r.mensaje, r.contacto), '') AS mensaje
  FROM alerta a
  LEFT JOIN equipo q ON q.id = a.equipo_id
  LEFT JOIN planta p ON p.id = q.planta_id
  LEFT JOIN empresa m ON m.id = p.empresa_id
  LEFT JOIN reporte r ON r.id = a.reporte_id
  WHERE a.cerrada_en IS NULL
  UNION ALL
  SELECT 'inspeccion-' || q.id, 'inspeccion', false, ${PROXIMA}::text, coalesce(r.ultima, now()), q.id, q.numero,
    nullif(concat_ws(' · ', m.nombre, p.nombre), ''), NULL
  FROM equipo q ${REVISION}
  LEFT JOIN planta p ON p.id = q.planta_id
  LEFT JOIN empresa m ON m.id = p.empresa_id
  WHERE ${PENDIENTE}`

const ALERTAS = `SELECT * FROM (${ABIERTAS}) t ORDER BY urgente DESC, creada_en DESC, numero LIMIT 500`

// Las alertas abiertas con el cliente al que habría que avisar.
const POR_AVISAR = `SELECT t.id, t.tipo, t.urgente, t.numero, t.mensaje, e.id AS empresa_id, e.nombre AS empresa,
    p.nombre AS sede, c.correo AS enlace_correo
  FROM (${ABIERTAS}) t
  LEFT JOIN equipo q ON q.id = t.equipo_id
  LEFT JOIN planta p ON p.id = q.planta_id
  LEFT JOIN empresa e ON e.id = p.empresa_id
  LEFT JOIN contacto c ON c.empresa_id = e.id AND c.enlace AND c.activo
  ORDER BY t.urgente DESC, t.creada_en DESC, t.numero LIMIT 5000`

const EQUIPOS = `SELECT q.id, q.numero, a.nombre AS articulo, a.datos, q.estado, q.proximo_mantenimiento::text AS proximo,
    coalesce(q.proximo_mantenimiento < (now() AT TIME ZONE 'America/Santo_Domingo')::date, false) AS vencido,
    p.nombre AS planta, e.nombre AS empresa, t.codigo,
    q.plano_id, q.pos_x::float, q.pos_y::float,
    (SELECT v.datos->>'ubicacion' FROM evento v WHERE v.equipo_id = q.id AND v.tipo IN ('despacho','instalacion')
       AND NOT EXISTS (SELECT 1 FROM evento x WHERE x.equipo_id = q.id AND x.anula_id = v.id)
     ORDER BY v.ocurrido_en DESC LIMIT 1) AS ubicacion,
    r.ultima AS ultima_revision, ${PROXIMA}::text AS proxima_inspeccion, ${PENDIENTE} AS inspeccion_pendiente
  FROM equipo q
  JOIN articulo a ON a.id = q.articulo_id
  LEFT JOIN planta p ON p.id = q.planta_id
  LEFT JOIN empresa e ON e.id = p.empresa_id
  LEFT JOIN tarjeta_qr t ON t.equipo_id = q.id AND t.activa
  ${REVISION}`

const CLIENTES = `SELECT e.id, e.nombre, e.actividad,
    count(DISTINCT p.id)::int AS plantas, count(DISTINCT q.id)::int AS equipos,
    (count(DISTINCT a.id) + count(DISTINCT q.id) FILTER (WHERE ${PENDIENTE}))::int AS alertas
  FROM empresa e
  LEFT JOIN planta p ON p.empresa_id = e.id
  LEFT JOIN equipo q ON q.planta_id = p.id
  LEFT JOIN alerta a ON a.equipo_id = q.id AND a.cerrada_en IS NULL
  ${REVISION}`

const EVENTOS = `SELECT v.id, v.tipo, v.ocurrido_en, v.nota, v.datos, q.id AS equipo_id, q.numero,
    u.nombre AS tecnico, p.nombre AS planta,
    EXISTS (SELECT 1 FROM evento x WHERE x.anula_id = v.id) AS anulado
  FROM evento v
  JOIN equipo q ON q.id = v.equipo_id
  JOIN usuario u ON u.id = v.usuario_id
  LEFT JOIN planta p ON p.id = v.planta_id`

export function rutasPanel(app, { pool, sesion, origenes = [], organizacionCampo }) {
  const exigirSesion = async (peticion, respuesta) => {
    // Con la cabecera del técnico manda esa sesión, aunque no valga: nunca cae a la de oficina.
    const token = peticion.headers['x-campo']
    peticion.sesion = token === undefined ? await sesion?.(peticion) : await sesionDeCampo(pool, token)
    if (!peticion.sesion) return respuesta.code(401).send({ error: 'Inicie sesión' })
    if (peticion.sesion.usuarioId && !peticion.routeOptions.config.campo) return respuesta.code(403).send({ error: 'No permitido desde la app del técnico' })
    // Una escritura enviada por otra página web se rechaza aunque traiga sesión.
    const { origin } = peticion.headers
    if (peticion.method === 'POST' && origin && !origenes.includes(origin)) {
      return respuesta.code(403).send({ error: 'Origen no permitido' })
    }
  }
  // Lo que además puede pedir la app del técnico.
  const CAMPO = { campo: true }
  const ruta = (url, consultar, config = {}) => app.get(url, { onRequest: exigirSesion, config }, (peticion, respuesta) =>
    conOrganizacion(pool, peticion.sesion.organizacionId, (c) =>
      consultar(async (sql, valores) => (await c.query(sql, valores)).rows, peticion, respuesta)))

  ruta('/panel/resumen', async (filas) => ({
    ...(await filas(RESUMEN))[0],
    alertas_abiertas: await filas(`${ALERTAS}`),
    actividad: await filas(`${EVENTOS} ORDER BY v.ocurrido_en DESC LIMIT 8`),
    tecnicos: await filas(`SELECT u.nombre, max(v.recibido_en) AS ultimo_envio FROM usuario u
      LEFT JOIN evento v ON v.usuario_id = u.id
      WHERE u.rol = 'tecnico' AND u.activo GROUP BY u.id ORDER BY u.nombre`),
  }), CAMPO)

  ruta('/panel/clientes', (filas) => filas(`${CLIENTES} GROUP BY e.id ORDER BY e.nombre LIMIT 500`))

  ruta('/panel/clientes/:id', async (filas, peticion, respuesta) => {
    const { id } = peticion.params
    const [cliente] = UUID.test(id) ? await filas(`${CLIENTES} WHERE e.id = $1 GROUP BY e.id`, [id]) : []
    if (!cliente) return respuesta.code(404).send({ error: 'Cliente no encontrado' })
    const [perfil] = await filas('SELECT direccion, telefono, correo, logo_ruta, rnc FROM empresa WHERE id = $1', [id])
    return {
      ...cliente, ...perfil,
      contactos: await filas(`SELECT id, superior_id, nombre, cargo, correo, telefono, enlace
        FROM contacto WHERE empresa_id = $1 AND activo ORDER BY orden, nombre`, [id]),
      sedes: await filas(`SELECT p.id, p.nombre, p.latitud::float, p.longitud::float, count(q.id)::int AS equipos
        FROM planta p LEFT JOIN equipo q ON q.planta_id = p.id
        WHERE p.empresa_id = $1 GROUP BY p.id ORDER BY count(q.id) DESC, p.nombre`, [id]),
      historial: await filas(`${EVENTOS} WHERE q.planta_id IN (SELECT id FROM planta WHERE empresa_id = $1)
        ORDER BY v.ocurrido_en DESC LIMIT 100`, [id]),
      planos: await filas(`SELECT l.id, l.nombre, l.ruta, p.nombre AS planta FROM plano l
        JOIN planta p ON p.id = l.planta_id WHERE p.empresa_id = $1 ORDER BY p.nombre, l.nombre`, [id]),
      lista: await filas(`${EQUIPOS} WHERE e.id = $1 ORDER BY p.nombre, q.numero LIMIT 2000`, [id]),
    }
  })

  // Inspección, uso, recarga y mantenimiento. El id lo crea quien envía.
  app.post('/panel/equipos/:id/eventos', {
    onRequest: exigirSesion,
    config: CAMPO,
    schema: { body: { type: 'object', additionalProperties: false, required: ['id', 'tipo', 'ocurrido_en', 'usuario_id'],
      properties: {
        id: { type: 'string', format: 'uuid' }, tipo: { enum: Object.keys(PERMITIDOS) },
        ocurrido_en: { type: 'string', format: 'date-time' }, usuario_id: { type: 'string', format: 'uuid' },
        nota: { type: 'string', maxLength: 1000 },
        datos: { type: 'object', additionalProperties: false, properties: {
          motivo: { type: 'string', minLength: 1, maxLength: 200 }, efectivo: { enum: ['si', 'no', 'parcial'] }, desperfecto: { type: 'boolean' } } },
      },
      if: { properties: { tipo: { const: 'uso' } } },
      then: { required: ['datos'], properties: { datos: { required: ['motivo', 'efectivo', 'desperfecto'] } } },
    } },
  }, async (peticion, respuesta) => {
    const { id: equipo } = peticion.params
    const e = peticion.body
    const rechazar = (codigo, error) => respuesta.code(codigo).send({ error })
    // El técnico solo firma lo suyo y solo lo que se hace en campo.
    const { usuarioId } = peticion.sesion
    if (usuarioId && (e.usuario_id !== usuarioId || !['inspeccion', 'falla', 'uso'].includes(e.tipo))) return rechazar(403, 'No permitido desde la app del técnico')
    if (!UUID.test(equipo)) return rechazar(404, 'Equipo no encontrado')
    if (Date.parse(e.ocurrido_en) > Date.now() + 5 * 60_000) return rechazar(400, 'La fecha no puede ser futura')
    if (e.tipo === 'falla' && !e.nota?.trim()) return rechazar(400, 'Describa la falla')
    if (e.datos?.desperfecto && !e.nota?.trim()) return rechazar(400, 'Indique el desperfecto')

    return conOrganizacion(pool, peticion.sesion.organizacionId, async (c) => {
      // El bloqueo evita que dos registros a la vez pasen la comprobación de estado.
      const { rows: [actual] } = await c.query('SELECT estado, planta_id FROM equipo WHERE id = $1 FOR NO KEY UPDATE', [equipo])
      if (!actual) return rechazar(404, 'Equipo no encontrado')
      const repetido = await c.query('SELECT 1 FROM evento WHERE id = $1 AND equipo_id = $2', [e.id, equipo])
      if (!repetido.rowCount) {
        if (!PERMITIDOS[e.tipo].includes(actual.estado)) return rechazar(409, 'El estado del equipo no permite este registro')
        const autor = await c.query('SELECT 1 FROM usuario WHERE id = $1 AND activo', [e.usuario_id])
        if (!autor.rowCount) return rechazar(400, 'Técnico no válido')
        await c.query(
          `INSERT INTO evento (id, organizacion_id, equipo_id, tipo, ocurrido_en, usuario_id, planta_id, nota, datos)
           VALUES ($1, org_actual(), $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (id) DO NOTHING`,
          [e.id, equipo, e.tipo, e.ocurrido_en, e.usuario_id, actual.planta_id, e.nota?.trim() || null, e.datos ?? {}])
      }
      const { rows: [nuevo] } = await c.query('SELECT estado FROM equipo WHERE id = $1', [equipo])
      return { estado: nuevo.estado }
    })
  })

  app.post('/panel/plantas/:id/ubicacion', {
    onRequest: exigirSesion,
    schema: { body: { type: 'object', additionalProperties: false, required: ['latitud', 'longitud'],
      properties: { latitud: { type: 'number', minimum: -90, maximum: 90 }, longitud: { type: 'number', minimum: -180, maximum: 180 } } } },
  }, async (peticion, respuesta) => {
    const { id } = peticion.params
    const { latitud, longitud } = peticion.body
    const filas = UUID.test(id) ? await conOrganizacion(pool, peticion.sesion.organizacionId, async (c) =>
      (await c.query('UPDATE planta SET latitud = $2, longitud = $3 WHERE id = $1 RETURNING id', [id, latitud, longitud])).rows) : []
    if (!filas.length) return respuesta.code(404).send({ error: 'Sede no encontrada' })
    return { ok: true }
  })

  ruta('/panel/equipos', (filas) => filas(`${EQUIPOS} ORDER BY q.numero LIMIT 2000`), CAMPO)

  // Para que un técnico con sesión abra el equipo desde la ficha del QR.
  ruta('/panel/codigo/:codigo', async (filas, peticion, respuesta) => {
    const [tarjeta] = await filas(`SELECT t.equipo_id, (SELECT count(*)::int FROM reporte r
        WHERE r.equipo_id = t.equipo_id AND r.estado = 'por_confirmar') AS pendientes
      FROM tarjeta_qr t WHERE t.codigo = $1 AND t.activa`,
      [peticion.params.codigo.toUpperCase()])
    return tarjeta ?? respuesta.code(404).send({ error: 'Código no encontrado' })
  }, CAMPO)

  ruta('/panel/tecnicos', (filas) => filas(`SELECT id, ficha, nombre, foto, activo, pin_hash IS NOT NULL AS con_pin,
    coalesce(pin_bloqueado_hasta > now(), false) AS bloqueado FROM usuario WHERE rol = 'tecnico' ORDER BY ficha`))

  rutasCampo(app, { pool, exigirSesion, organizacionCampo })

  rutasReemplazo(app, { pool, exigirSesion })
  rutasClientes(app, { pool, exigirSesion })
  rutasEquipos(app, { pool, exigirSesion })

  ruta('/panel/equipos/:id', async (filas, peticion, respuesta) => {
    const { id } = peticion.params
    const [equipo] = UUID.test(id) ? await filas(`${EQUIPOS} WHERE q.id = $1`, [id]) : []
    if (!equipo) return respuesta.code(404).send({ error: 'Equipo no encontrado' })
    return {
      ...equipo,
      historial: await filas(`${EVENTOS} WHERE v.equipo_id = $1 ORDER BY v.ocurrido_en DESC`, [id]),
      tecnicos: await filas('SELECT id, nombre FROM usuario WHERE activo ORDER BY nombre'),
      ...(await prestamoDe(filas, equipo)),
      reportes: await filas(`SELECT id, origen, mensaje, contacto, estado, creado_en, ocurrido_en FROM reporte
        WHERE equipo_id = $1 ORDER BY creado_en DESC LIMIT 200`, [id]),
    }
  }, CAMPO)

  ruta('/panel/avisos', async (filas) => {
    const [reglas = REGLAS_INICIALES] = await filas('SELECT eventos, correos_cepasi, al_enlace FROM regla_aviso')
    return { reglas, avisos: armarAvisos(await filas(POR_AVISAR), reglas) }
  })

  app.post('/panel/avisos/reglas', {
    onRequest: exigirSesion,
    schema: { body: { type: 'object', additionalProperties: false, required: ['eventos', 'correos_cepasi', 'al_enlace'],
      properties: {
        eventos: { type: 'array', uniqueItems: true, items: { enum: AVISABLES } },
        correos_cepasi: { type: 'array', maxItems: 5, uniqueItems: true, items: { type: 'string', format: 'email', maxLength: 254 } },
        al_enlace: { type: 'boolean' },
      } } },
  }, async (peticion) => {
    const { eventos, correos_cepasi: correos, al_enlace: enlace } = peticion.body
    await conOrganizacion(pool, peticion.sesion.organizacionId, (c) => c.query(
      `INSERT INTO regla_aviso (organizacion_id, eventos, correos_cepasi, al_enlace) VALUES (org_actual(), $1, $2, $3)
       ON CONFLICT (organizacion_id) DO UPDATE SET eventos = $1, correos_cepasi = $2, al_enlace = $3`,
      [eventos, correos, enlace]))
    return { ok: true }
  })

  ruta('/panel/sedes', async (filas) => filas(`SELECT p.id, p.nombre, e.nombre AS empresa, p.latitud::float, p.longitud::float,
      (SELECT count(*)::int FROM equipo q WHERE q.planta_id = p.id) AS equipos,
      coalesce((SELECT json_agg(json_build_object('id', l.id, 'nombre', l.nombre, 'ruta', l.ruta) ORDER BY l.nombre)
        FROM plano l WHERE l.planta_id = p.id), '[]') AS planos
    FROM planta p JOIN empresa e ON e.id = p.empresa_id ORDER BY e.nombre, p.nombre LIMIT 500`), CAMPO)

  ruta('/panel/sedes/:id/equipos', async (filas, peticion, respuesta) => {
    const { id } = peticion.params
    const sede = UUID.test(id) ? await filas('SELECT 1 FROM planta WHERE id = $1', [id]) : []
    if (!sede.length) return respuesta.code(404).send({ error: 'Sede no encontrada' })
    return filas(`${EQUIPOS} WHERE q.planta_id = $1 ORDER BY q.numero LIMIT 2000`, [id])
  })

  ruta('/panel/tarjetas', async (filas) => ({
    equipos: await filas(`${EQUIPOS} ORDER BY q.numero LIMIT 2000`),
    tarjetas: await filas(`SELECT id, equipo_id, codigo, activa, nota, emitida_en FROM tarjeta_qr
      ORDER BY activa DESC, emitida_en DESC LIMIT 5000`),
  }))

  // Emite una tarjeta (o registra una ya impresa) y desactiva la anterior. El id lo crea quien envía.
  app.post('/panel/tarjetas', {
    onRequest: exigirSesion,
    schema: { body: { type: 'object', additionalProperties: false, required: ['id', 'equipo_id'], properties: {
      id: { type: 'string', format: 'uuid' }, equipo_id: { type: 'string', format: 'uuid' },
      codigo: { type: 'string', pattern: '^[A-Z0-9]{8,16}$' }, nota: { type: 'string', maxLength: 500 },
    } } },
  }, async (peticion, respuesta) => {
    const t = peticion.body
    try {
      return await conOrganizacion(pool, peticion.sesion.organizacionId, async (c) => {
        const equipo = await c.query('SELECT 1 FROM equipo WHERE id = $1 FOR NO KEY UPDATE', [t.equipo_id])
        if (!equipo.rowCount) return respuesta.code(404).send({ error: 'Equipo no encontrado' })
        const { rows: [repetida] } = await c.query('SELECT codigo FROM tarjeta_qr WHERE id = $1 AND equipo_id = $2', [t.id, t.equipo_id])
        if (repetida) return repetida
        await c.query(APAGAR, [t.equipo_id])
        const { rows: [nueva] } = await c.query(
          'INSERT INTO tarjeta_qr (id, organizacion_id, equipo_id, codigo, nota) VALUES ($1, org_actual(), $2, $3, $4) RETURNING codigo',
          [t.id, t.equipo_id, t.codigo ?? codigoNuevo(), t.nota?.trim() || null])
        return nueva
      })
    } catch (e) {
      // La transacción se deshace entera: la tarjeta anterior sigue activa.
      if (e.code === '23505') return respuesta.code(409).send({ error: 'Ese código ya está en uso' })
      throw e
    }
  })

  app.post('/panel/tarjetas/:id', {
    onRequest: exigirSesion,
    schema: { body: { type: 'object', additionalProperties: false, required: ['activa', 'nota'],
      properties: { activa: { type: 'boolean' }, nota: { type: 'string', maxLength: 500 } } } },
  }, async (peticion, respuesta) => {
    const { id } = peticion.params
    const { activa, nota } = peticion.body
    const noEsta = () => respuesta.code(404).send({ error: 'Tarjeta no encontrada' })
    if (!UUID.test(id)) return noEsta()
    return conOrganizacion(pool, peticion.sesion.organizacionId, async (c) => {
      const { rows: [tarjeta] } = await c.query('SELECT equipo_id FROM tarjeta_qr WHERE id = $1', [id])
      if (!tarjeta) return noEsta()
      await c.query('SELECT 1 FROM equipo WHERE id = $1 FOR NO KEY UPDATE', [tarjeta.equipo_id])
      // Solo una tarjeta activa por equipo.
      if (activa) await c.query(APAGAR, [tarjeta.equipo_id])
      await c.query('UPDATE tarjeta_qr SET activa = $2, nota = $3 WHERE id = $1', [id, activa, nota.trim() || null])
      return { ok: true }
    })
  })

  // Confirmar o descartar un reporte cierra su alerta. No cambia el estado del equipo.
  app.post('/panel/reportes/:id', {
    onRequest: exigirSesion,
    schema: { body: { type: 'object', additionalProperties: false, required: ['estado'],
      properties: { estado: { enum: ['confirmado', 'descartado'] } } } },
  }, async (peticion, respuesta) => {
    const { id } = peticion.params
    const filas = UUID.test(id) ? await conOrganizacion(pool, peticion.sesion.organizacionId, async (c) => {
      const { rows } = await c.query("UPDATE reporte SET estado = $2 WHERE id = $1 AND estado = 'por_confirmar' RETURNING id",
        [id, peticion.body.estado])
      if (rows.length) await c.query('UPDATE alerta SET cerrada_en = now() WHERE reporte_id = $1 AND cerrada_en IS NULL', [id])
      return rows
    }) : []
    if (!filas.length) return respuesta.code(404).send({ error: 'Reporte no encontrado o ya resuelto' })
    return { ok: true }
  })

  ruta('/panel/reportes', (filas) => filas(`SELECT r.id, r.origen, r.mensaje, r.contacto, r.estado, r.creado_en, r.ocurrido_en,
      q.id AS equipo_id, q.numero
    FROM reporte r LEFT JOIN equipo q ON q.id = r.equipo_id ORDER BY r.creado_en DESC LIMIT 200`))
}
