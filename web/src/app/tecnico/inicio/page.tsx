'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useCola } from '@/componentes/campo/cola'
import { buscar } from '@/componentes/campo/datos'
import { Cuadro, Etiqueta, Icono, Pantalla, Tarjeta } from '@/componentes/campo/ui'

const FILA = 'flex min-h-16 items-center gap-3 border-t border-[#E4DCE6] py-2.5'
const SIGUEN = [
  ['EXT-042', 'Producción · manómetro fuera de rango'],
  ['EXT-021', 'Recepción · por revisar'],
  ['EXT-030', 'Almacén de materia prima · por revisar'],
]
const PROXIMAS = [
  ['2:30', 'PM', 'Almacenes Duarte', 'Av. Duarte, Santo Domingo · 9 equipos'],
  ['Mañ.', '8:00', 'Hotel Malecón Azul', 'Av. George Washington · 24 equipos'],
]

export default function Inicio() {
  const esperan = useCola().length
  const [hoy, setHoy] = useState('Hoy')
  useEffect(() => setHoy(`Hoy, ${new Date().toLocaleDateString('es-DO', { day: 'numeric', month: 'short' })}`), [])
  return (
    <Pantalla sobre="Buen día, Luis Peña" titulo={hoy} menu="inicio">
      <Link href="/tecnico/envios" className="flex min-h-[60px] items-center gap-3 rounded-2xl bg-[#FFF1D6] px-3.5 py-3 text-[#4A2E00]">
        <Icono n="sinSenal" t={24} />
        <span className="flex-1"><span className="block text-[15px] font-bold">Trabajando sin conexión</span><span className="text-[13px]">{esperan} registros esperan para enviarse</span></span>
        <Icono n="seguir" />
      </Link>
      <div className="flex gap-2.5">
        {[['18', 'Asignados hoy', 'text-[#1D1420]'], ['7', 'Revisados', 'text-[#17663A]'], ['2', 'Con alerta', 'text-[#B42318]']].map(([n, t, c]) => (
          <div key={t} className="flex-1 rounded-2xl border border-[#E4DCE6] bg-white p-3">
            <div className={`text-[26px] font-extrabold ${c}`}>{n}</div><div className="text-xs font-semibold text-[#5E5463]">{t}</div>
          </div>
        ))}
      </div>
      <Tarjeta>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[#5E5463]">Visita en curso</span>
          <Etiqueta color="morado">8:30 AM a 1:00 PM</Etiqueta>
        </div>
        <h2 className="mt-2 text-xl font-bold">Plásticos del Caribe</h2>
        <div className="flex items-center gap-1.5 text-sm text-[#5E5463]"><Icono n="lugar" t={16} />Zona Franca Las Américas, Nave 2</div>
        <div className="mb-1.5 mt-3.5 flex justify-between text-[13px] font-semibold"><span>7 de 18 equipos revisados</span><span className="text-[#5E5463]">39 %</span></div>
        <div className="h-2.5 rounded-full bg-[#EFEAF0]"><div className="h-2.5 w-[39%] rounded-full bg-[#6B2370]" /></div>
        <div className="mt-3.5 flex gap-2.5">
          <Link href="/tecnico/plano" className="flex h-[52px] flex-1 items-center justify-center gap-2 rounded-[14px] border-[1.5px] border-[#6B2370] font-bold text-[#6B2370]"><Icono n="plano" />Ver plano</Link>
          <Link href="/tecnico/escanear" className="flex h-[52px] flex-1 items-center justify-center gap-2 rounded-[14px] bg-[#6B2370] font-bold text-white"><Icono n="escanear" />Escanear</Link>
        </div>
      </Tarjeta>
      <Tarjeta>
        <h2 className="mb-1.5 font-bold">Siguen en esta visita</h2>
        {SIGUEN.map(([codigo, detalle]) => {
          const e = buscar(codigo)!
          return (
            <Link key={codigo} href={`/tecnico/equipo/${codigo}`} className={FILA}>
              <Cuadro color={e.estado === 'alerta' ? 'rojo' : 'morado'} n="extintor" />
              <span className="min-w-0 flex-1"><span className="block font-semibold">{codigo} · {e.corto}</span><span className="text-[13px] text-[#5E5463]">{detalle}</span></span>
              {e.estado === 'alerta' && <Etiqueta color="rojo">Alerta</Etiqueta>}
              <Icono n="seguir" />
            </Link>
          )
        })}
      </Tarjeta>
      <Tarjeta>
        <h2 className="mb-1.5 font-bold">Próximas visitas</h2>
        {PROXIMAS.map(([h, s, cliente, detalle]) => (
          <div key={cliente} className={FILA}>
            <span className="w-11 flex-none text-center"><span className="block font-extrabold">{h}</span><span className="text-[11px] text-[#5E5463]">{s}</span></span>
            <span className="min-w-0 flex-1"><span className="block font-semibold">{cliente}</span><span className="text-[13px] text-[#5E5463]">{detalle}</span></span>
          </div>
        ))}
      </Tarjeta>
    </Pantalla>
  )
}
