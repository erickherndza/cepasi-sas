'use client'
import { useParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Clases } from '../../../componentes/clases'

type Ficha = {
  numero: string; categoria: string; articulo: string; datos: Record<string, string> & { clases?: string[] }
  estado: string | null; vencido: boolean
  ultimo_mantenimiento: string | null; proximo_mantenimiento: string | null
}

const ESTADOS: Record<string, string> = {
  despachado: 'Despachado', operativo: 'Operativo', utilizado: 'Utilizado',
  con_falla: 'Con falla', en_servicio: 'En servicio', de_baja: 'De baja',
}
const CAMPOS: Record<string, string> = {
  agente: 'Agente', tamano: 'Capacidad', activacion: 'Activación', montaje: 'Montaje', uso: 'Categoría de uso',
}
const fecha = (f: string | null) => (f ? f.split('-').reverse().join('/') : 'Sin registro')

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

  if (error) return <main className="mx-auto max-w-md p-6">{error}</main>
  if (!ficha) return <main className="mx-auto max-w-md p-6">Consultando…</main>

  const bien = ficha.estado === 'operativo' && !ficha.vencido
  const filas = [
    ...Object.entries(CAMPOS).filter(([k]) => ficha.datos[k]).map(([k, t]) => [t, ficha.datos[k]]),
    ['Último mantenimiento', fecha(ficha.ultimo_mantenimiento)],
    ['Próximo mantenimiento', fecha(ficha.proximo_mantenimiento)],
  ]

  return (
    <main className="mx-auto max-w-md p-6">
      <p className="text-sm text-gray-600">{ficha.categoria} · {ficha.articulo}</p>
      <h1 className="text-3xl font-semibold">{ficha.numero}</h1>
      <p className={`mt-4 rounded-lg p-4 text-xl font-semibold ${bien ? 'bg-green-100 text-green-900' : 'bg-orange-100 text-orange-900'}`}>
        {ESTADOS[ficha.estado ?? ''] ?? 'Sin despachar'}{ficha.vencido && ' · Mantenimiento vencido'}
      </p>
      {ficha.datos.clases && (
        <div className="mt-4 flex items-center justify-between gap-4">
          <span className="text-gray-600">Sirve para fuego clase</span><Clases clases={ficha.datos.clases} />
        </div>
      )}
      <dl className="mt-4 divide-y divide-gray-200">
        {filas.map(([t, v]) => (
          <div key={t} className="flex justify-between gap-4 py-2">
            <dt className="text-gray-600">{t}</dt><dd className="text-right font-medium">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-6 text-sm">En una emergencia llame al <a className="font-semibold underline" href="tel:911">9-1-1</a>.</p>
    </main>
  )
}
