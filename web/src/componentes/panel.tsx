'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'

export type Alerta = {
  id: string; tipo: string; urgente: boolean; vence: string | null; creada_en: string
  equipo_id: string | null; numero: string | null; planta: string | null; mensaje: string | null
}
export type Evento = {
  id: string; tipo: string; ocurrido_en: string; nota: string | null; anulado: boolean
  equipo_id: string; numero: string; tecnico: string; planta: string | null
  datos: { motivo?: string; efectivo?: string; desperfecto?: boolean }
}
export type Equipo = {
  id: string; numero: string; articulo: string; datos: { clases?: string[]; agente?: string; marca?: string; tamano?: string; montaje?: string }; estado: string | null; proximo: string | null
  vencido: boolean; planta: string | null; empresa: string | null; codigo: string | null
  ubicacion: string | null; ultima_revision: string | null
  proxima_inspeccion: string | null; inspeccion_pendiente: boolean
  plano_id: string | null; pos_x: number | null; pos_y: number | null
}

export const ESTADOS: Record<string, string> = {
  despachado: 'Despachado', operativo: 'Operativo', utilizado: 'Utilizado',
  con_falla: 'Con falla', en_servicio: 'En servicio', de_baja: 'De baja',
}
export const EVENTOS: Record<string, string> = {
  despacho: 'Despacho', instalacion: 'Instalación', inspeccion: 'Inspección', uso: 'Uso', falla: 'Falla',
  retiro: 'Retiro', recarga: 'Recarga', mantenimiento: 'Mantenimiento', baja: 'Baja', anulacion: 'Anulación',
}
const ALERTAS: Record<string, string> = {
  uso: 'Equipo utilizado', falla: 'Equipo con falla', por_vencer: 'Próximo vencimiento',
  vencido: 'Mantenimiento vencido', reporte: 'Reporte por confirmar', inspeccion: 'Inspección mensual pendiente',
}

export const fecha = (f: string | null) => (f ? f.split('-').reverse().join('/') : '—')
export const hora = (f: string) => new Date(f).toLocaleString('es-DO',
  { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Santo_Domingo' })

export function useApi<T>(ruta: string) {
  const [datos, setDatos] = useState<T>()
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  useEffect(() => {
    const volver = () => setVersion((v) => v + 1)
    window.addEventListener('focus', volver)
    return () => window.removeEventListener('focus', volver)
  }, [])
  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_API_URL}${ruta}`, { signal: AbortSignal.timeout(15_000) })
      .then(async (r) => {
        if (!r.ok) return setError(r.status === 401 ? 'Inicie sesión para ver el panel.' : r.status === 404 ? 'No encontrado.' : 'La API respondió con un error.')
        setDatos(await r.json())
      })
      .catch(() => setError('No se pudo conectar con la API.'))
  }, [ruta, version])
  return { datos, error, recargar: () => setVersion((v) => v + 1) }
}

export const Espera = ({ error }: { error: string }) => <p className="p-2 text-gray-600">{error || 'Cargando…'}</p>

export function Tarjeta({ titulo, children }: { titulo?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      {titulo && <h2 className="mb-4 text-lg font-semibold">{titulo}</h2>}
      {children}
    </section>
  )
}

export function Boton({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-gray-100">{children}</Link>
}

export function ListaAlertas({ alertas, alAbrir }: { alertas: Alerta[]; alAbrir: (equipo: string) => void }) {
  if (!alertas.length) return <p className="text-gray-600">No hay alertas abiertas.</p>
  return (
    <ul className="space-y-3">
      {alertas.map((a) => {
        const contenido = (
          <>
            <span aria-hidden className={`grid size-10 shrink-0 place-items-center rounded-lg text-white ${a.urgente ? 'bg-red-600' : a.tipo === 'reporte' ? 'bg-gray-500' : 'bg-amber-500'}`}>
              {a.tipo === 'reporte' ? '✉' : a.tipo === 'por_vencer' ? '◷' : '!'}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{ALERTAS[a.tipo]}: {a.numero ?? 'sin equipo identificado'}</span>
              <span className="block text-sm text-gray-600">
                {[a.planta, a.vence && `Fecha límite: ${fecha(a.vence)}`, a.mensaje, hora(a.creada_en)].filter(Boolean).join(' • ')}
              </span>
            </span>
          </>
        )
        const marco = `flex w-full gap-3 rounded-lg border p-4 text-left ${a.urgente ? 'border-red-200 bg-red-50' : 'border-gray-200'}`
        return (
          <li key={a.id}>
            {a.equipo_id
              ? <button type="button" onClick={() => alAbrir(a.equipo_id!)} className={`${marco} hover:shadow`}>{contenido}<span aria-hidden className="self-center text-gray-500">›</span></button>
              : <div className={marco}>{contenido}</div>}
          </li>
        )
      })}
    </ul>
  )
}

export const VERDE = 'bg-green-100 text-green-800', AMBAR = 'bg-amber-100 text-amber-900', NARANJA = 'bg-orange-100 text-orange-900'
export const AZUL = 'bg-blue-100 text-blue-900', GRIS = 'bg-gray-100 text-gray-700'

export const dia = (f: string | Date) => new Date(f).toLocaleDateString('en-CA', { timeZone: 'America/Santo_Domingo' })

/** Lo que se muestra como estado: la base guarda el estado; "vencido" y "por vencer" salen de la fecha. */
export function situacion(e: Equipo): [string, string] {
  if (e.estado === 'de_baja' || e.estado === 'despachado' || !e.estado) return [ESTADOS[e.estado ?? ''] ?? 'Sin despachar', GRIS]
  if (e.estado === 'en_servicio') return ['En servicio', AZUL]
  if (e.estado !== 'operativo') return [ESTADOS[e.estado], NARANJA]
  if (e.vencido) return ['Vencido', NARANJA]
  if (e.inspeccion_pendiente) return ['Inspección pendiente', AMBAR]
  if (e.proximo && e.proximo <= dia(new Date(Date.now() + 30 * 86_400_000))) return ['Por vencer', AMBAR]
  return ['Operativo', VERDE]
}

