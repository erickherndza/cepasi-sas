'use client'
import { useEffect, useState } from 'react'

// Lo que el técnico lleva en el teléfono: el viaje descargado y la cola de registros, en IndexedDB.
// Regla: primero se guarda aquí y después se envía; nada sale de la cola sin que el servidor lo confirme.

const API = process.env.NEXT_PUBLIC_API_URL

export type Equipo = {
  id: string; numero: string; articulo: string; datos: { marca?: string }; estado: string | null
  proximo: string | null; vencido: boolean; planta: string | null; empresa: string | null; codigo: string | null
  plano_id: string | null; pos_x: number | null; pos_y: number | null; ubicacion: string | null
  ultima_revision: string | null; inspeccion_pendiente: boolean
}
export type Sede = { id: string; nombre: string; empresa: string; planos: { id: string; nombre: string; ruta: string }[] }
export type Alerta = { id: string; tipo: string; urgente: boolean; vence: string | null; numero: string | null; equipo_id: string | null; planta: string | null; mensaje: string | null }
export type Viaje = { descargado: string; equipos: Equipo[]; sedes: Sede[]; alertas: Alerta[] }
export type Tecnico = { id: string; ficha: string; nombre: string; token: string }
export type Evento = { id: string; tipo: 'inspeccion' | 'falla' | 'uso'; ocurrido_en: string; usuario_id: string; nota?: string; datos?: { motivo: string; efectivo: string; desperfecto: boolean } }
export type Registro = { id: string; equipoId: string; numero: string; evento: Evento; estado: 'pendiente' | 'enviado' | 'rechazado'; error?: string }

let base: Promise<IDBDatabase> | undefined
const abrir = () => (base ??= new Promise((listo, mal) => {
  const r = indexedDB.open('cepasi-campo', 1)
  r.onupgradeneeded = () => { r.result.createObjectStore('cola', { keyPath: 'id' }); r.result.createObjectStore('datos') }
  r.onsuccess = () => listo(r.result)
  r.onerror = () => mal(r.error)
}))

async function hacer<T>(almacen: 'cola' | 'datos', modo: IDBTransactionMode, accion: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const bd = await abrir()
  return new Promise((listo, mal) => {
    const t = bd.transaction(almacen, modo)
    const r = accion(t.objectStore(almacen))
    t.oncomplete = () => listo(r.result as T)
    t.onabort = t.onerror = () => mal(t.error)
  })
}

const avisar = () => dispatchEvent(new Event('cepasi-cambio'))
const leerViaje = () => hacer<Viaje | undefined>('datos', 'readonly', (s) => s.get('viaje'))
const leerCola = () => hacer<Registro[]>('cola', 'readonly', (s) => s.getAll())

async function pedir(ruta: string, cuerpo?: unknown) {
  const token = leerTecnico()?.token
  const r = await fetch(`${API}${ruta}`, {
    cache: 'no-store', signal: AbortSignal.timeout(15000),
    headers: { ...(token && { 'x-campo': token }), ...(cuerpo !== undefined && { 'content-type': 'application/json' }) },
    ...(cuerpo !== undefined && { method: 'POST', body: JSON.stringify(cuerpo) }),
  })
  // Sesión vencida o PIN nuevo: se vuelve a pedir la entrada. Lo que falta por enviar no se toca.
  // Un 401 que no viene de la API (la puerta de la demostración, una red con portal) no cierra nada.
  const deLaApi = r.headers.get('content-type')?.includes('json')
  if (r.status === 401 && deLaApi && token && leerTecnico()?.token === token) { guardarTecnico(null); avisar() }
  return r
}
async function traer<T>(ruta: string): Promise<T> {
  const r = await pedir(ruta)
  if (!r.ok) throw new Error(r.status === 401 ? 'No hay sesión con el servidor.' : `El servidor respondió ${r.status}.`)
  return r.json()
}

export async function entrar(ficha: string, pin: string) {
  const r = await fetch(`${API}/campo/entrar`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ficha, pin }), signal: AbortSignal.timeout(15000) })
  const cuerpo = await r.json().catch(() => null)
  if (!r.ok) throw new Error(cuerpo?.error ?? `El servidor respondió ${r.status}.`)
  guardarTecnico({ ...cuerpo.tecnico, token: cuerpo.token })
}
/** Cierra la sesión en el teléfono y, si hay señal, también en el servidor. */
export async function salir() {
  await pedir('/campo/salir', {}).catch(() => {})
  guardarTecnico(null)
}
export const codigoEnServidor = async (codigo: string) => {
  const r = await pedir(`/panel/codigo/${codigo}`)
  return r.ok ? ((await r.json()).equipo_id as string) : null
}
/** El equipo de una tarjeta, solo si en este navegador hay un técnico con sesión. Primero en lo descargado. */
export async function equipoDeTarjeta(codigo: string) {
  if (!leerTecnico()) return null
  const c = codigo.toUpperCase()
  const enViaje = (await leerViaje())?.equipos.find((e) => e.codigo === c)?.id
  if (enViaje) return enViaje
  const id = await codigoEnServidor(c)
  if (id) await descargar()
  return id
}
export const historial = async (id: string) => (await traer<{ historial: { id: string; tipo: string; ocurrido_en: string; nota: string | null; tecnico: string; anulado: boolean }[] }>(`/panel/equipos/${id}`)).historial

/** Aplica sobre el viaje lo que ya se registró y todavía no sale, para que la pantalla no mienta. */
function conPendientes(v: Viaje, cola: Registro[]): Viaje {
  const equipos = v.equipos.map((e) => cola.filter((r) => r.equipoId === e.id && r.estado === 'pendiente')
    .reduce((a, r) => r.evento.tipo === 'inspeccion'
      ? { ...a, inspeccion_pendiente: false, ultima_revision: r.evento.ocurrido_en }
      : { ...a, estado: r.evento.tipo === 'falla' ? 'con_falla' : 'utilizado', inspeccion_pendiente: false }, e))
  return { ...v, equipos }
}

export async function descargar() {
  const [equipos, sedes, resumen] = await Promise.all([
    traer<Equipo[]>('/panel/equipos'), traer<Sede[]>('/panel/sedes'), traer<{ alertas_abiertas: Alerta[] }>('/panel/resumen'),
  ])
  const viaje: Viaje = { descargado: new Date().toISOString(), equipos, sedes, alertas: resumen.alertas_abiertas }
  await hacer('datos', 'readwrite', (s) => s.put(viaje, 'viaje'))
  // Los dibujos de los planos se piden ahora para tenerlos sin señal.
  sedes.flatMap((s) => s.planos).forEach((p) => fetch(p.ruta).catch(() => {}))
  avisar()
}

let enviando: Promise<void> | undefined
/** Envía la cola en orden. Un reenvío usa el mismo id, así que no duplica. */
export function enviar() {
  return (enviando ??= (async () => {
    const yo = leerTecnico()?.id
    // Cada técnico envía lo suyo; lo de otro espera a que vuelva a entrar.
    const cola = (await leerCola()).filter((r) => r.estado !== 'enviado' && r.evento.usuario_id === yo).sort((a, b) => a.evento.ocurrido_en.localeCompare(b.evento.ocurrido_en))
    let salio = false
    for (const r of cola.filter((x) => x.estado === 'pendiente')) {
      let respuesta: Response
      try { respuesta = await pedir(`/panel/equipos/${r.equipoId}/eventos`, r.evento) } catch { break }
      if (respuesta.ok) { r.estado = 'enviado'; r.error = undefined; salio = true }
      else if (respuesta.status >= 400 && respuesta.status < 500 && ![401, 408, 429].includes(respuesta.status)) {
        r.estado = 'rechazado'
        r.error = (await respuesta.json().catch(() => null))?.error ?? `Error ${respuesta.status}`
      } else break
      await hacer('cola', 'readwrite', (s) => s.put(r))
      avisar()
    }
    if (salio) await descargar().catch(() => {})
  })().finally(() => { enviando = undefined; avisar() }))
}

/** Guarda en el teléfono y, si hay señal, envía. Si no se puede guardar, lanza el error para decírselo al técnico. */
export async function registrar(equipo: Equipo, evento: Omit<Evento, 'id' | 'ocurrido_en' | 'usuario_id'>) {
  const tecnico = leerTecnico()
  if (!tecnico) throw new Error('Vuelve a entrar.')
  const completo: Evento = { ...evento, id: crypto.randomUUID(), ocurrido_en: new Date().toISOString(), usuario_id: tecnico.id }
  await hacer('cola', 'readwrite', (s) => s.put({ id: completo.id, equipoId: equipo.id, numero: equipo.numero, evento: completo, estado: 'pendiente' } satisfies Registro))
  avisar()
  enviar().catch(() => {})
}

export const descartar = async (id: string) => { await hacer('cola', 'readwrite', (s) => s.delete(id)); avisar() }

export const leerTecnico = (): Tecnico | null => {
  try {
    const t = JSON.parse(localStorage.getItem('cepasi-tecnico') ?? 'null')
    return t?.token ? t : null
  } catch { return null }
}
export const guardarTecnico = (t: Tecnico | null) => {
  if (t) localStorage.setItem('cepasi-tecnico', JSON.stringify(t))
  else localStorage.removeItem('cepasi-tecnico')
}

/** Viaje y cola, al día. `undefined` mientras se leen del teléfono. */
export function useCampo() {
  const [campo, setCampo] = useState<{ viaje?: Viaje; cola: Registro[]; tecnico: Tecnico | null }>()
  useEffect(() => {
    const leer = async () => {
      const [viaje, cola] = await Promise.all([leerViaje(), leerCola()])
      setCampo({ viaje: viaje && conPendientes(viaje, cola), cola: cola.sort((a, b) => b.evento.ocurrido_en.localeCompare(a.evento.ocurrido_en)), tecnico: leerTecnico() })
    }
    leer()
    addEventListener('cepasi-cambio', leer)
    return () => removeEventListener('cepasi-cambio', leer)
  }, [])
  return campo
}
