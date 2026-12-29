'use client'
import Link from 'next/link'
import { useState } from 'react'
import { DetalleExtintor } from '../../componentes/detalle'
import { type Alerta, type Evento, Boton, Espera, EVENTOS, hora, ListaAlertas, Tarjeta, useApi } from '../../componentes/panel'
import { Migas } from '../../componentes/migas'

type Resumen = {
  organizacion: string; equipos: number; operativos: number; en_revision: number
  alertas: number; urgentes: number; reportes: number
  alertas_abiertas: Alerta[]; actividad: Evento[]; tecnicos: { nombre: string; ultimo_envio: string | null }[]
}

function Cifra({ titulo, valor, detalle, href, destacada }: { titulo: string; valor: string; detalle: string; href: string; destacada?: boolean }) {
  return (
    <Link href={href} className={`rounded-xl border p-4 shadow-sm hover:shadow ${destacada ? 'border-b-4 border-orange-400 bg-orange-50' : 'border-gray-200 bg-white'}`}>
      <p className="text-sm font-medium">{titulo}</p>
      <p className={`mt-2 text-2xl font-bold ${destacada ? 'text-orange-700' : ''}`}>{valor}</p>
      <p className="text-sm text-gray-600">{detalle}</p>
    </Link>
  )
}

export default function Panel() {
  const { datos: d, error, recargar } = useApi<Resumen>('/panel/resumen')
  const [abierto, setAbierto] = useState('')
  if (!d) return <Espera error={error} />
  return (
    <>
      <Migas />
      {abierto && <DetalleExtintor id={abierto} alCerrar={() => setAbierto('')} alCambiar={recargar} />}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">🧯 Panel de Cepasi: control de extintores</h1>
          <p className="text-gray-600">{d.organizacion}</p>
        </div>
        <Boton href="/panel/equipos">Ver inventario</Boton>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Cifra titulo="Total de extintores" valor={`${d.equipos}`} detalle={`${d.operativos} operativos • ${d.en_revision} en revisión`} href="/panel/equipos" />
        <Cifra titulo="Alertas activas" valor={`${d.alertas}`} detalle={`${d.urgentes} urgentes`} href="/panel/alertas" destacada />
        <Cifra titulo="Reportes por confirmar" valor={`${d.reportes}`} detalle="De clientes" href="/panel/reportes" />
        <Cifra titulo="Técnicos activos" valor={`${d.tecnicos.length}`} detalle="Ver último envío abajo" href="/panel" />
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-[2fr_1fr]">
        <Tarjeta titulo="Alertas del sistema"><ListaAlertas alertas={d.alertas_abiertas.slice(0, 6)} alAbrir={setAbierto} /></Tarjeta>
        <div className="space-y-5">
          <Tarjeta titulo="Último envío por técnico">
            <ul className="space-y-2">
              {d.tecnicos.map((t) => (
                <li key={t.nombre} className="flex justify-between gap-3 text-sm">
                  <span className="font-medium">{t.nombre}</span>
                  <span className="text-gray-600">{t.ultimo_envio ? hora(t.ultimo_envio) : 'Sin envíos'}</span>
                </li>
              ))}
            </ul>
          </Tarjeta>
          <Tarjeta titulo="Actividad reciente">
            <ul className="divide-y divide-gray-100">
              {d.actividad.map((e) => (
                <li key={e.id} className="py-2 text-sm">
                  <Link href={`/panel/equipos/${e.equipo_id}`} className="font-medium underline">{e.numero}</Link>{' '}
                  · {EVENTOS[e.tipo]}
                  <p className="text-gray-600">{e.tecnico} • {hora(e.ocurrido_en)}</p>
                </li>
              ))}
            </ul>
          </Tarjeta>
        </div>
      </div>
    </>
  )
}
