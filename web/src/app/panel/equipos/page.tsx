'use client'
import { useSearchParams } from 'next/navigation'
import { Suspense } from 'react'
import { Inventario } from '../../../componentes/inventario'
import { type Equipo, Espera, Tarjeta, useApi } from '../../../componentes/panel'
import { Migas } from '../../../componentes/migas'

function Todos() {
  const q = useSearchParams().get('q') ?? ''
  const { datos, error, recargar } = useApi<Equipo[]>('/panel/equipos')
  if (!datos) return <Espera error={error} />
  return (
    <>
      <Migas ruta={q ? [['Inventario', '/panel/equipos'], [`Búsqueda: ${q}`]] : [['Inventario']]} />
      <Tarjeta titulo={`Inventario de extintores (${datos.length})`}><Inventario key={q} equipos={datos} conCliente busqueda={q} alCambiar={recargar} /></Tarjeta>
    </>
  )
}

export default function Equipos() {
  return <Suspense fallback={<Espera error="" />}><Todos /></Suspense>
}
