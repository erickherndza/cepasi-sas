'use client'
import Link from 'next/link'
import { dia, momento } from '@/componentes/campo/formato'
import { Cuadro, Etiqueta, Icono, Pantalla, Tarjeta, type Color } from '@/componentes/campo/ui'
import { ConViaje } from '@/componentes/campo/vista'

const TIPOS: Record<string, [string, Color]> = {
  uso: ['Se usó: recargar', 'rojo'], falla: ['Falla', 'rojo'], reporte: ['Reporte por confirmar', 'rojo'],
  vencido: ['Vencido', 'rojo'], por_vencer: ['Por vencer', 'ambar'], inspeccion: ['Inspección pendiente', 'ambar'],
}

export default function Alertas() {
  return (
    <ConViaje>{({ viaje }) => (
      <Pantalla sobre={`Actualizadas: ${momento(viaje.descargado)}`} titulo="Alertas" menu="alertas">
        <Tarjeta className="!pb-1.5">
          <h2 className="mb-1 font-bold">Abiertas ({viaje.alertas.length})</h2>
          {viaje.alertas.slice(0, 200).map((a) => {
            const [texto, color] = TIPOS[a.tipo] ?? [a.tipo, 'morado']
            const cuerpo = <>
              <Cuadro color={color} n={color === 'ambar' ? 'reloj' : 'aviso'} />
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-bold">{a.numero ?? 'Sin equipo'}</span>
                <span className="block text-[13px] text-[#5E5463]">{[a.planta, a.mensaje, a.vence && `vence ${dia(a.vence)}`].filter(Boolean).join(' · ')}</span>
                <span className="mt-1.5 block"><Etiqueta color={color}>{texto}</Etiqueta></span>
              </span>
            </>
            const clase = 'flex min-h-16 items-start gap-3 border-t border-[#E4DCE6] py-3'
            return a.equipo_id
              ? <Link key={a.id} href={`/tecnico/equipo?id=${a.equipo_id}`} className={clase}>{cuerpo}<Icono n="seguir" /></Link>
              : <div key={a.id} className={clase}>{cuerpo}</div>
          })}
        </Tarjeta>
      </Pantalla>
    )}</ConViaje>
  )
}
