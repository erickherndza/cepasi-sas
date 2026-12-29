'use client'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Suspense } from 'react'
import { type Equipo, Espera, TablaEquipos, Tarjeta, useApi } from '../../../componentes/panel'

function Inventario() {
  const q = useSearchParams().get('q') ?? ''
  const { datos, error } = useApi<Equipo[]>('/panel/equipos')
  if (!datos) return <Espera error={error} />
  const lista = datos.filter((e) => `${e.numero} ${e.planta} ${e.empresa} ${e.articulo}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <Tarjeta>
      {q && <p className="mb-3 text-sm">{lista.length} resultado(s) para “{q}”. <Link href="/panel/equipos" className="underline">Quitar filtro</Link></p>}
      <TablaEquipos equipos={lista} />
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
