'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Clases } from './clases'

export type Alerta = {
  id: string; tipo: string; urgente: boolean; vence: string | null; creada_en: string
  equipo_id: string | null; numero: string | null; planta: string | null; mensaje: string | null
}
export type Evento = {
  id: string; tipo: string; ocurrido_en: string; nota: string | null; anulado: boolean
  equipo_id: string; numero: string; tecnico: string; planta: string | null
}
export type Equipo = {
  id: string; numero: string; articulo: string; datos: { clases?: string[]; agente?: string }; estado: string | null; proximo: string | null
  vencido: boolean; planta: string | null; empresa: string | null; codigo: string | null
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
  vencido: 'Mantenimiento vencido', reporte: 'Reporte por confirmar',
}

export const fecha = (f: string | null) => (f ? f.split('-').reverse().join('/') : '—')
export const hora = (f: string) => new Date(f).toLocaleString('es-DO',
  { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Santo_Domingo' })

export function useApi<T>(ruta: string) {
  const [datos, setDatos] = useState<T>()
  const [error, setError] = useState('')
  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_API_URL}${ruta}`, { signal: AbortSignal.timeout(15_000) })
      .then(async (r) => {
        if (!r.ok) return setError(r.status === 401 ? 'Inicie sesión para ver el panel.' : r.status === 404 ? 'No encontrado.' : 'La API respondió con un error.')
        setDatos(await r.json())
      })
      .catch(() => setError('No se pudo conectar con la API.'))
  }, [ruta])
  return { datos, error }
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

export function ListaAlertas({ alertas }: { alertas: Alerta[] }) {
  if (!alertas.length) return <p className="text-gray-600">No hay alertas abiertas.</p>
  return (
    <ul className="space-y-3">
      {alertas.map((a) => (
        <li key={a.id} className="flex gap-3 rounded-lg border border-gray-200 p-4">
          <span aria-hidden className={`grid size-10 shrink-0 place-items-center rounded-lg text-white ${a.urgente ? 'bg-orange-500' : a.tipo === 'reporte' ? 'bg-gray-500' : 'bg-amber-500'}`}>
            {a.tipo === 'reporte' ? '✉' : a.tipo === 'por_vencer' ? '◷' : '!'}
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{ALERTAS[a.tipo]}: {a.numero ?? 'sin equipo identificado'}</p>
            <p className="text-sm text-gray-600">
              {[a.planta, a.vence && `Fecha límite: ${fecha(a.vence)}`, a.mensaje, hora(a.creada_en)].filter(Boolean).join(' • ')}
            </p>
            {a.equipo_id && <div className="mt-2"><Boton href={`/panel/equipos/${a.equipo_id}`}>Ver ficha e historial</Boton></div>}
          </div>
        </li>
      ))}
    </ul>
  )
}

export function TablaEquipos({ equipos, conCliente = true }: { equipos: Equipo[]; conCliente?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[44rem] text-left text-sm">
        <thead className="text-gray-600">
          <tr>{['Número', 'Tipo', 'Clases', conCliente ? 'Cliente y planta' : 'Planta', 'Estado', 'Próximo mantenimiento']
            .map((t) => <th key={t} className="py-2 pr-3 font-medium">{t}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {equipos.map((e) => (
            <tr key={e.id}>
              <td className="py-2 pr-3"><Link href={`/panel/equipos/${e.id}`} className="font-semibold underline">{e.numero}</Link></td>
              <td className="pr-3">{e.articulo}</td>
              <td className="pr-3"><Clases clases={e.datos.clases} /></td>
              <td className="pr-3">{e.planta ? (conCliente ? `${e.empresa} · ${e.planta}` : e.planta) : '—'}</td>
              <td className="pr-3">{ESTADOS[e.estado ?? ''] ?? 'Sin despachar'}</td>
              <td className={e.vencido ? 'font-semibold text-orange-700' : ''}>{fecha(e.proximo)}{e.vencido && ' · vencido'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
