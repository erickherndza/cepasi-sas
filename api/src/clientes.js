// Alta de clientes: a mano, desde un archivo (CSV o Excel) o enviados por otro sistema. Todo pasa por aquí.
import { createHash, randomBytes } from 'node:crypto'
import { conOrganizacion } from './bd.js'

const LARGOS = {
  nombre: 200, actividad: 100, rnc: 30, direccion: 300, telefono: 40, correo: 254, sede: 200,
  contacto_nombre: 200, contacto_cargo: 100, contacto_telefono: 40, contacto_correo: 254,
}
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const CLIENTES = {
  type: 'array', minItems: 1, maxItems: 500,
  items: { type: 'object', additionalProperties: false, properties: Object.fromEntries(Object.keys(LARGOS).map((c) => [c, { type: 'string' }])) },
}
const huella = (clave) => createHash('sha256').update(clave).digest('hex')

function revisar(fila) {
  if (!fila.nombre) return 'Falta el nombre del cliente'
  const largo = Object.keys(LARGOS).find((c) => (fila[c]?.length ?? 0) > LARGOS[c])
  if (largo) return `Texto demasiado largo en ${largo.replace('_', ' ')}`
  const mal = ['correo', 'contacto_correo'].find((c) => fila[c] && !CORREO.test(fila[c]))
  return mal ? `Correo no válido: ${fila[mal]}` : null
}

/**
 * Crea lo que falta y nunca pisa lo que ya existe: repetir el envío no duplica.
 * Varias filas con el mismo nombre suman sedes. Con `simular` solo dice qué haría.
 */
export async function importar(c, crudas, simular = false) {
  const filas = async (sql, valores) => (await c.query(sql, valores)).rows
  const vistos = new Map()
  const resultado = []
  for (const [i, cruda] of crudas.entries()) {
    const f = Object.fromEntries(Object.entries(cruda).map(([k, v]) => [k, v.trim() || null]))
    const anotar = (estado, detalle) => resultado.push({ fila: i + 1, nombre: f.nombre ?? '', estado, detalle })
    const error = revisar(f)
    if (error) { anotar('error', error); continue }
    const llave = f.nombre.toLowerCase()
    let cliente = vistos.get(llave)
    let nuevo = false
    if (!cliente) {
      const [existe] = await filas('SELECT id FROM empresa WHERE lower(nombre) = lower($1)', [f.nombre])
      nuevo = !existe
      cliente = { id: existe?.id, sedes: new Set() }
      if (existe) {
        for (const p of await filas('SELECT lower(nombre) AS n FROM planta WHERE empresa_id = $1', [existe.id])) cliente.sedes.add(p.n)
      } else if (!simular) {
        const [creado] = await filas(`INSERT INTO empresa (organizacion_id, nombre, actividad, rnc, direccion, telefono, correo)
          VALUES (org_actual(), $1, $2, $3, $4, $5, $6) RETURNING id`, [f.nombre, f.actividad, f.rnc, f.direccion, f.telefono, f.correo])
        cliente.id = creado.id
      }
      vistos.set(llave, cliente)
    }
    const sede = f.sede && !cliente.sedes.has(f.sede.toLowerCase()) ? f.sede : null
    if (sede) {
      cliente.sedes.add(sede.toLowerCase())
      if (!simular) await c.query('INSERT INTO planta (organizacion_id, empresa_id, nombre, direccion) VALUES (org_actual(), $1, $2, $3)', [cliente.id, sede, f.direccion])
    }
    // La persona de enlace solo se agrega si el cliente todavía no tiene una.
    if (nuevo && f.contacto_nombre && !simular) {
      await c.query(`INSERT INTO contacto (organizacion_id, empresa_id, nombre, cargo, telefono, correo, enlace)
        VALUES (org_actual(), $1, $2, $3, $4, $5, true)`, [cliente.id, f.contacto_nombre, f.contacto_cargo ?? 'Contacto', f.contacto_telefono, f.contacto_correo])
    }
    if (nuevo) anotar('nuevo', sede ? `Cliente y sede ${sede}` : 'Cliente')
    else if (sede) anotar('sede', `Sede ${sede}`)
    else anotar('repetido', 'Ya existe: no se cambia')
  }
  return resultado
}

export function rutasClientes(app, { pool, exigirSesion }) {
  const enOrganizacion = async (organizacionId, respuesta, hacer) => {
    try {
      return await conOrganizacion(pool, organizacionId, hacer)
    } catch (e) {
      // Dos altas a la vez del mismo nombre: se deshace entera y se puede reintentar.
      if (e.code === '23505') return respuesta.code(409).send({ error: 'Ese cliente se acaba de crear. Vuelva a intentarlo.' })
      throw e
    }
  }

  app.post('/panel/clientes/importar', {
    onRequest: exigirSesion,
    schema: { body: { type: 'object', additionalProperties: false, required: ['clientes'], properties: { clientes: CLIENTES, simular: { type: 'boolean' } } } },
  }, (peticion, respuesta) => enOrganizacion(peticion.sesion.organizacionId, respuesta,
    (c) => importar(c, peticion.body.clientes, peticion.body.simular)))

  app.get('/panel/integracion', { onRequest: exigirSesion }, (peticion) =>
    conOrganizacion(pool, peticion.sesion.organizacionId, async (c) =>
      ({ activa: (await c.query('SELECT creada_en FROM clave_integracion WHERE revocada_en IS NULL')).rows[0]?.creada_en ?? null })))

  // Crear una llave revoca la anterior. Se muestra una sola vez.
  app.post('/panel/integracion', {
    onRequest: exigirSesion,
    schema: { body: { type: 'object', additionalProperties: false, required: ['revocar'], properties: { revocar: { type: 'boolean' } } } },
  }, (peticion) => conOrganizacion(pool, peticion.sesion.organizacionId, async (c) => {
    await c.query('UPDATE clave_integracion SET revocada_en = now() WHERE revocada_en IS NULL')
    if (peticion.body.revocar) return { clave: null }
    const clave = `cep_${randomBytes(32).toString('base64url')}`
    await c.query('INSERT INTO clave_integracion (organizacion_id, huella) VALUES (org_actual(), $1)', [huella(clave)])
    return { clave }
  }))

  // Entrada para el sistema del cliente: se identifica con su llave, no con sesión.
  app.post('/integracion/clientes', {
    config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
    onRequest: async (peticion, respuesta) => {
      const clave = peticion.headers['x-clave']
      let organizacionId
      if (typeof clave === 'string' && clave.startsWith('cep_')) {
        const c = await pool.connect()
        try {
          await c.query('BEGIN')
          await c.query("SELECT set_config('cepasi.huella', $1, true)", [huella(clave)])
          organizacionId = (await c.query('SELECT organizacion_id FROM clave_integracion WHERE huella = $1 AND revocada_en IS NULL', [huella(clave)])).rows[0]?.organizacion_id
          await c.query('COMMIT')
        } finally {
          c.release()
        }
      }
      if (!organizacionId) return respuesta.code(401).send({ error: 'Llave no válida' })
      peticion.organizacionId = organizacionId
    },
    schema: { body: { type: 'object', additionalProperties: false, required: ['clientes'], properties: { clientes: CLIENTES } } },
  }, (peticion, respuesta) => enOrganizacion(peticion.organizacionId, respuesta, (c) => importar(c, peticion.body.clientes)))
}
