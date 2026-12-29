'use client'
import { useParams } from 'next/navigation'
import { Clases } from '../../../../componentes/clases'
import { type Equipo, Espera, TablaEquipos, Tarjeta, useApi } from '../../../../componentes/panel'

type Cliente = { nombre: string; actividad: string | null; plantas: number; equipos: number; alertas: number; lista: Equipo[] }

const agrupar = (lista: Equipo[], por: (e: Equipo) => string) =>
  lista.reduce((m, e) => m.set(por(e), [...(m.get(por(e)) ?? []), e]), new Map<string, Equipo[]>())

export default function FichaCliente() {
  const { id } = useParams<{ id: string }>()
  const { datos: c, error } = useApi<Cliente>(`/panel/clientes/${encodeURIComponent(id)}`)
  if (!c) return <Espera error={error} />
  return (
    <>
      <div>
        <h1 className="text-2xl font-bold">{c.nombre}</h1>
        <p className="text-gray-600">{c.actividad} • {c.equipos} extintores • {c.plantas} planta(s) • {c.alertas} alerta(s)</p>
      </div>
      <Tarjeta titulo="Por tipo de extintor">
        <ul className="grid gap-x-8 sm:grid-cols-2">
          {[...agrupar(c.lista, (e) => e.articulo)].map(([tipo, lista]) => (
            <li key={tipo} className="flex items-center justify-between gap-3 border-b border-gray-100 py-2 text-sm">
              <span className="font-medium">{tipo}</span>
              <span className="flex items-center gap-3"><Clases clases={lista[0].datos.clases} /><b className="w-8 text-right">{lista.length}</b></span>
            </li>
          ))}
        </ul>
      </Tarjeta>
      {[...agrupar(c.lista, (e) => e.planta ?? 'Sin planta')].map(([planta, lista]) => (
        <Tarjeta key={planta} titulo={`${planta} (${lista.length})`}><TablaEquipos equipos={lista} conCliente={false} /></Tarjeta>
      ))}
    </>
  )
}
