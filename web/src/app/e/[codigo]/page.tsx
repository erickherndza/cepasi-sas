'use client'
import { useParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { CLASES, Clases } from '../../../componentes/clases'
import { AGENTES, Dato, tipoDeEquipo } from '../../../componentes/detalle'
import { Marco, type Menu } from '../../../componentes/marco'
import { ESTADOS, fecha, Tarjeta } from '../../../componentes/panel'

type Ficha = {
  numero: string; categoria: string; articulo: string; datos: Record<string, string> & { clases?: string[] }
  estado: string | null; vencido: boolean
  ultimo_mantenimiento: string | null; proximo_mantenimiento: string | null; ultima_revision: string | null
}

// Solo secciones de este equipo: quien escanea no tiene sesión.
const menu = (codigo: string): Menu => [
  ['Este extintor', [['estado', `/e/${codigo}#estado`], ['datos-del-equipo', `/e/${codigo}#datos`],
    ['mantenimiento', `/e/${codigo}#mantenimiento`], ['clases-de-fuego', `/e/${codigo}#clases`]]],
  ['Ayuda', [['reportar-un-problema']]],
]

/** Un mes después, sin pasarse de mes (31 de enero da 28 de febrero), igual que la base. */
function unMesDespues(f: string) {
  const [a, m, d] = f.split('-').map(Number)
  const ultimo = new Date(Date.UTC(a, m + 1, 0)).getUTCDate()
  return new Date(Date.UTC(a, m, Math.min(d, ultimo))).toISOString().slice(0, 10)
}

/** La misma ficha del panel, sin formularios ni datos del cliente. */
function Contenido({ f }: { f: Ficha }) {
  const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Santo_Domingo' })
  const proxima = f.ultima_revision ? unMesDespues(f.ultima_revision) : null
  const pendiente = f.estado === 'operativo' && !f.vencido && (!proxima || proxima < hoy)
  const alerta = f.estado === 'utilizado' ? 'EQUIPO UTILIZADO. No está operativo.'
    : f.estado === 'con_falla' ? 'EQUIPO CON FALLA. No está operativo.'
    : f.vencido ? `EQUIPO VENCIDO. El mantenimiento debió hacerse el ${fecha(f.proximo_mantenimiento)}.` : ''
  const bien = f.estado === 'operativo' && !alerta && !pendiente
  return (
    <article className="rounded-xl border border-gray-200 bg-white shadow-sm">
      <div id="estado" className="border-b border-gray-200 px-5 py-3">
        <h1 className="text-lg font-bold">
          Detalle de extintor: {f.numero} ({[f.articulo, f.datos.marca].filter(Boolean).join(' · ')}){' '}
          <span className={`rounded-full px-3 py-1 text-sm ${alerta ? 'bg-red-600 text-white' : bien ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-900'}`}>
            {alerta ? '⚠ Alerta' : pendiente ? 'Inspección pendiente' : ESTADOS[f.estado ?? ''] ?? 'Sin despachar'}
          </span>
        </h1>
      </div>
      <div className="space-y-5 p-5">
        {alerta && <p className="rounded-xl border border-red-200 border-l-4 border-l-red-600 bg-red-50 p-4 font-semibold text-red-800">⚠ {alerta}</p>}
        <section id="datos" className="space-y-3">
          <h2 className="text-lg font-semibold">Información del equipo</h2>
          <dl className="grid gap-3 sm:grid-cols-2">
            <Dato titulo="Número de equipo">{f.numero}</Dato>
            <Dato titulo="Tipo de producto">{AGENTES[f.datos.agente] ?? '—'}</Dato>
            <Dato titulo="Tipo de equipo">{tipoDeEquipo(f)}</Dato>
            <Dato titulo="Marca / modelo">{[f.datos.marca, f.articulo].filter(Boolean).join(' · ')}</Dato>
          </dl>
        </section>
        <section id="mantenimiento" className="space-y-3">
          <h2 className="text-lg font-semibold">Mantenimiento mensual</h2>
          <div className={`rounded-xl border border-l-4 p-4 ${pendiente || f.vencido ? 'border-red-200 border-l-red-600 bg-red-50' : 'border-blue-200 border-l-blue-600 bg-blue-50'}`}>
            <p className="text-sm">Estado de mantenimiento: <b>{f.vencido ? 'Vencido' : pendiente ? 'Pendiente' : f.estado === 'operativo' ? 'Al día' : 'No aplica'}</b></p>
            <dl className="mt-3 grid gap-3 sm:grid-cols-3">
              <Dato titulo="Última inspección">{fecha(f.ultima_revision)}</Dato>
              <Dato titulo="Próxima inspección">{fecha(proxima)}</Dato>
              <Dato titulo="Mantenimiento anual">{fecha(f.proximo_mantenimiento)}</Dato>
            </dl>
          </div>
        </section>
        <section id="clases" className="space-y-3">
          <h2 className="text-lg font-semibold">Sirve para fuego clase</h2>
          <ul className="space-y-2">
            {(f.datos.clases ?? []).map((c) => (
              <li key={c} className="flex items-center gap-3"><Clases clases={[c]} /><span className="text-sm first-letter:uppercase">{CLASES[c]?.material}</span></li>
            ))}
          </ul>
        </section>
        <div className="rounded-xl border border-amber-300 border-l-4 border-l-red-600 bg-amber-50 p-4 text-sm">
          <p className="font-bold text-red-700">⚠ DESPUÉS DE CUALQUIER DESCARGA, AUNQUE SEA PARCIAL</p>
          <p>El extintor queda <b>NO OPERATIVO</b> y debe retirarse para recarga. Los desechables se reemplazan.</p>
        </div>
      </div>
    </article>
  )
}

export default function FichaPublica() {
  const { codigo } = useParams<{ codigo: string }>()
  const [ficha, setFicha] = useState<Ficha>()
  const [error, setError] = useState('')

  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/ficha/${encodeURIComponent(codigo)}`, { signal: AbortSignal.timeout(15_000) })
      .then(async (r) => {
        if (r.status === 404) return setError('Este código no corresponde a ningún equipo activo.')
        if (!r.ok) throw new Error()
        setFicha(await r.json())
      })
      .catch(() => setError('No se pudo consultar. Revise la señal e intente de nuevo.'))
  }, [codigo])

  return (
    <Marco menu={menu(codigo)} etiqueta="Ficha del extintor" derecha="Ficha pública"
      centro={<p className="truncate text-sm text-white/80">Control de extintores</p>}>
      <div className="mx-auto max-w-4xl space-y-5">
        {ficha ? <Contenido f={ficha} /> : <Tarjeta><p>{error || 'Consultando…'}</p></Tarjeta>}
      </div>
    </Marco>
  )
}
