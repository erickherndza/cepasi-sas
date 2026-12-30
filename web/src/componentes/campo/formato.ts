import type { Equipo } from './almacen'

export const dia = (f: string | null) => (f ? new Date(f.length === 10 ? `${f}T12:00:00` : f).toLocaleDateString('es-DO', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—')
export const momento = (f: string) => new Date(f).toLocaleString('es-DO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
const hoyLocal = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Santo_Domingo' })
export const revisadoHoy = (e: Equipo) => !!e.ultima_revision && new Date(e.ultima_revision).toLocaleDateString('en-CA', { timeZone: 'America/Santo_Domingo' }) === hoyLocal()

export const conAlerta = (e: Equipo) => e.vencido || e.estado === 'con_falla' || e.estado === 'utilizado'
export function estadoDe(e: Equipo): { texto: string; color: 'verde' | 'rojo' | 'ambar' } {
  if (e.estado === 'con_falla') return { texto: 'Con falla', color: 'rojo' }
  if (e.estado === 'utilizado') return { texto: 'Utilizado: recargar', color: 'rojo' }
  if (e.vencido) return { texto: 'Vencido', color: 'rojo' }
  if (e.estado === 'operativo') return e.inspeccion_pendiente ? { texto: 'Inspección pendiente', color: 'ambar' } : { texto: 'En servicio', color: 'verde' }
  return { texto: { despachado: 'Despachado', en_servicio: 'En taller', de_baja: 'De baja' }[e.estado ?? ''] ?? 'Sin despachar', color: 'ambar' }
}
export const claveSede = (e: Equipo) => `${e.empresa ?? 'Sin cliente'} · ${e.planta ?? 'Sin sede'}`
