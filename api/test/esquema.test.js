import { cifrarPin } from '../src/campo.js'
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID, randomBytes } from 'node:crypto'
import { crearPool, conOrganizacion } from '../src/bd.js'
import { crearApp } from '../src/app.js'

const url = process.env.DATABASE_URL
const omitir = url ? false : 'sin base de datos'
let pool, A, B

/** Crea una organización nueva con un equipo y su tarjeta. */
async function crearOrganizacion() {
  const o = { org: randomUUID(), usuario: randomUUID(), empresa: randomUUID(), planta: randomUUID(),
    categoria: randomUUID(), articulo: randomUUID(), codigo: randomBytes(6).toString('hex').toUpperCase() }
  const duenio = crearPool(process.env.MIGRACION_DATABASE_URL)
  await conOrganizacion(duenio, o.org, (c) => c.query('INSERT INTO organizacion (id, nombre) VALUES ($1, $2)', [o.org, 'Prueba']))
  await duenio.end()
  await conOrganizacion(pool, o.org, async (c) => {
    await c.query("INSERT INTO usuario (id, organizacion_id, ficha, nombre, rol) VALUES ($1,$2,'T1','Prueba','tecnico')", [o.usuario, o.org])
    await c.query("INSERT INTO empresa (id, organizacion_id, nombre, correo) VALUES ($1,$2,'Ficticia','nadie@ejemplo.com')", [o.empresa, o.org])
    await c.query("INSERT INTO planta (id, organizacion_id, empresa_id, nombre) VALUES ($1,$2,$3,'P')", [o.planta, o.org, o.empresa])
    await c.query("INSERT INTO categoria (id, organizacion_id, nombre) VALUES ($1,$2,'Extintor')", [o.categoria, o.org])
    await c.query("INSERT INTO articulo (id, organizacion_id, categoria_id, nombre, meses_mantenimiento) VALUES ($1,$2,$3,'PQS',12)", [o.articulo, o.org, o.categoria])
  })
  o.equipo = await crearEquipo(o, 'EXT-00001')
  await sql(o, 'INSERT INTO tarjeta_qr (organizacion_id, equipo_id, codigo) VALUES ($1,$2,$3)', [o.org, o.equipo, o.codigo])
  return o
}

const sql = (o, texto, valores) => conOrganizacion(pool, o.org, async (c) => (await c.query(texto, valores)).rows)

async function crearEquipo(o, numero) {
  const id = randomUUID()
  await sql(o, 'INSERT INTO equipo (id, organizacion_id, articulo_id, numero) VALUES ($1,$2,$3,$4)', [id, o.org, o.articulo, numero])
  return id
}

async function registrar(o, equipo, tipo, cuando, extra = {}) {
  const id = extra.id ?? randomUUID()
  await sql(o, `INSERT INTO evento (id, organizacion_id, equipo_id, tipo, ocurrido_en, usuario_id, planta_id, anula_id)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (id) DO NOTHING`,
    [id, o.org, equipo, tipo, cuando, o.usuario, o.planta, extra.anula ?? null])
  return id
}

const equipo = async (o, id) => (await sql(o, `SELECT estado, ultimo_mantenimiento::text AS ultimo,
  proximo_mantenimiento::text AS proximo FROM equipo WHERE id = $1`, [id]))[0]
const abiertas = async (o, id) => (await sql(o,
  'SELECT tipo FROM alerta WHERE equipo_id = $1 AND cerrada_en IS NULL ORDER BY tipo', [id])).map((r) => r.tipo)

before(async () => {
  if (omitir) return
  pool = crearPool(url)
  A = await crearOrganizacion()
  B = await crearOrganizacion()
})
after(() => pool?.end())

test('cada organización ve solo lo suyo', { skip: omitir }, async () => {
  assert.deepEqual((await sql(A, 'SELECT organizacion_id FROM equipo WHERE organizacion_id = $1', [B.org])), [])
  assert.equal((await sql(A, 'SELECT id FROM equipo')).length >= 1, true)
  assert.equal((await pool.query('SELECT 1 FROM equipo')).rowCount, 0)
})

test('no se puede apuntar a datos de otra organización', { skip: omitir }, async () => {
  await assert.rejects(registrar(A, B.equipo, 'uso', '2026-01-01'), /foreign key/)
  await assert.rejects(sql(A, "INSERT INTO empresa (organizacion_id, nombre) VALUES ($1,'x')", [B.org]), /row-level security/)
})

test('instalar fija estado, fechas y planta; inspeccionar no mueve la fecha', { skip: omitir }, async () => {
  const id = await crearEquipo(A, 'EXT-00010')
  await registrar(A, id, 'instalacion', '2026-03-10T12:00:00-04:00')
  await registrar(A, id, 'inspeccion', '2026-06-10T12:00:00-04:00')
  assert.deepEqual(await equipo(A, id), { estado: 'operativo', ultimo: '2026-03-10', proximo: '2027-03-10' })
})

test('la fecha es la de República Dominicana, no la UTC', { skip: omitir }, async () => {
  const id = await crearEquipo(A, 'EXT-00011')
  await registrar(A, id, 'instalacion', '2026-03-11T01:00:00Z')
  assert.equal((await equipo(A, id)).ultimo, '2026-03-10')
})

test('un registro atrasado cae en su lugar', { skip: omitir }, async () => {
  const id = await crearEquipo(A, 'EXT-00012')
  await registrar(A, id, 'instalacion', '2026-01-01T12:00Z')
  await registrar(A, id, 'recarga', '2026-05-02T12:00Z')
  await registrar(A, id, 'uso', '2026-05-01T12:00Z') // llega después, ocurrió antes
  assert.equal((await equipo(A, id)).estado, 'operativo')
  assert.deepEqual(await abiertas(A, id), [])
})

test('un envío repetido no duplica', { skip: omitir }, async () => {
  const id = await crearEquipo(A, 'EXT-00013')
  const evento = randomUUID()
  await registrar(A, id, 'uso', '2026-02-01', { id: evento })
  await registrar(A, id, 'uso', '2026-02-01', { id: evento })
  assert.equal((await sql(A, 'SELECT 1 FROM evento WHERE equipo_id = $1', [id])).length, 1)
  assert.deepEqual(await abiertas(A, id), ['uso'])
})

test('uso y falla alertan; recargar en el taller no lo devuelve a operativo', { skip: omitir }, async () => {
  const id = await crearEquipo(A, 'EXT-00014')
  await registrar(A, id, 'falla', '2026-02-01')
  assert.deepEqual(await abiertas(A, id), ['falla'])
  await registrar(A, id, 'retiro', '2026-02-02')
  await registrar(A, id, 'recarga', '2026-02-03')
  assert.equal((await equipo(A, id)).estado, 'en_servicio')
  assert.deepEqual(await abiertas(A, id), [])
  await registrar(A, id, 'instalacion', '2026-02-04')
  assert.equal((await equipo(A, id)).estado, 'operativo')
})

test('un error se corrige anulando, y de baja es definitivo', { skip: omitir }, async () => {
  const id = await crearEquipo(A, 'EXT-00015')
  await registrar(A, id, 'instalacion', '2026-01-01')
  const error = await registrar(A, id, 'uso', '2026-02-01')
  await registrar(A, id, 'anulacion', '2026-02-02', { anula: error })
  assert.equal((await equipo(A, id)).estado, 'operativo')
  assert.deepEqual(await abiertas(A, id), [])
  await registrar(A, id, 'baja', '2026-03-01')
  await registrar(A, id, 'recarga', '2026-04-01')
  assert.equal((await equipo(A, id)).estado, 'de_baja')
})

test('dos envíos a la vez del mismo equipo dan el estado correcto', { skip: omitir }, async () => {
  const id = await crearEquipo(A, 'EXT-00016')
  await Promise.all(Array.from({ length: 8 }, (_, i) =>
    registrar(A, id, i === 7 ? 'uso' : 'inspeccion', `2026-02-0${i + 1}`)))
  assert.equal((await equipo(A, id)).estado, 'utilizado')
})

test('vencimientos: por vencer a 30 días, luego vencido, sin duplicar', { skip: omitir }, async () => {
  const id = await crearEquipo(A, 'EXT-00017')
  await registrar(A, id, 'instalacion', '2026-01-15T12:00Z')
  const revisar = (f) => sql(A, 'SELECT revisar_vencimientos($1)', [f])
  await revisar('2026-12-15')
  assert.deepEqual(await abiertas(A, id), [])
  await revisar('2026-12-16')
  await revisar('2026-12-16')
  assert.deepEqual(await abiertas(A, id), ['por_vencer'])
  await revisar('2027-01-16')
  assert.deepEqual(await abiertas(A, id), ['vencido'])
  await registrar(A, id, 'mantenimiento', '2027-01-17')
  assert.deepEqual(await abiertas(A, id), [])
})

test('un reporte alerta sin cambiar el estado y el correo no se procesa dos veces', { skip: omitir }, async () => {
  const antes = await equipo(B, B.equipo)
  const insertar = () => sql(B, `INSERT INTO reporte (organizacion_id, equipo_id, origen, mensaje, mensaje_id)
    VALUES ($1,$2,'correo','sin presión','m-1') ON CONFLICT (organizacion_id, mensaje_id) DO NOTHING`, [B.org, B.equipo])
  await insertar()
  await insertar()
  assert.deepEqual(await abiertas(B, B.equipo), ['reporte'])
  assert.deepEqual(await equipo(B, B.equipo), antes)
})

test('la ficha pública responde sin sesión, sin datos del cliente y solo con tarjeta activa', { skip: omitir }, async () => {
  const leer = async () => (await pool.query('SELECT * FROM ficha_publica($1)', [A.codigo])).rows
  const [ficha] = await leer()
  assert.deepEqual(Object.keys(ficha).sort(), ['articulo', 'categoria', 'datos', 'estado', 'instalado', 'numero',
    'proximo_mantenimiento', 'ultima_revision', 'ultimo_mantenimiento', 'vencido'])
  assert.equal(ficha.numero, 'EXT-00001')
  await sql(A, 'UPDATE tarjeta_qr SET activa = false WHERE codigo = $1', [A.codigo])
  assert.deepEqual(await leer(), [])
})

test('la API no puede tocar el historial ni los campos calculados', { skip: omitir }, async () => {
  for (const texto of ['UPDATE evento SET nota = $1', 'UPDATE equipo SET estado = $1']) {
    await assert.rejects(sql(A, texto, ['x']), /permission denied/)
  }
  await assert.rejects(sql(A, 'DELETE FROM evento', []), /permission denied/)
  await assert.rejects(sql(A, 'CREATE TABLE public.intrusa (x int)', []), /permission denied/)
  await assert.rejects(sql(A, 'SELECT recalcular_equipo($1)', [A.equipo]), /permission denied/)
})

test('el panel solo entrega datos de la organización de la sesión', { skip: omitir }, async () => {
  const app = await crearApp({ pool, sesion: async () => ({ organizacionId: B.org }) })
  const equipos = (await app.inject('/panel/equipos')).json()
  assert.deepEqual(equipos.map((e) => e.id), [B.equipo])
  assert.equal((await app.inject(`/panel/equipos/${A.equipo}`)).statusCode, 404)
  assert.equal((await app.inject('/panel/equipos/no-es-uuid')).statusCode, 404)
  assert.equal((await app.inject('/panel/resumen')).json().equipos, 1)
  assert.equal((await app.inject('/panel/reportes')).statusCode, 200)
})

test('los clientes se cuentan por organización y no se ven los de otra', { skip: omitir }, async () => {
  const app = await crearApp({ pool, sesion: async () => ({ organizacionId: B.org }) })
  await registrar(B, B.equipo, 'despacho', '2026-01-01')
  const clientes = (await app.inject('/panel/clientes')).json()
  assert.deepEqual(clientes.map((c) => [c.id, c.plantas, c.equipos]), [[B.empresa, 1, 1]])
  assert.equal((await app.inject(`/panel/clientes/${B.empresa}`)).json().lista.length, 1)
  assert.equal((await app.inject(`/panel/clientes/${A.empresa}`)).statusCode, 404)
})

test('organigrama: un solo enlace, jefe de la misma empresa y sin verlo otra organización', { skip: omitir }, async () => {
  const otra = randomUUID()
  await sql(A, "INSERT INTO empresa (id, organizacion_id, nombre) VALUES ($1,$2,'Otra')", [otra, A.org])
  const crear = async (empresa, jefe, enlace) => (await sql(A, `INSERT INTO contacto
    (organizacion_id, empresa_id, superior_id, nombre, cargo, enlace) VALUES ($1,$2,$3,'P','C',$4) RETURNING id`,
    [A.org, empresa, jefe, enlace]))[0].id
  const jefe = await crear(A.empresa, null, true)
  await assert.rejects(crear(A.empresa, null, true), /un_enlace/)
  await assert.rejects(crear(otra, jefe, false), /foreign key/)
  assert.deepEqual(await sql(B, 'SELECT id FROM contacto'), [])
})

test('la ubicación de una sede: solo la propia, con datos válidos y desde un origen permitido', { skip: omitir }, async () => {
  const app = await crearApp({ pool, origenes: ['http://localhost:3000'], sesion: async () => ({ organizacionId: A.org }) })
  const guardar = async (planta, payload, origin = 'http://localhost:3000') => (await app.inject(
    { method: 'POST', url: `/panel/plantas/${planta}/ubicacion`, payload, headers: { origin } })).statusCode
  const punto = { latitud: 18.4719, longitud: -69.9312 }
  assert.equal(await guardar(A.planta, punto), 200)
  assert.equal(await guardar(B.planta, punto), 404)
  assert.equal(await guardar(A.planta, { latitud: 95, longitud: 0 }), 400)
  assert.equal(await guardar(A.planta, punto, 'http://atacante.ejemplo.com'), 403)
  assert.deepEqual(await sql(A, 'SELECT latitud::float, longitud::float FROM planta WHERE id = $1', [A.planta]), [punto])
  assert.deepEqual(await sql(B, 'SELECT latitud FROM planta WHERE id = $1', [B.planta]), [{ latitud: null }])
})

test('el inventario da la ubicación y la última revisión, sin contar lo anulado', { skip: omitir }, async () => {
  const id = await crearEquipo(A, 'EXT-00030')
  await registrar(A, id, 'instalacion', '2026-01-01T12:00Z')
  await registrar(A, id, 'inspeccion', '2026-03-01T12:00Z')
  const error = await registrar(A, id, 'inspeccion', '2026-04-01T12:00Z')
  await registrar(A, id, 'anulacion', '2026-04-02T12:00Z', { anula: error })
  await sql(A, `INSERT INTO evento (id, organizacion_id, equipo_id, tipo, ocurrido_en, usuario_id, datos)
    VALUES ($1,$2,$3,'instalacion','2026-02-01',$4,'{"ubicacion":"Pasillo A"}')`, [randomUUID(), A.org, id, A.usuario])
  const app = await crearApp({ pool, sesion: async () => ({ organizacionId: A.org }) })
  const equipo = (await app.inject(`/panel/equipos/${id}`)).json()
  assert.equal(equipo.ubicacion, 'Pasillo A')
  assert.equal(equipo.ultima_revision, '2026-03-01T12:00:00.000Z')
})

test('registrar desde el panel: inspección y uso, sin duplicar ni cruzar organizaciones', { skip: omitir }, async () => {
  const id = await crearEquipo(A, 'EXT-00040')
  await registrar(A, id, 'instalacion', '2026-01-01T12:00Z')
  const app = await crearApp({ pool, sesion: async () => ({ organizacionId: A.org }) })
  const enviar = (equipoId, payload) => app.inject({ method: 'POST', url: `/panel/equipos/${equipoId}/eventos`, payload })
  const base = { tipo: 'inspeccion', ocurrido_en: '2026-06-01T12:00:00Z', usuario_id: A.usuario }

  assert.equal((await enviar(id, { ...base, id: randomUUID() })).statusCode, 200)
  assert.equal((await equipo(A, id)).proximo, '2027-01-01')

  const uso = { ...base, id: randomUUID(), tipo: 'uso', datos: { motivo: 'Cortocircuito', efectivo: 'si', desperfecto: false } }
  assert.equal((await enviar(B.equipo, uso)).statusCode, 404)
  assert.equal((await enviar(id, { ...uso, datos: undefined })).statusCode, 400)
  assert.equal((await enviar(id, { ...uso, datos: { ...uso.datos, desperfecto: true } })).statusCode, 400)
  assert.equal((await enviar(id, { ...uso, ocurrido_en: '2999-01-01T00:00:00Z' })).statusCode, 400)
  assert.equal((await enviar(id, { ...uso, usuario_id: B.usuario })).statusCode, 400)
  assert.deepEqual((await enviar(id, uso)).json(), { estado: 'utilizado' })
  assert.deepEqual((await enviar(id, uso)).json(), { estado: 'utilizado' })
  assert.equal((await enviar(id, { ...uso, id: randomUUID() })).statusCode, 409)
  assert.equal((await enviar(id, { ...base, id: randomUUID() })).statusCode, 409)
  assert.equal((await sql(A, 'SELECT 1 FROM evento WHERE equipo_id = $1', [id])).length, 3)
  assert.deepEqual(await abiertas(A, id), ['uso'])
})

test('recargar desde el panel cierra la alerta de uso y mueve la fecha', { skip: omitir }, async () => {
  const id = await crearEquipo(A, 'EXT-00041')
  await registrar(A, id, 'instalacion', '2025-01-01T12:00Z')
  await registrar(A, id, 'uso', '2025-02-01T12:00Z')
  await sql(A, "SELECT revisar_vencimientos('2026-03-01')")
  assert.deepEqual(await abiertas(A, id), ['uso', 'vencido'])
  const app = await crearApp({ pool, sesion: async () => ({ organizacionId: A.org }) })
  const respuesta = await app.inject({ method: 'POST', url: `/panel/equipos/${id}/eventos`,
    payload: { id: randomUUID(), tipo: 'recarga', ocurrido_en: '2026-03-02T12:00:00Z', usuario_id: A.usuario } })
  assert.deepEqual(respuesta.json(), { estado: 'operativo' })
  assert.deepEqual(await abiertas(A, id), [])
  assert.equal((await equipo(A, id)).proximo, '2027-03-02')
})

test('un equipo sin revisión en un mes queda pendiente de inspección hasta que se revisa', { skip: omitir }, async () => {
  const id = await crearEquipo(A, 'EXT-00050')
  const hace = (dias) => new Date(Date.now() - dias * 86_400_000).toISOString()
  await registrar(A, id, 'instalacion', hace(70))
  const app = await crearApp({ pool, sesion: async () => ({ organizacionId: A.org }) })
  const leer = async () => (await app.inject(`/panel/equipos/${id}`)).json()
  const pendientes = async () => (await app.inject('/panel/resumen')).json().alertas_abiertas
    .filter((a) => a.equipo_id === id).map((a) => a.tipo)

  assert.equal((await leer()).inspeccion_pendiente, true)
  assert.deepEqual(await pendientes(), ['inspeccion'])
  await registrar(A, id, 'inspeccion', hace(1))
  assert.equal((await leer()).inspeccion_pendiente, false)
  assert.deepEqual(await pendientes(), [])
})

test('avisos: reglas por organización, sin duplicar al guardar dos veces', { skip: omitir }, async () => {
  const entrar = (o) => crearApp({ pool, sesion: async () => ({ organizacionId: o.org }) })
  const app = await entrar(A), otra = await entrar(B)
  const id = await crearEquipo(A, 'EXT-00090')
  await registrar(A, id, 'instalacion', new Date(Date.now() - 86_400_000).toISOString())
  await registrar(A, id, 'uso', new Date().toISOString())
  const reglas = { eventos: ['uso'], correos_cepasi: ['avisos@ejemplo.com'], al_enlace: true }
  const guardar = (payload) => app.inject({ method: 'POST', url: '/panel/avisos/reglas', payload })
  assert.equal((await guardar(reglas)).statusCode, 200)
  assert.equal((await guardar(reglas)).statusCode, 200)
  assert.equal((await guardar({ ...reglas, correos_cepasi: ['no-es-correo'] })).statusCode, 400)
  assert.equal((await guardar({ ...reglas, eventos: ['otro'] })).statusCode, 400)
  const mio = (await app.inject('/panel/avisos')).json()
  assert.deepEqual(mio.reglas, reglas)
  assert.ok(mio.avisos.every((a) => a.tipo === 'uso'))
  assert.ok(mio.avisos.some((a) => a.asunto.includes('EXT-00090')))
  const ajeno = (await otra.inject('/panel/avisos')).json()
  assert.deepEqual(ajeno.reglas.correos_cepasi, [])
  assert.ok(!ajeno.avisos.some((a) => a.asunto.includes('EXT-00090')))
})

test('planos: cada organización ve solo sus sedes y sus equipos', { skip: omitir }, async () => {
  const app = await crearApp({ pool, sesion: async () => ({ organizacionId: A.org }) })
  const sedes = (await app.inject('/panel/sedes')).json()
  assert.deepEqual(sedes.map((s) => s.id), [A.planta])
  assert.equal((await app.inject(`/panel/sedes/${A.planta}/equipos`)).statusCode, 200)
  assert.equal((await app.inject(`/panel/sedes/${B.planta}/equipos`)).statusCode, 404)
  assert.equal((await app.inject('/panel/sedes/no-es-uuid/equipos')).statusCode, 404)
})

test('tarjetas: una activa por equipo, sin repetir códigos ni cruzar organizaciones', { skip: omitir }, async () => {
  const app = await crearApp({ pool, sesion: async () => ({ organizacionId: A.org }) })
  const id = await crearEquipo(A, 'EXT-00091')
  const emitir = (payload) => app.inject({ method: 'POST', url: '/panel/tarjetas', payload })
  const activas = async () => (await sql(A, 'SELECT codigo FROM tarjeta_qr WHERE equipo_id = $1 AND activa', [id])).map((r) => r.codigo)
  const primera = { id: randomUUID(), equipo_id: id }
  const { codigo } = (await emitir(primera)).json()
  assert.equal((await emitir(primera)).json().codigo, codigo)
  assert.deepEqual(await activas(), [codigo])
  // Un código de otra organización no se puede tomar, y la tarjeta actual sigue activa.
  assert.equal((await emitir({ id: randomUUID(), equipo_id: id, codigo: B.codigo })).statusCode, 409)
  assert.deepEqual(await activas(), [codigo])
  assert.equal((await emitir({ id: randomUUID(), equipo_id: B.equipo })).statusCode, 404)
  assert.equal((await emitir({ id: randomUUID(), equipo_id: id, codigo: 'corto' })).statusCode, 400)

  const impresa = randomBytes(6).toString('hex').toUpperCase()
  await emitir({ id: randomUUID(), equipo_id: id, codigo: impresa, nota: 'Reemplazo' })
  assert.deepEqual(await activas(), [impresa])
  assert.equal((await app.inject(`/ficha/${codigo}`)).statusCode, 404)
  assert.equal((await app.inject(`/ficha/${impresa}`)).statusCode, 200)

  const editar = (tarjeta, activa) => app.inject({ method: 'POST', url: `/panel/tarjetas/${tarjeta}`, payload: { activa, nota: '' } })
  assert.equal((await editar(primera.id, true)).statusCode, 200)
  assert.deepEqual(await activas(), [codigo])
  const [ajena] = await sql(B, 'SELECT id FROM tarjeta_qr WHERE codigo = $1', [B.codigo])
  assert.equal((await editar(ajena.id, false)).statusCode, 404)
})

test('reporte desde el QR: queda por confirmar, sin duplicar y sin cambiar el estado', { skip: omitir }, async () => {
  const app = await crearApp({ pool, sesion: async () => ({ organizacionId: B.org }) })
  const reporte = { id: randomUUID(), tipo: 'averia', mensaje: 'Manguera rota' }
  const enviar = (codigo, payload) => app.inject({ method: 'POST', url: `/ficha/${codigo}/reporte`, payload })
  const antes = (await equipo(B, B.equipo)).estado
  assert.equal((await enviar(B.codigo, reporte)).statusCode, 200)
  assert.equal((await enviar(B.codigo, reporte)).statusCode, 200)
  assert.equal((await enviar('NOEXISTE1', reporte)).statusCode, 404)
  const lista = (await app.inject('/panel/reportes')).json().filter((r) => r.mensaje === 'Está averiado: Manguera rota')
  assert.equal(lista.length, 1)
  assert.equal((await equipo(B, B.equipo)).estado, antes)
  const resolver = () => app.inject({ method: 'POST', url: `/panel/reportes/${lista[0].id}`, payload: { estado: 'confirmado' } })
  assert.equal((await resolver()).statusCode, 200)
  assert.equal((await resolver()).statusCode, 404)
  assert.equal((await sql(B, 'SELECT 1 FROM alerta WHERE reporte_id = $1 AND cerrada_en IS NULL', [lista[0].id])).length, 0)
})

test('préstamo: sale el averiado, queda otro en su sitio y luego se devuelve', { skip: omitir }, async () => {
  const app = await crearApp({ pool, sesion: async () => ({ organizacionId: A.org }) })
  const malo = await crearEquipo(A, 'EXT-00092'), libre = await crearEquipo(A, 'EXT-00093')
  await registrar(A, malo, 'instalacion', '2026-03-01T12:00:00-04:00')
  await registrar(A, malo, 'falla', '2026-04-01T12:00:00-04:00')
  const cuerpo = { id: randomUUID(), ocurrido_en: new Date(Date.now() - 60_000).toISOString(), usuario_id: A.usuario, nota: 'No se pudo reparar en el taller móvil', reemplazo: 'prestamo', reemplazo_id: libre }
  const retirar = (id, payload) => app.inject({ method: 'POST', url: `/panel/equipos/${id}/retiro`, payload })
  assert.equal((await retirar(malo, { ...cuerpo, reemplazo_id: B.equipo })).statusCode, 409)
  assert.equal((await equipo(A, malo)).estado, 'con_falla')
  assert.equal((await retirar(malo, cuerpo)).statusCode, 200)
  assert.equal((await retirar(malo, cuerpo)).statusCode, 200)
  assert.equal((await equipo(A, malo)).estado, 'en_servicio')
  assert.equal((await equipo(A, libre)).estado, 'operativo')
  assert.equal((await app.inject(`/panel/equipos/${malo}`)).json().dejado.id, libre)
  const devolver = await app.inject({ method: 'POST', url: `/panel/equipos/${malo}/devolucion`,
    payload: { id: randomUUID(), ocurrido_en: new Date().toISOString(), usuario_id: A.usuario } })
  assert.equal(devolver.statusCode, 200)
  assert.equal((await equipo(A, malo)).estado, 'operativo')
  const vuelto = (await app.inject(`/panel/equipos/${libre}`)).json()
  assert.deepEqual([vuelto.estado, vuelto.planta], ['en_servicio', null])
  assert.ok(vuelto.libres.some((e) => e.id === libre))
})

test('incidentes: todo reporte queda en la ficha, no se reescribe y ninguno se pierde en silencio', { skip: omitir }, async () => {
  const app = await crearApp({ pool, maximoPorMinuto: 1000, sesion: async () => ({ organizacionId: A.org }) })
  const id = await crearEquipo(A, 'EXT-00094')
  const codigo = randomBytes(6).toString('hex').toUpperCase()
  await sql(A, 'INSERT INTO tarjeta_qr (organizacion_id, equipo_id, codigo) VALUES ($1,$2,$3)', [A.org, id, codigo])
  const reportar = (cuerpo) => sql(A, 'SELECT reportar_publico($1, $2, $3, $4) AS ok', [codigo, 'Se usó', 'Persona 809-000-0000', cuerpo]).then((r) => r[0].ok)
  for (let i = 0; i < 10; i++) assert.equal(await reportar(`i-${i}`), true)
  assert.equal(await reportar('i-11'), null)
  assert.equal(await reportar('i-0'), true)
  const { reportes } = (await app.inject(`/panel/equipos/${id}`)).json()
  assert.equal(reportes.length, 10)
  assert.equal(reportes[0].contacto, 'Persona 809-000-0000')
  await assert.rejects(sql(A, "UPDATE reporte SET mensaje = 'otro' WHERE equipo_id = $1", [id]), /permission denied/)
  await assert.rejects(sql(A, 'DELETE FROM reporte WHERE equipo_id = $1', [id]), /permission denied/)
})

test('el reporte guarda cuándo pasó y no acepta una fecha futura', { skip: omitir }, async () => {
  const app = await crearApp({ pool, sesion: async () => ({ organizacionId: B.org }) })
  const enviar = (ocurrido_en, mensaje) => app.inject({ method: 'POST', url: `/ficha/${B.codigo}/reporte`,
    payload: { id: randomUUID(), tipo: 'otro', mensaje, ocurrido_en } })
  assert.equal((await enviar('2026-03-05T14:30:00.000Z', 'con fecha')).statusCode, 200)
  assert.equal((await enviar(new Date(Date.now() + 3_600_000).toISOString(), 'futuro')).statusCode, 400)
  const lista = (await app.inject('/panel/reportes')).json()
  assert.equal(lista.find((r) => r.mensaje === 'Otro incidente: con fecha').ocurrido_en, '2026-03-05T14:30:00.000Z')
  assert.ok(!lista.some((r) => r.mensaje === 'Otro incidente: futuro'))
})

test('un incidente reportado crea una alerta urgente que sale de primera', { skip: omitir }, async () => {
  const o = await crearOrganizacion()
  await registrar(o, o.equipo, 'instalacion', '2026-03-01T12:00:00-04:00')
  const otro = await crearEquipo(o, 'EXT-00002')
  await registrar(o, otro, 'instalacion', '2026-03-01T12:00:00-04:00')
  await registrar(o, otro, 'uso', '2026-04-01T12:00:00-04:00')
  await sql(o, "SELECT reportar_publico($1, 'Se usó', NULL, 'urgente-1')", [o.codigo])
  const app = await crearApp({ pool, sesion: async () => ({ organizacionId: o.org }) })
  const [primera] = (await app.inject('/panel/resumen')).json().alertas_abiertas
  assert.deepEqual([primera.tipo, primera.urgente, primera.equipo_id], ['reporte', true, o.equipo])
})

test('alta de clientes: revisa sin escribir, no duplica ni pisa, y la llave de API es de una organización', { skip: omitir }, async () => {
  const app = await crearApp({ pool, sesion: async () => ({ organizacionId: A.org }) })
  const importar = async (clientes, simular) => (await app.inject({ method: 'POST', url: '/panel/clientes/importar', payload: { clientes, simular } })).json()
  const cuantos = async (o) => (await sql(o, 'SELECT count(*)::int AS n FROM empresa'))[0].n
  const antes = await cuantos(A)
  const filas = [{ nombre: 'Nueva SRL', sede: 'Norte', contacto_nombre: 'Persona' }, { nombre: 'nueva srl', sede: 'Sur' }, { nombre: '' }, { nombre: 'Otra', correo: 'mal' }]
  assert.deepEqual((await importar(filas, true)).map((r) => r.estado), ['nuevo', 'sede', 'error', 'error'])
  assert.equal(await cuantos(A), antes)
  await importar(filas, false)
  assert.equal(await cuantos(A), antes + 1)
  assert.deepEqual((await importar(filas, false)).map((r) => r.estado), ['repetido', 'repetido', 'error', 'error'])

  const llave = (await app.inject({ method: 'POST', url: '/panel/integracion', payload: { revocar: false } })).json().clave
  const enviar = (clave) => app.inject({ method: 'POST', url: '/integracion/clientes', headers: { 'x-clave': clave }, payload: { clientes: [{ nombre: 'Por API' }] } })
  const deB = await cuantos(B)
  assert.equal((await enviar(llave)).statusCode, 200)
  assert.equal((await enviar('cep_falsa')).statusCode, 401)
  assert.equal(await cuantos(A), antes + 2)
  assert.equal(await cuantos(B), deB)
  await app.inject({ method: 'POST', url: '/panel/integracion', payload: { revocar: true } })
  assert.equal((await enviar(llave)).statusCode, 401)
})

test('alta de extintores: revisa sin escribir, instala con fechas, no repite números ni cruza organizaciones', { skip: omitir }, async () => {
  const o = await crearOrganizacion()
  await sql(o, "UPDATE empresa SET nombre = 'Cliente Uno' WHERE organizacion_id = $1", [o.org])
  const [{ cliente, sede, tipo }] = await sql(o, `SELECT e.nombre AS cliente, p.nombre AS sede, a.nombre AS tipo
    FROM planta p JOIN empresa e ON e.id = p.empresa_id, articulo a LIMIT 1`)
  const app = await crearApp({ pool, sesion: async () => ({ organizacionId: o.org }) })
  const alta = async (equipos, simular, tecnico = o.usuario) =>
    app.inject({ method: 'POST', url: '/panel/equipos/importar', payload: { equipos, tecnico, simular, auto_numero: true } })
  const cuantos = async () => (await sql(o, 'SELECT count(*)::int AS n FROM equipo'))[0].n
  const antes = await cuantos()
  const base = { articulo: tipo.toUpperCase(), cliente, sede, instalado: '15/03/2024' }
  const equipos = [{ ...base, numero: '50' }, { ...base }, { ...base, numero: 'EXT-00050' }, { ...base, instalado: '31/02/2026' },
    { ...base, cliente: 'Nadie' }, { articulo: tipo }]
  const estados = ['nuevo', 'nuevo', 'repetido', 'error', 'error', 'nuevo']
  assert.deepEqual((await alta(equipos, true)).json().map((r) => r.estado), estados)
  assert.equal(await cuantos(), antes)
  const hechos = (await alta(equipos, false)).json()
  assert.deepEqual(hechos.map((r) => r.estado), estados)
  assert.equal(await cuantos(), antes + 3)
  const [uno] = await sql(o, `SELECT q.estado, q.proximo_mantenimiento IS NOT NULL AS con_fecha,
    (SELECT count(*)::int FROM tarjeta_qr t WHERE t.equipo_id = q.id) AS tarjetas,
    EXISTS (SELECT 1 FROM alerta a WHERE a.equipo_id = q.id AND a.tipo = 'vencido') AS vencido FROM equipo q WHERE numero = 'EXT-00050'`)
  assert.deepEqual(uno, { estado: 'operativo', con_fecha: true, tarjetas: 1, vencido: true })
  assert.equal((await alta([{ ...base, numero: '50' }], false)).json()[0].estado, 'repetido')
  assert.equal((await alta([base], false, A.usuario)).statusCode, 400)
})

test('el técnico entra con ficha y PIN: bloqueo, permisos, firma propia y sin cruzar organizaciones', { skip: omitir }, async () => {
  const o = await crearOrganizacion()
  const otro = randomUUID()
  await sql(o, "INSERT INTO usuario (id, organizacion_id, ficha, nombre, rol) VALUES ($1,$2,'T2','Otra','tecnico')", [otro, o.org])
  const equipoId = await crearEquipo(o, 'EXT-00700')
  await registrar(o, equipoId, 'instalacion', '2026-01-10T12:00:00-04:00')
  let oficina = true
  const app = await crearApp({ pool, organizacionCampo: o.org, sesion: async () => (oficina ? { organizacionId: o.org } : null) })
  const darPin = async (id) => app.inject({ method: 'POST', url: `/panel/tecnicos/${id}/pin` })
  const { pin } = (await darPin(o.usuario)).json()
  assert.match(pin, /^[0-9]{6}$/)
  assert.equal((await darPin(A.usuario)).statusCode, 404)
  const [{ pin_hash: guardado }] = await sql(o, 'SELECT pin_hash FROM usuario WHERE id = $1', [o.usuario])
  assert.ok(!guardado.includes(pin))
  oficina = false

  const entrar = (ficha, clave) => app.inject({ method: 'POST', url: '/campo/entrar', payload: { ficha, pin: clave } })
  const malo = pin === '000000' ? '000001' : '000000'
  assert.equal((await entrar('T9', pin)).statusCode, 401)
  assert.equal((await entrar('T2', pin)).statusCode, 401)
  const bien = await entrar('t1', pin)
  assert.equal(bien.statusCode, 200)
  const { token } = bien.json()
  const con = (method, url, payload, t = token) => app.inject({ method, url, payload, headers: { 'x-campo': t } })

  assert.equal((await con('GET', '/panel/equipos')).statusCode, 200)
  assert.equal((await con('GET', `/panel/equipos/${equipoId}`)).statusCode, 200)
  assert.equal((await con('GET', '/panel/clientes')).statusCode, 403)
  assert.equal((await con('POST', `/panel/tecnicos/${o.usuario}/pin`)).statusCode, 403)
  const evento = (usuario, tipo = 'inspeccion') => ({ id: randomUUID(), tipo, ocurrido_en: new Date().toISOString(), usuario_id: usuario })
  const url = `/panel/equipos/${equipoId}/eventos`
  assert.equal((await con('POST', url, evento(otro))).statusCode, 403)
  assert.equal((await con('POST', url, evento(o.usuario, 'mantenimiento'))).statusCode, 403)
  const repetido = evento(o.usuario)
  assert.equal((await con('POST', url, repetido)).statusCode, 200)
  assert.equal((await con('POST', url, repetido)).statusCode, 200)
  assert.equal((await sql(o, 'SELECT count(*)::int AS n FROM evento WHERE id = $1', [repetido.id]))[0].n, 1)

  // Una sesión que no vale no cae a la de oficina.
  oficina = true
  assert.equal((await con('GET', '/panel/equipos', undefined, 'campo_falsa')).statusCode, 401)
  oficina = false

  assert.equal((await con('POST', '/campo/salir')).statusCode, 200)
  assert.equal((await con('GET', '/panel/equipos')).statusCode, 401)

  // Un PIN nuevo cierra las sesiones abiertas.
  const otra = (await entrar('T1', pin)).json().token
  oficina = true
  const nuevo = (await darPin(o.usuario)).json().pin
  oficina = false
  assert.equal((await con('GET', '/panel/equipos', undefined, otra)).statusCode, 401)

  const mal = nuevo === '000000' ? '000001' : '000000'
  for (let i = 0; i < 5; i++) assert.equal((await entrar('T1', mal)).statusCode, 401)
  assert.equal((await entrar('T1', nuevo)).statusCode, 401, 'bloqueado aunque el PIN sea correcto')
  await sql(o, "UPDATE usuario SET pin_bloqueado_hasta = now() - interval '1 second' WHERE id = $1", [o.usuario])
  assert.equal((await entrar('T1', nuevo)).statusCode, 200)

  // Un PIN de prueba de 4 cifras, puesto a mano, entra las veces que haga falta.
  await sql(o, 'UPDATE usuario SET pin_hash = $2 WHERE id = $1', [o.usuario, await cifrarPin('4821')])
  assert.equal((await entrar('T1', '4821')).statusCode, 200)
  assert.equal((await entrar('T1', '4821')).statusCode, 200)
})

test('la oficina crea un técnico, que entra con su PIN; la ficha no se repite ni se cruza de organización', { skip: omitir }, async () => {
  const o = await crearOrganizacion()
  const otra = await crearOrganizacion()
  const app = (org) => crearApp({ pool, organizacionCampo: org, sesion: async () => ({ organizacionId: org }) })
  const una = await app(o.org)
  const crear = (a, payload, headers) => a.inject({ method: 'POST', url: '/panel/tecnicos', payload, headers })
  const nuevo = { ficha: 'T-205', nombre: 'Persona de prueba', pin: '4821', cedula: '000-0000000-0', celular: 'cepasi', zonas: ['Zona Norte', ' '] }
  assert.equal((await crear(una, nuevo)).statusCode, 200)
  assert.equal((await crear(una, { ...nuevo, ficha: 't-205' })).statusCode, 409)
  assert.equal((await crear(await app(otra.org), nuevo)).statusCode, 200)
  assert.equal((await crear(una, { ...nuevo, ficha: 'T-206', pin: '12' })).statusCode, 400)
  assert.equal((await crear(una, { ...nuevo, ficha: 'T-206', foto: 'https://ejemplo.com/x.jpg' })).statusCode, 400)
  assert.equal((await crear(una, { ...nuevo, ficha: 'T-209', foto: 'data:image/jpeg;base64,/9j/4AAQ' })).statusCode, 200)
  const [fila] = await sql(o, "SELECT zonas, pin_hash FROM usuario WHERE ficha = 'T-205'")
  assert.deepEqual(fila.zonas, ['Zona Norte'])
  assert.ok(!fila.pin_hash.includes('4821'))
  const entrada = await una.inject({ method: 'POST', url: '/campo/entrar', payload: { ficha: 'T-205', pin: '4821' } })
  assert.equal(entrada.statusCode, 200)
  assert.equal((await crear(una, { ...nuevo, ficha: 'T-207' }, { 'x-campo': entrada.json().token })).statusCode, 403)
  assert.equal((await crear(una, { ...nuevo, ficha: 'T-208', activo: false })).statusCode, 200)
  assert.equal((await una.inject({ method: 'POST', url: '/campo/entrar', payload: { ficha: 'T-208', pin: '4821' } })).statusCode, 401)
})
