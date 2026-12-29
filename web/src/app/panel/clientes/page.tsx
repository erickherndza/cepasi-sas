'use client'
import Link from 'next/link'
import { Espera, useApi } from '../../../componentes/panel'
import { Migas } from '../../../componentes/migas'

type Cliente = { id: string; nombre: string; actividad: string | null; plantas: number; equipos: number; alertas: number }

export default function Clientes() {
  const { datos, error } = useApi<Cliente[]>('/panel/clientes')
  if (!datos) return <Espera error={error} />
  return (
    <>
      <Migas ruta={[['Clientes']]} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Clientes</h1>
        <Link href="/panel/clientes/nuevo" className="rounded-lg bg-[#6b2a70] px-4 py-2 text-sm font-semibold text-white hover:bg-[#54205a]">＋ Nuevo cliente</Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {datos.map((c) => (
          <Link key={c.id} href={`/panel/clientes/${c.id}`} className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm hover:shadow">
            <p className="text-lg font-semibold">{c.nombre}</p>
            <p className="text-sm text-gray-600">{c.actividad}</p>
            <p className="mt-3 text-2xl font-bold">{c.equipos} <span className="text-base font-medium">extintores</span></p>
            <p className="text-sm text-gray-600">{c.plantas} {c.plantas === 1 ? 'planta' : 'plantas'}</p>
            <p className={`mt-2 text-sm font-medium ${c.alertas ? 'text-orange-700' : 'text-green-700'}`}>
              {c.alertas ? `${c.alertas} alerta(s) abierta(s)` : 'Sin alertas'}
            </p>
          </Link>
        ))}
      </div>
    </>
  )
}
