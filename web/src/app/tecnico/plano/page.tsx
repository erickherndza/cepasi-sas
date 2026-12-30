'use client'
import Link from 'next/link'
import { useState } from 'react'
import type { Equipo, Viaje } from '@/componentes/campo/almacen'
import { claveSede, conAlerta, revisadoHoy } from '@/componentes/campo/formato'
import { useSede } from '@/componentes/campo/sede'
import { SelectorSede } from '@/componentes/campo/selector'
import { Pantalla, Tarjeta } from '@/componentes/campo/ui'
import { ConViaje, FilaEquipo } from '@/componentes/campo/vista'

const marca = (e: Equipo) => conAlerta(e) ? { clase: 'border-[#B42318] bg-[#B42318] text-white', signo: '!', palabra: 'con alerta' }
  : revisadoHoy(e) ? { clase: 'border-[#17663A] bg-[#17663A] text-white', signo: '✓', palabra: 'revisado' }
  : { clase: 'border-[#6B2370] bg-white', signo: '', palabra: 'por revisar' }
const FILTROS = [['', 'Todos'], ['por revisar', 'Por revisar'], ['con alerta', 'Alerta']]

function Contenido({ viaje }: { viaje: Viaje }) {
  const [filtro, setFiltro] = useState('')
  const [zoom, setZoom] = useState(1)
  const { equipos, ...sede } = useSede(viaje)
  const visibles = equipos.filter((e) => !filtro || marca(e).palabra === filtro)
  const planos = viaje.sedes.find((s) => equipos[0] && `${s.empresa} · ${s.nombre}` === claveSede(equipos[0]))?.planos ?? []
  return (
    <Pantalla sobre="Plano de la sede" titulo={sede.sede || 'Sin sedes'} menu="plano">
      <SelectorSede {...sede} />
      <div role="group" aria-label="Filtrar equipos" className="flex gap-1.5 rounded-[14px] bg-[#EAE3EC] p-1">
        {FILTROS.map(([id, texto]) => (
          <button key={texto} type="button" aria-pressed={filtro === id} onClick={() => setFiltro(id)}
            className={`h-12 flex-1 rounded-[11px] text-sm font-bold ${filtro === id ? 'bg-white text-[#3B0F3F]' : 'text-[#5E5463]'}`}>{texto}</button>
        ))}
      </div>
      {planos.map((p) => (
        <div key={p.id} className="relative">
          <div className="overflow-auto rounded-xl border border-[#E4DCE6] bg-white">
            <div style={{ width: `${zoom * 100}%` }} className="relative">
              <img src={p.ruta} alt={p.nombre} className="block w-full" />
              {visibles.filter((e) => e.plano_id === p.id && e.pos_x !== null && e.pos_y !== null).map((e) => (
                <Link key={e.id} href={`/tecnico/equipo?id=${e.id}`} aria-label={`${e.numero}, ${marca(e).palabra}`}
                  style={{ left: `${e.pos_x}%`, top: `${e.pos_y}%` }} className="absolute flex size-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center">
                  <span className={`flex size-5 items-center justify-center rounded-full border-2 text-[11px] font-extrabold ${marca(e).clase}`}>{marca(e).signo}</span>
                </Link>
              ))}
            </div>
          </div>
          <div className="absolute bottom-2 right-2 flex flex-col gap-1.5">
            {([['Acercar', '+', 0.5], ['Alejar', '−', -0.5]] as const).map(([nombre, signo, paso]) => (
              <button key={nombre} type="button" aria-label={nombre} onClick={() => setZoom((z) => Math.min(3, Math.max(1, z + paso)))}
                className="size-11 rounded-xl border border-[#E4DCE6] bg-white text-2xl font-bold text-[#3B0F3F]">{signo}</button>
            ))}
          </div>
        </div>
      ))}
      {!planos.length && <p className="text-center text-sm text-[#5E5463]">Esta sede todavía no tiene plano cargado.</p>}
      <Tarjeta>
        <h2 className="mb-1.5 font-bold">Equipos ({visibles.length})</h2>
        {visibles.slice(0, 100).map((e) => <FilaEquipo key={e.id} e={e} />)}
      </Tarjeta>
    </Pantalla>
  )
}

export default function Plano() {
  return <ConViaje>{(c) => <Contenido viaje={c.viaje} />}</ConViaje>
}
