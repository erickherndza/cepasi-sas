'use client'
import { useState } from 'react'
import { Clases } from './clases'
import { DetalleExtintor } from './detalle'
import { type Equipo, ESTADOS, fecha } from './panel'

const color = (e: Equipo) => e.estado === 'operativo' && !e.vencido ? 'bg-green-600'
  : e.estado === 'despachado' || e.estado === 'de_baja' ? 'bg-gray-500' : 'bg-orange-500'

export function Plano({ nombre, ruta, equipos, alCambiar }: { nombre: string; ruta: string; equipos: Equipo[]; alCambiar: () => void }) {
  const [abierto, setAbierto] = useState('')
  const [tipo, setTipo] = useState('')
  const [elegido, setElegido] = useState<Equipo>()
  const visibles = equipos.filter((e) => !tipo || e.articulo === tipo)
  return (
    <div className="space-y-3">
      {abierto && <DetalleExtintor id={abierto} alCerrar={() => { setAbierto(''); setElegido(undefined) }} alCambiar={alCambiar} />}
      <div className="flex flex-wrap items-center gap-2">
        {['', ...new Set(equipos.map((e) => e.articulo))].map((t) => (
          <button key={t} type="button" aria-pressed={tipo === t} onClick={() => { setTipo(t); setElegido(undefined) }}
            className={`rounded-full border px-3 py-1 text-sm ${tipo === t ? 'border-[#3f0f40] bg-[#3f0f40] text-white' : 'border-gray-300 bg-white'}`}>
            {t || 'Todos'} ({t ? equipos.filter((e) => e.articulo === t).length : equipos.length})
          </button>
        ))}
      </div>
      <p className="text-sm text-gray-600">Verde: al día. Naranja: necesita atención. Gris: sin instalar o de baja. Toque un punto para ver el equipo.</p>
      {elegido && (
        <div aria-live="polite" className="flex flex-wrap items-center gap-3 rounded-lg border border-gray-200 bg-slate-50 p-3 text-sm">
          <b>{elegido.numero}</b><span>{elegido.articulo}</span><Clases clases={elegido.datos.clases} />
          <span>{ESTADOS[elegido.estado ?? '']}{elegido.vencido && ' · vencido'}</span>
          <span>Próximo mantenimiento: {fecha(elegido.proximo)}</span>
          <button type="button" onClick={() => setAbierto(elegido.id)} className="font-semibold underline">Abrir detalle</button>
        </div>
      )}
      <div className="overflow-x-auto rounded-lg border border-gray-200">
        <div className="relative min-w-[56rem]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ruta} alt={`Plano: ${nombre}`} className="block w-full" />
          {visibles.filter((e) => e.pos_x !== null && e.pos_y !== null).map((e) => (
            <button key={e.id} type="button" onClick={() => setElegido(e)} title={`${e.numero} · ${e.articulo}`}
              aria-label={`${e.numero}, ${e.articulo}, ${ESTADOS[e.estado ?? '']}`}
              style={{ left: `${e.pos_x}%`, top: `${e.pos_y}%` }}
              className={`absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow ${color(e)} ${elegido?.id === e.id ? 'scale-150 ring-2 ring-[#3f0f40]' : ''}`} />
          ))}
        </div>
      </div>
    </div>
  )
}
