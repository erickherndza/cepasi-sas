'use client'
import { useParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { CLASES, Clases } from '../../../componentes/clases'
import { Marco, type Menu } from '../../../componentes/marco'
import { ESTADOS, fecha, Tarjeta } from '../../../componentes/panel'

type Ficha = {
  numero: string; categoria: string; articulo: string; datos: Record<string, string> & { clases?: string[] }
  estado: string | null; vencido: boolean
  ultimo_mantenimiento: string | null; proximo_mantenimiento: string | null
}

const CAMPOS: Record<string, string> = {
  marca: 'Marca', agente: 'Agente', tamano: 'Capacidad', uso: 'Categoría de uso', montaje: 'Montaje', activacion: 'Activación',
}

// Solo secciones de este equipo: quien escanea no tiene sesión.
const menu = (codigo: string): Menu => [
  ['Este extintor', [['estado', `/e/${codigo}#estado`], ['clases-de-fuego', `/e/${codigo}#clases`],
    ['datos-del-equipo', `/e/${codigo}#datos`], ['mantenimiento', `/e/${codigo}#mantenimiento`]]],
  ['Ayuda', [['reportar-un-problema']]],
]

function diasHasta(f: string) {
  const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Santo_Domingo' })
  return Math.round((Date.parse(f) - Date.parse(hoy)) / 86_400_000)
}

function Contenido({ f }: { f: Ficha }) {
  const bien = f.estado === 'operativo' && !f.vencido
  const dias = f.proximo_mantenimiento ? diasHasta(f.proximo_mantenimiento) : null
  return (
    <>
      <div id="estado">
        <p className="text-sm text-gray-600">{f.categoria} · {f.articulo}</p>
        <h1 className="text-3xl font-bold">🧯 {f.numero}</h1>
      </div>
      <div className={`flex items-center gap-4 rounded-xl border border-b-4 p-5 ${bien ? 'border-green-600 bg-green-50 text-green-900' : 'border-orange-400 bg-orange-50 text-orange-900'}`}>
        <span aria-hidden className={`grid size-12 shrink-0 place-items-center rounded-lg text-2xl text-white ${bien ? 'bg-green-600' : 'bg-orange-500'}`}>{bien ? '✓' : '!'}</span>
        <div>
          <p className="text-sm font-medium">Estado del equipo</p>
          <p className="text-2xl font-bold">{ESTADOS[f.estado ?? ''] ?? 'Sin despachar'}{f.vencido && ' · Mantenimiento vencido'}</p>
        </div>
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <div id="clases">
          <Tarjeta titulo="Sirve para fuego clase">
            <ul className="space-y-3">
              {(f.datos.clases ?? []).map((c) => (
                <li key={c} className="flex items-center gap-3">
                  <Clases clases={[c]} />
                  <span className="text-sm first-letter:uppercase">{CLASES[c]?.material}</span>
                </li>
              ))}
            </ul>
          </Tarjeta>
        </div>
        <div id="mantenimiento">
          <Tarjeta titulo="Mantenimiento">
            <dl className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-slate-50 p-3"><dt className="text-sm text-gray-600">Último</dt><dd className="text-lg font-bold">{fecha(f.ultimo_mantenimiento)}</dd></div>
              <div className={`rounded-lg p-3 ${f.vencido ? 'bg-orange-50' : 'bg-slate-50'}`}><dt className="text-sm text-gray-600">Próximo</dt><dd className="text-lg font-bold">{fecha(f.proximo_mantenimiento)}</dd></div>
            </dl>
            {dias !== null && (
              <p className={`mt-3 text-sm font-medium ${dias <= 30 ? 'text-orange-700' : 'text-gray-600'}`}>
                {dias < 0 ? `Vencido hace ${-dias} días` : dias === 0 ? 'Vence hoy' : `Faltan ${dias} días`}
              </p>
            )}
          </Tarjeta>
        </div>
      </div>
      <div id="datos">
        <Tarjeta titulo="Datos del equipo">
          <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {Object.entries(CAMPOS).filter(([k]) => f.datos[k]).map(([k, t]) => (
              <div key={k} className="rounded-lg border border-gray-200 p-3">
                <dt className="text-sm text-gray-600">{t}</dt>
                <dd className="font-semibold first-letter:uppercase">{f.datos[k]}</dd>
              </div>
            ))}
          </dl>
        </Tarjeta>
      </div>
    </>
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
