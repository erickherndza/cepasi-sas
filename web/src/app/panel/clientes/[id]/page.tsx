'use client'
import Link from 'next/link'
import { useParams, useSearchParams } from 'next/navigation'
import { Suspense } from 'react'
import { Clases } from '../../../../componentes/clases'
import { type Contacto, Organigrama, Persona } from '../../../../componentes/organigrama'
import { type Equipo, Espera, TablaEquipos, Tarjeta, useApi } from '../../../../componentes/panel'
import { Plano } from '../../../../componentes/plano'

type Cliente = {
  nombre: string; actividad: string | null; plantas: number; equipos: number; alertas: number
  direccion: string | null; telefono: string | null; correo: string | null; logo_ruta: string | null
  contactos: Contacto[]; planos: { id: string; nombre: string; ruta: string; planta: string }[]; lista: Equipo[]
}

const PESTANAS = [['perfil', 'Perfil'], ['organigrama', 'Organigrama'], ['planos', 'Planos'], ['equipos', 'Equipos']]

const agrupar = (lista: Equipo[], por: (e: Equipo) => string) =>
  lista.reduce((m, e) => m.set(por(e), [...(m.get(por(e)) ?? []), e]), new Map<string, Equipo[]>())

function Dato({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return <div className="rounded-lg border border-gray-200 p-3"><dt className="text-sm text-gray-600">{titulo}</dt><dd className="font-semibold break-words">{children || '—'}</dd></div>
}

function Ficha() {
  const { id } = useParams<{ id: string }>()
  const ver = useSearchParams().get('ver') ?? 'perfil'
  const { datos: c, error } = useApi<Cliente>(`/panel/clientes/${encodeURIComponent(id)}`)
  if (!c) return <Espera error={error} />
  const enlace = c.contactos.find((p) => p.enlace)
  const conPlano = new Set(c.planos.map((p) => p.planta))
  const sinPlano = [...new Set(c.lista.map((e) => e.planta ?? 'Sin planta'))].filter((p) => !conPlano.has(p))
  return (
    <>
      <div className="flex items-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {c.logo_ruta && <img src={c.logo_ruta} alt={`Logo de ${c.nombre}`} className="size-16 rounded-xl" />}
        <div>
          <h1 className="text-2xl font-bold">{c.nombre}</h1>
          <p className="text-gray-600">{c.actividad} • {c.equipos} extintores • {c.plantas} planta(s) • {c.alertas} alerta(s)</p>
        </div>
      </div>
      <nav aria-label="Secciones del cliente" className="flex gap-1 overflow-x-auto border-b border-gray-300">
        {PESTANAS.map(([clave, texto]) => (
          <Link key={clave} href={`?ver=${clave}`} scroll={false} aria-current={ver === clave ? 'page' : undefined}
            className={`whitespace-nowrap border-b-4 px-4 py-2 text-sm font-medium ${ver === clave ? 'border-orange-500' : 'border-transparent text-gray-600'}`}>{texto}</Link>
        ))}
      </nav>

      {ver === 'perfil' && (
        <div className="grid items-start gap-5 xl:grid-cols-[2fr_1fr]">
          <Tarjeta titulo="Datos de la empresa">
            <dl className="grid gap-3 sm:grid-cols-2">
              <Dato titulo="Nombre">{c.nombre}</Dato>
              <Dato titulo="Actividad">{c.actividad}</Dato>
              <Dato titulo="Dirección">{c.direccion}</Dato>
              <Dato titulo="Teléfono">{c.telefono && <a href={`tel:${c.telefono}`} className="underline">{c.telefono}</a>}</Dato>
              <Dato titulo="Correo principal">{c.correo && <a href={`mailto:${c.correo}`} className="underline">{c.correo}</a>}</Dato>
            </dl>
          </Tarjeta>
          <Tarjeta titulo="Persona de enlace">
            {enlace ? <Persona p={enlace} /> : <p className="text-gray-600">Sin asignar.</p>}
          </Tarjeta>
        </div>
      )}

      {ver === 'organigrama' && <Tarjeta titulo="Organigrama y contactos"><Organigrama contactos={c.contactos} /></Tarjeta>}

      {ver === 'planos' && (
        <>
          {c.planos.map((p) => (
            <Tarjeta key={p.id} titulo={`Plano: ${p.nombre}`}>
              <Plano nombre={p.nombre} ruta={p.ruta} equipos={c.lista.filter((e) => e.plano_id === p.id)} />
            </Tarjeta>
          ))}
          {sinPlano.length > 0 && <Tarjeta titulo="Lugares sin plano"><ul className="list-disc pl-5 text-sm">{sinPlano.map((p) => <li key={p}>{p}</li>)}</ul></Tarjeta>}
        </>
      )}

      {ver === 'equipos' && (
        <>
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
      )}
    </>
  )
}

export default function FichaCliente() {
  return <Suspense fallback={<Espera error="" />}><Ficha /></Suspense>
}
