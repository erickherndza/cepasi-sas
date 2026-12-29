'use client'
import { useState } from 'react'
import { DetalleExtintor } from '../../../componentes/detalle'
import { type Alerta, Espera, ListaAlertas, Tarjeta, useApi } from '../../../componentes/panel'
import { Migas } from '../../../componentes/migas'

const TIPOS: [string, string, string][] = [
  ['vencido', 'Vencidos', 'bg-red-100 text-red-900'], ['uso', 'Utilizados', 'bg-red-100 text-red-900'],
  ['falla', 'Con falla', 'bg-red-100 text-red-900'], ['por_vencer', 'Por vencer', 'bg-amber-100 text-amber-900'], ['inspeccion', 'Inspección pendiente', 'bg-amber-100 text-amber-900'],
  ['reporte', 'Reportes', 'bg-gray-100 text-gray-800'],
]

export default function Alertas() {
  const { datos, error, recargar } = useApi<{ alertas_abiertas: Alerta[] }>('/panel/resumen')
  const [tipo, setTipo] = useState('')
  const [abierto, setAbierto] = useState('')
  const todas = datos?.alertas_abiertas ?? []
  const chip = (activo: boolean, color: string) => `rounded-lg border-2 px-3 py-1.5 text-sm font-medium ${color} ${activo ? 'border-[#3f0f40]' : 'border-transparent'}`
  return (
    <>
      <Migas ruta={[['Alertas y vencidos']]} />
      <h1 className="text-2xl font-bold">Alertas y vencidos</h1>
      <Tarjeta>
        {!datos ? <Espera error={error} /> : (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <button type="button" aria-pressed={!tipo} onClick={() => setTipo('')} className={chip(!tipo, 'bg-slate-100')}>Todas: {todas.length}</button>
              {TIPOS.map(([clave, texto, color]) => (
                <button key={clave} type="button" aria-pressed={tipo === clave} onClick={() => setTipo(clave)} className={chip(tipo === clave, color)}>
                  {texto}: {todas.filter((a) => a.tipo === clave).length}
                </button>
              ))}
            </div>
            <ListaAlertas alertas={todas.filter((a) => !tipo || a.tipo === tipo)} alAbrir={setAbierto} />
          </div>
        )}
      </Tarjeta>
      {abierto && <DetalleExtintor id={abierto} alCerrar={() => setAbierto('')} alCambiar={recargar} />}
    </>
  )
}
