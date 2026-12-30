import Link from 'next/link'
import { Cuadro, Etiqueta, Icono, Pantalla, Tarjeta, type Color, type NombreIcono } from '@/componentes/campo/ui'

type Alerta = { codigo?: string; titulo: string; detalle: string; etiqueta: string; color: Color; icono: NombreIcono }
const GRUPOS: [string, Alerta[]][] = [
  ['Asignada por la oficina', [{ titulo: 'Revisar uso de EXT-055', detalle: 'Hotel Malecón Azul · el cliente avisó por correo que lo usaron en la cocina', etiqueta: 'Nueva · visita de mañana', color: 'morado', icono: 'alertas' }]],
  ['Fuera de servicio (1)', [{ codigo: 'EXT-042', titulo: 'EXT-042 · manómetro fuera de rango', detalle: 'Plásticos del Caribe · Producción · reportado el 27/12', etiqueta: 'Urgente', color: 'rojo', icono: 'aviso' }]],
  ['Vencen en los próximos 30 días (2)', [
    { codigo: 'EXT-014', titulo: 'EXT-014 · recarga', detalle: 'Plásticos del Caribe · Nave 2', etiqueta: '20/01/2027', color: 'ambar', icono: 'reloj' },
    { titulo: 'EXT-087 · prueba hidrostática', detalle: 'Almacenes Duarte · Av. Duarte', etiqueta: '05/01/2027', color: 'ambar', icono: 'reloj' },
  ]],
]

export default function Alertas() {
  return (
    <Pantalla sobre="Tus equipos asignados" titulo="Alertas" menu="alertas">
      <div className="flex items-center gap-2 text-[13px] text-[#5E5463]"><Icono n="reloj" t={16} />Actualizadas a las 10:40 AM, antes de perder la señal</div>
      {GRUPOS.map(([titulo, alertas]) => (
        <Tarjeta key={titulo} className="!pb-1.5">
          <h2 className="mb-1 text-[13px] font-bold uppercase tracking-wider text-[#5E5463]">{titulo}</h2>
          {alertas.map((a) => {
            const cuerpo = <>
              <Cuadro color={a.color} n={a.icono} />
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-bold leading-tight">{a.titulo}</span>
                <span className="mt-0.5 block text-[13px] leading-snug text-[#5E5463]">{a.detalle}</span>
                <span className="mt-1.5 block"><Etiqueta color={a.color}>{a.etiqueta}</Etiqueta></span>
              </span>
            </>
            const clase = 'flex min-h-16 items-start gap-3 border-t border-[#E4DCE6] py-3'
            // Solo abren ficha los equipos que vienen en el viaje.
            return a.codigo
              ? <Link key={a.titulo} href={`/tecnico/equipo/${a.codigo}`} className={clase}>{cuerpo}<Icono n="seguir" /></Link>
              : <div key={a.titulo} className={clase}>{cuerpo}</div>
          })}
        </Tarjeta>
      ))}
    </Pantalla>
  )
}
