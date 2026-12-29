// Alta de extintores: uno a uno o desde un archivo. Crea el equipo, su tarjeta QR y su historial.
import { randomInt, randomUUID } from 'node:crypto'
import { conOrganizacion } from './bd.js'

const LARGOS = { numero: 20, articulo: 100, cliente: 200, sede: 200, ubicacion: 200, instalado: 20, mantenimiento: 20, lote: 60 }
const EQUIPOS = {
  type: 'array', minItems: 1, maxItems: 500,
  items: { type: 'object', additionalProperties: false, properties: Object.fromEntries(Object.keys(LARGOS).map((c) => [c, { type: 'string' }])) },
}
// Sin 0/O ni 1/I/L, para poder dictar el código.
const ALFABETO = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
const codigoNuevo = () => Array.from({ length: 10 }, () => ALFABETO[randomInt(ALFABETO.length)]).join('')

// "CO2 10 lb" y "co₂  10 LB" son lo mismo; también "Almacén" y "almacen".
const llave = (t) => t.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim()

/** AAAA-MM-DD o día/mes/año, como se escribe en República Dominicana. Devuelve null si no existe. */
export function leerFecha(texto) {
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(texto)
  const local = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(texto)
  if (!iso && !local) return null
  const [a, m, d] = iso ? iso.slice(1).map(Number) : local.slice(1).reverse().map(Number)
  const f = new Date(Date.UTC(a, m - 1, d))
  return a >= 1990 && f.getUTCMonth() === m - 1 && f.getUTCDate() === d ? f.toISOString().slice(0, 10) : null
}

const numeroDe = (texto) => {
  const n = /^(?:ext[- ]?)?0*(\d{1,9})$/i.exec(texto)?.[1]
  return n ? `EXT-${n.padStart(5, '0')}` : null
}

export async function importarEquipos(c, crudas, { tecnico, simular = false, autoNumero = false, hoy }) {
  const filas = async (sql, valores) => (await c.query(sql, valores)).rows
  // Dos altas a la vez no deben repartir el mismo número.
  await c.query('SELECT pg_advisory_xact_lock(hashtext(org_actual()::text))')
  const modelos = new Map((await filas('SELECT id, nombre FROM articulo')).map((a) => [llave(a.nombre), a.id]))
  const clientes = new Map()
  for (const p of await filas('SELECT e.nombre AS cliente, p.id, p.nombre AS sede FROM empresa e LEFT JOIN planta p ON p.empresa_id = e.id')) {
    const sedes = clientes.get(llave(p.cliente)) ?? clientes.set(llave(p.cliente), new Map()).get(llave(p.cliente))
    if (p.id) sedes.set(llave(p.sede), p.id)
  }
  const usados = new Set((await filas('SELECT numero FROM equipo')).map((e) => e.numero))
  let ultimo = Math.max(0, ...[...usados].map((n) => Number(n.slice(4))))
  const enArchivo = new Set(crudas.map((f) => numeroDe(f.numero?.trim() ?? '')).filter(Boolean))

  const resultado = []
  for (const [i, cruda] of crudas.entries()) {
    const f = Object.fromEntries(Object.entries(cruda).map(([k, v]) => [k, v.trim()]))
    let numero = f.numero ? numeroDe(f.numero) : null
    const anotar = (estado, detalle) => resultado.push({ fila: i + 1, numero: numero ?? f.numero ?? '', estado, detalle })
    const largo = Object.keys(LARGOS).find((k) => (f[k]?.length ?? 0) > LARGOS[k])
    if (largo) { anotar('error', `Texto demasiado largo en ${largo}`); continue }
    if (f.numero && !numero) { anotar('error', 'Número no válido: use EXT-00001 o solo la cifra'); continue }
    if (!numero && !autoNumero) { anotar('error', 'Falta el número del equipo'); continue }
    if (numero && usados.has(numero)) { anotar('repetido', 'Ese número ya existe: no se cambia'); continue }
    const articulo = modelos.get(llave(f.articulo ?? ''))
    if (!articulo) { anotar('error', f.articulo ? `Tipo que no está en el catálogo: ${f.articulo}` : 'Falta el tipo de extintor'); continue }

    let planta, instalado, mantenimiento
    if (f.cliente) {
      const sedes = clientes.get(llave(f.cliente))
      if (!sedes) { anotar('error', `Cliente no registrado: ${f.cliente}`); continue }
      planta = f.sede ? sedes.get(llave(f.sede)) : sedes.size === 1 ? [...sedes.values()][0] : null
      if (!planta) { anotar('error', f.sede ? `Ese cliente no tiene la sede ${f.sede}` : 'Indique la sede'); continue }
      instalado = leerFecha(f.instalado ?? '')
      if (!instalado || instalado > hoy) { anotar('error', 'Falta una fecha de instalación válida y no futura'); continue }
      if (f.mantenimiento) {
        mantenimiento = leerFecha(f.mantenimiento)
        if (!mantenimiento || mantenimiento > hoy || mantenimiento < instalado) { anotar('error', 'El último mantenimiento debe estar entre la instalación y hoy'); continue }
      }
    } else if (f.sede || f.instalado || f.mantenimiento || f.ubicacion) {
      anotar('error', 'Tiene sede, ubicación o fechas pero falta el cliente'); continue
    }

    if (!numero) {
      do numero = `EXT-${String(++ultimo).padStart(5, '0')}`
      while (enArchivo.has(numero) || usados.has(numero))
    }
    usados.add(numero)
    anotar('nuevo', planta ? `Instalado en ${f.cliente}` : 'Queda en el almacén')
    if (simular) continue

    const equipo = randomUUID()
    await c.query('INSERT INTO equipo (id, organizacion_id, articulo_id, numero, lote) VALUES ($1, org_actual(), $2, $3, $4)',
      [equipo, articulo, numero, f.lote || null])
    await c.query('INSERT INTO tarjeta_qr (organizacion_id, equipo_id, codigo) VALUES (org_actual(), $1, $2)', [equipo, codigoNuevo()])
    for (const [tipo, fecha] of [['instalacion', instalado], ['mantenimiento', mantenimiento]]) {
      if (!fecha) continue
      await c.query(`INSERT INTO evento (id, organizacion_id, equipo_id, tipo, ocurrido_en, usuario_id, planta_id, datos)
        VALUES ($1, org_actual(), $2, $3, $4, $5, $6, $7)`,
        [randomUUID(), equipo, tipo, `${fecha}T12:00:00-04:00`, tecnico, planta, { ubicacion: f.ubicacion || null, origen: 'alta' }])
    }
  }
  // Los que ya llegan vencidos o por vencer deben salir en alertas.
  if (!simular) await c.query('SELECT revisar_vencimientos($1)', [hoy])
  return resultado
}

export function rutasEquipos(app, { pool, exigirSesion }) {
  app.get('/panel/catalogo', { onRequest: exigirSesion }, (peticion) =>
    conOrganizacion(pool, peticion.sesion.organizacionId, async (c) => ({
      articulos: (await c.query('SELECT nombre FROM articulo ORDER BY nombre')).rows.map((a) => a.nombre),
      clientes: (await c.query(`SELECT e.nombre, coalesce(json_agg(p.nombre ORDER BY p.nombre) FILTER (WHERE p.id IS NOT NULL), '[]') AS sedes
        FROM empresa e LEFT JOIN planta p ON p.empresa_id = e.id GROUP BY e.id ORDER BY e.nombre`)).rows,
      tecnicos: (await c.query('SELECT id, nombre FROM usuario WHERE activo ORDER BY nombre')).rows,
    })))

  app.post('/panel/equipos/importar', {
    onRequest: exigirSesion,
    schema: {
      body: {
        type: 'object', additionalProperties: false, required: ['equipos', 'tecnico'],
        properties: { equipos: EQUIPOS, tecnico: { type: 'string', format: 'uuid' }, simular: { type: 'boolean' }, auto_numero: { type: 'boolean' } },
      },
    },
  }, async (peticion, respuesta) => {
    const { equipos, tecnico, simular, auto_numero: autoNumero } = peticion.body
    const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Santo_Domingo' })
    try {
      return await conOrganizacion(pool, peticion.sesion.organizacionId, async (c) => {
        const existe = (await c.query('SELECT 1 FROM usuario WHERE id = $1 AND activo', [tecnico])).rowCount
        if (!existe) return respuesta.code(400).send({ error: 'Elija un técnico' })
        return importarEquipos(c, equipos, { tecnico, simular, autoNumero, hoy })
      })
    } catch (e) {
      if (e.code === '23505') return respuesta.code(409).send({ error: 'Otro alta usó el mismo número. Vuelva a intentarlo.' })
      throw e
    }
  })
}
