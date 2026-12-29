'use client'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Suspense } from 'react'
import { type Equipo, Espera, ESTADOS, fecha, Tarjeta, useApi } from '../../../componentes/panel'

function Inventario() {
  const q = useSearchParams().get('q') ?? ''
  const { datos, error } = useApi<Equipo[]>('/panel/equipos')
  if (!datos) return <Espera error={error} />
  const lista = datos.filter((e) => `${e.numero} ${e.planta} ${e.empresa} ${e.articulo}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <Tarjeta>
      {q && <p className="mb-3 text-sm">{lista.length} resultado(s) para “{q}”. <Link href="/panel/equipos" className="underline">Quitar filtro</Link></p>}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <thead className="text-gray-600">
            <tr>{['Número', 'Modelo', 'Cliente y planta', 'Estado', 'Próximo mantenimiento'].map((t) => <th key={t} className="py-2 pr-3 font-medium">{t}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {lista.map((e) => (
              <tr key={e.id}>
                <td className="py-2 pr-3"><Link href={`/panel/equipos/${e.id}`} className="font-semibold underline">{e.numero}</Link></td>
                <td className="pr-3">{e.articulo}</td>
                <td className="pr-3">{e.planta ? `${e.empresa} · ${e.planta}` : '—'}</td>
                <td className="pr-3">{ESTADOS[e.estado ?? ''] ?? 'Sin despachar'}</td>
                <td className={e.vencido ? 'font-semibold text-orange-700' : ''}>{fecha(e.proximo)}{e.vencido && ' · vencido'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Tarjeta>
  )
}

export default function Equipos() {
  return (
    <>
      <h1 className="text-2xl font-bold">Inventario de extintores</h1>
      <Suspense fallback={<Espera error="" />}><Inventario /></Suspense>
    </>
  )
}
