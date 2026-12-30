'use client'
import Link from 'next/link'
import { useState } from 'react'
import { EQUIPOS, type Estado } from '@/componentes/campo/datos'
import { Icono, Pantalla, Tarjeta } from '@/componentes/campo/ui'

const MARCA: Record<Estado, { clase: string; signo: string; palabra: string }> = {
  revisado: { clase: 'border-[#17663A] bg-[#17663A] text-white', signo: '✓', palabra: 'revisado' },
  alerta: { clase: 'border-[#B42318] bg-[#B42318] text-white', signo: '!', palabra: 'con alerta' },
  pendiente: { clase: 'border-[#6B2370] bg-white', signo: '', palabra: 'por revisar' },
}
const FILTROS = [['', 'Todos', 'Equipos en este plano'], ['pendiente', 'Por revisar', 'Por revisar en esta nave'], ['alerta', 'Alerta', 'Con alerta']]
const punto = (e: Estado) => `flex size-[30px] flex-none items-center justify-center rounded-full border-[3px] text-[13px] font-extrabold ${MARCA[e].clase}`

export default function Plano() {
  const [filtro, setFiltro] = useState('')
  const [zoom, setZoom] = useState(1)
  const visibles = EQUIPOS.filter((e) => !filtro || e.estado === filtro)
  return (
    <Pantalla sobre="Plásticos del Caribe" titulo="Plano · Nave 2" menu="plano">
      <div role="group" aria-label="Filtrar equipos" className="flex gap-1.5 rounded-[14px] bg-[#EAE3EC] p-1">
        {FILTROS.map(([id, texto]) => (
          <button key={texto} type="button" aria-pressed={filtro === id} onClick={() => setFiltro(id)}
            className={`h-12 flex-1 rounded-[11px] text-sm font-bold ${filtro === id ? 'bg-white text-[#3B0F3F]' : 'text-[#5E5463]'}`}>{texto}</button>
        ))}
      </div>
      <div className="relative">
        <div className="overflow-auto">
          <div style={{ width: `${zoom * 100}%` }} className="relative aspect-[358/300]">
            <svg viewBox="0 0 358 300" className="absolute inset-0 size-full" role="img" aria-label="Plano de la Nave 2">
              <rect x="10" y="10" width="338" height="280" rx="6" fill="#fff" stroke="#3B0F3F" strokeWidth="3" />
              <path d="M10 100H140M140 10V290M10 200H140M140 190H348" stroke="#3B0F3F" strokeWidth="2" fill="none" />
              <path d="M60 100v-14M100 200v14M200 190v-14" stroke="#fff" strokeWidth="6" />
              <g fill="#E9E1EA"><rect x="175" y="50" width="70" height="30" rx="4" /><rect x="175" y="105" width="70" height="30" rx="4" /><rect x="265" y="60" width="50" height="30" rx="4" /><rect x="170" y="220" width="30" height="50" rx="3" /><rect x="212" y="220" width="30" height="50" rx="3" /><rect x="254" y="220" width="30" height="50" rx="3" /></g>
              <g fill="#5E5463" fontSize="11" fontWeight="600"><text x="22" y="30">RECEPCIÓN</text><text x="22" y="120">OFICINAS</text><text x="22" y="220">COMEDOR</text><text x="155" y="30">PRODUCCIÓN</text><text x="155" y="210">ALMACÉN M. PRIMA</text><text x="305" y="182">SALIDA</text></g>
            </svg>
            {visibles.map((e) => (
              <Link key={e.codigo} href={`/tecnico/equipo/${e.codigo}`} aria-label={`${e.codigo}, ${MARCA[e.estado].palabra}`}
                style={{ left: `${(e.x / 358) * 100}%`, top: `${(e.y / 300) * 100}%` }} className="absolute flex size-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center">
                <span className={punto(e.estado)}>{MARCA[e.estado].signo}</span>
              </Link>
            ))}
          </div>
        </div>
        <div className="absolute bottom-2 right-2 flex flex-col gap-1.5">
          {[['Acercar', '+', 0.5], ['Alejar', '−', -0.5]].map(([nombre, signo, paso]) => (
            <button key={nombre} type="button" aria-label={String(nombre)} onClick={() => setZoom((z) => Math.min(2.5, Math.max(1, z + Number(paso))))}
              className="size-11 rounded-xl border border-[#E4DCE6] bg-white text-2xl font-bold text-[#3B0F3F]">{signo}</button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap gap-3.5 text-[13px] font-semibold text-[#5E5463]">
        <span className="flex items-center gap-1.5"><span className="flex size-[18px] items-center justify-center rounded-full bg-[#17663A] text-[11px] text-white">✓</span>Revisado hoy</span>
        <span className="flex items-center gap-1.5"><span className="size-[18px] rounded-full border-[3px] border-[#6B2370] bg-white" />Por revisar</span>
        <span className="flex items-center gap-1.5"><span className="flex size-[18px] items-center justify-center rounded-full bg-[#B42318] text-[11px] font-extrabold text-white">!</span>Alerta</span>
      </div>
      <Tarjeta>
        <h2 className="mb-1.5 font-bold">{FILTROS.find(([id]) => id === filtro)![2]}</h2>
        {visibles.map((e) => (
          <Link key={e.codigo} href={`/tecnico/equipo/${e.codigo}`} className="flex min-h-[60px] items-center gap-3 border-t border-[#E4DCE6] py-2">
            <span className={punto(e.estado)}>{MARCA[e.estado].signo}</span>
            <span className="min-w-0 flex-1"><span className="block text-[15px] font-semibold">{e.codigo} · {e.corto}</span><span className="text-[13px] text-[#5E5463]">{e.donde}</span></span>
            <Icono n="seguir" />
          </Link>
        ))}
      </Tarjeta>
    </Pantalla>
  )
}
