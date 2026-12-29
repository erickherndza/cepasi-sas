'use client'
import Link from 'next/link'
import { useParams, useSearchParams } from 'next/navigation'
import { Suspense } from 'react'
import { Clases } from '../../../../componentes/clases'
import { type Contacto, Organigrama } from '../../../../componentes/organigrama'
import { type Alerta, type Equipo, type Evento, Boton, Espera, EVENTOS, fecha, hora, TablaEquipos, Tarjeta, useApi } from '../../../../componentes/panel'
import { Plano } from '../../../../componentes/plano'
import { type Sede, Ubicacion } from '../../../../componentes/ubicacion'

type Cliente = {
  nombre: string; actividad: string | null; rnc: string | null; equipos: number; alertas: number
  direccion: string | null; telefono: string | null; correo: string | null; logo_ruta: string | null
  contactos: Contacto[]; sedes: Sede[]; historial: Evento[]
  planos: { id: string; nombre: string; ruta: string; planta: string }[]; lista: Equipo[]
}

const agrupar = (lista: Equipo[], por: (e: Equipo) => string) =>
  lista.reduce((m, e) => m.set(por(e), [...(m.get(por(e)) ?? []), e]), new Map<string, Equipo[]>())

// Cada equipo cae en un solo grupo.
function estadoEquipos(lista: Equipo[]) {
  const limite = new Date(Date.now() + 30 * 86_400_000).toLocaleDateString('en-CA', { timeZone: 'America/Santo_Domingo' })
  const atencion = lista.filter((e) => e.estado !== 'operativo' || e.vencido).length
  const porVencer = lista.filter((e) => e.estado === 'operativo' && !e.vencido && e.proximo !== null && e.proximo <= limite).length
  return [
    ['Operativos', lista.length - atencion - porVencer, 'bg-green-600'],
    ['Por vencer', porVencer, 'bg-amber-400'],
    ['Requieren atención', atencion, 'bg-red-600'],
  ] as const
}

function Cifra({ titulo, valor, detalle }: { titulo: string; valor: React.ReactNode; detalle: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <p className="text-sm font-medium">{titulo}</p>
      <p className="mt-2 text-xl font-bold">{valor}</p>
      <p className="truncate text-sm text-gray-600">{detalle}</p>
    </div>
  )
}

const Linea = ({ titulo, children }: { titulo: string; children: React.ReactNode }) =>
  <p className="break-words"><b>{titulo}:</b> {children || '—'}</p>

const Pronto = ({ children }: { children: React.ReactNode }) =>
  <button type="button" disabled title="Pronto" className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-400">{children}</button>

function Servicios({ lista }: { lista: Evento[] }) {
  if (!lista.length) return <p className="text-gray-600">Sin servicios registrados.</p>
  return (
    <ul className="divide-y divide-gray-100 text-sm">
      {lista.map((v) => (
        <li key={v.id} className="flex flex-wrap gap-x-4 py-2">
          <span className="w-32 font-medium">{hora(v.ocurrido_en).split(',')[0]}</span>
          <span className="min-w-0 flex-1">{EVENTOS[v.tipo]} de <Link href={`/panel/equipos/${v.equipo_id}`} className="underline">{v.numero}</Link> ({v.tecnico})</span>
        </li>
      ))}
    </ul>
  )
}

function Ficha() {
  const { id } = useParams<{ id: string }>()
  const ver = useSearchParams().get('ver') ?? 'resumen'
  const { datos: c, error } = useApi<Cliente>(`/panel/clientes/${encodeURIComponent(id)}`)
  const resumen = useApi<{ alertas_abiertas: Alerta[] }>('/panel/resumen')
  if (!c) return <Espera error={error} />

  const enlace = c.contactos.find((p) => p.enlace)
  const ids = new Set(c.lista.map((e) => e.id))
  const alertas = (resumen.datos?.alertas_abiertas ?? []).filter((a) => a.equipo_id && ids.has(a.equipo_id))
  const estados = estadoEquipos(c.lista)
  const proximo = c.lista.filter((e) => e.proximo && !e.vencido).map((e) => e.proximo!).sort()[0]
  const vencidos = c.lista.filter((e) => e.vencido).length
  const conPlano = new Set(c.planos.map((p) => p.planta))
  const pestanas = [['resumen', 'Resumen general'], ['sedes', 'Sucursales y planos'], ['inventario', `Inventario (${c.equipos})`],
    ['historial', 'Historial'], ['organigrama', 'Organigrama']]

  return (
    <>
      <p className="-mx-4 -mt-4 border-b border-gray-200 bg-white px-4 py-3 text-lg font-semibold md:-mx-6 md:-mt-6 md:px-6">
        <Link href="/panel/clientes" className="hover:underline">Clientes</Link> / {c.nombre}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {c.logo_ruta && <img src={c.logo_ruta} alt={`Logo de ${c.nombre}`} className="size-16 rounded-xl" />}
          <div>
            <h1 className="text-2xl font-bold">Perfil de empresa: {c.nombre}</h1>
            <p className="text-sm text-gray-600">Sector: {c.actividad ?? '—'} • RNC: {c.rnc ?? '—'} • Último servicio: {c.historial[0] ? hora(c.historial[0].ocurrido_en).split(',')[0] : '—'}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <Pronto>＋ Registrar sucursal</Pronto><Pronto>＋ Agregar extintor</Pronto><Pronto>✎ Editar perfil</Pronto>
          <button type="button" onClick={() => window.print()} className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-gray-100">⤓ Imprimir o PDF</button>
          <Boton href="?ver=historial">↺ Historial de servicios</Boton>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Cifra titulo="Total de extintores" valor={`${c.equipos} equipos`} detalle={`${estados[0][1]} operativos • ${estados[2][1]} en atención`} />
        <Cifra titulo="Sucursales / plantas" valor={`${c.sedes.length} ${c.sedes.length === 1 ? 'sede' : 'sedes'}`} detalle={c.sedes.map((s) => s.nombre).join(', ')} />
        <Cifra titulo="Próximo mantenimiento" valor={fecha(proximo ?? null)} detalle={vencidos ? `${vencidos} ya vencido(s)` : 'Ninguno vencido'} />
        <Cifra titulo="Alertas pendientes" valor={<span className={c.alertas ? 'text-orange-700' : ''}>{c.alertas} alertas</span>} detalle={`${alertas.filter((a) => a.urgente).length} urgentes`} />
        <Cifra titulo="Contacto principal" valor={enlace?.nombre ?? 'Sin asignar'} detalle={enlace ? `${enlace.cargo} • ${enlace.telefono ?? ''}` : ''} />
      </div>

      <nav aria-label="Secciones del cliente" className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-xl bg-slate-200 p-1 print:hidden">
        {pestanas.map(([clave, texto]) => (
          <Link key={clave} href={`?ver=${clave}`} scroll={false} aria-current={ver === clave ? 'page' : undefined}
            className={`whitespace-nowrap rounded-lg px-4 py-1.5 text-sm font-medium ${ver === clave ? 'bg-white shadow' : 'text-gray-700 hover:bg-white/60'}`}>{texto}</Link>
        ))}
        <span title="Pronto" className="whitespace-nowrap px-4 py-1.5 text-sm text-gray-400">Documentos y certificados</span>
      </nav>

      {ver === 'resumen' && (
        <div className="grid items-start gap-5 xl:grid-cols-[1fr_1.5fr]">
          <div className="space-y-5">
            <Tarjeta titulo="Datos de la empresa">
              <div className="space-y-2 text-sm">
                <Linea titulo="Nombre">{c.nombre}</Linea>
                <Linea titulo="Dirección">{c.direccion}</Linea>
                <Linea titulo="Teléfono">{c.telefono && <a href={`tel:${c.telefono}`} className="underline">{c.telefono}</a>}</Linea>
                <Linea titulo="Correo electrónico">{c.correo && <a href={`mailto:${c.correo}`} className="underline">{c.correo}</a>}</Linea>
                <Linea titulo="Enlace con Cepasi">{enlace && `${enlace.nombre}, ${enlace.cargo}`}</Linea>
                {enlace?.correo && <p><a href={`mailto:${enlace.correo}`} className="break-words underline">{enlace.correo}</a></p>}
              </div>
            </Tarjeta>
            <Tarjeta titulo={`Ubicaciones y sedes (${c.sedes.length})`}>
              <ul className="space-y-2 text-sm">
                {c.sedes.map((s) => (
                  <li key={s.id} className="flex justify-between gap-3">
                    <span><b>{s.nombre}</b> ({s.equipos} extintores)</span>
                    <Link href={`?ver=sedes#${s.id}`} className="whitespace-nowrap text-blue-700 underline">{conPlano.has(s.nombre) ? 'Ver plano' : 'Ver mapa'}</Link>
                  </li>
                ))}
              </ul>
            </Tarjeta>
          </div>
          <div className="space-y-5">
            <Tarjeta titulo="Estado de extintores por tipo">
              <div className="flex flex-wrap gap-2">
                {[...agrupar(c.lista, (e) => e.datos.agente ?? e.articulo)].map(([agente, lista]) => (
                  <div key={agente} className="min-w-24 flex-1 rounded-lg bg-slate-100 p-3 text-center">
                    <p className="text-sm font-semibold">{agente}</p><p className="text-xl font-bold">{lista.length}</p>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden>
                {estados.map(([nombre, n, color]) => n > 0 && <span key={nombre} className={color} style={{ flexGrow: n }} />)}
              </div>
              <ul className="mt-2 flex flex-wrap gap-4 text-sm text-gray-600">
                {estados.map(([nombre, n, color]) => (
                  <li key={nombre} className="flex items-center gap-1.5"><span className={`size-3 rounded-full ${color}`} />{n} {nombre.toLowerCase()} ({c.equipos ? Math.round((n * 100) / c.equipos) : 0}%)</li>
                ))}
              </ul>
            </Tarjeta>
            <Tarjeta titulo="Alertas activas del cliente">
              {!resumen.datos ? <Espera error={resumen.error} /> : !alertas.length ? <p className="text-gray-600">Sin alertas.</p> : (
                <ul className="space-y-2 text-sm">
                  {alertas.slice(0, 5).map((a) => (
                    <li key={a.id}><span aria-hidden className={a.urgente ? 'text-red-600' : 'text-amber-500'}>▲ </span>
                      <Link href={`/panel/equipos/${a.equipo_id}`} className="font-bold underline">{a.numero}</Link>{' '}
                      ({{ uso: 'Utilizado', falla: 'Con falla', por_vencer: 'Próximo vencimiento', vencido: 'Vencido', reporte: 'Reporte' }[a.tipo]}
                      {a.vence && ` ${fecha(a.vence)}`} · {a.planta?.split(' · ')[1]})</li>
                  ))}
                  {alertas.length > 5 && <li className="text-gray-600">y {alertas.length - 5} más</li>}
                </ul>
              )}
            </Tarjeta>
            <Tarjeta titulo="Últimos servicios realizados"><Servicios lista={c.historial.slice(0, 5)} /></Tarjeta>
          </div>
        </div>
      )}

      {ver === 'sedes' && c.sedes.map((s) => (
        <div key={s.id} id={s.id}>
          <Tarjeta titulo={`${s.nombre} (${s.equipos} extintores)`}>
            <div className="space-y-5">
              <Ubicacion sede={s} />
              {c.planos.filter((p) => p.planta === s.nombre).map((p) => (
                <Plano key={p.id} nombre={p.nombre} ruta={p.ruta} equipos={c.lista.filter((e) => e.plano_id === p.id)} />
              ))}
              {!conPlano.has(s.nombre) && <p className="text-sm text-gray-600">Sin plano cargado.</p>}
            </div>
          </Tarjeta>
        </div>
      ))}

      {ver === 'inventario' && (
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

      {ver === 'historial' && <Tarjeta titulo="Historial de servicios (últimos 100)"><Servicios lista={c.historial} /></Tarjeta>}
      {ver === 'organigrama' && <Tarjeta titulo="Organigrama y contactos"><Organigrama contactos={c.contactos} /></Tarjeta>}
    </>
  )
}

export default function FichaCliente() {
  return <Suspense fallback={<Espera error="" />}><Ficha /></Suspense>
}
