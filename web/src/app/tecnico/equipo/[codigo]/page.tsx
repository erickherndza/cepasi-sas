'use client'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { buscar } from '@/componentes/campo/datos'
import { BOTON, Cuadro, Etiqueta, Icono, Pantalla, Tarjeta } from '@/componentes/campo/ui'

const HISTORIAL = [
  ['18/12/2026', 'Inspección mensual sin novedades', 'Luis Peña', 'border-[#17663A]'],
  ['20/01/2026', 'Recarga en el taller de Cepasi', 'Taller Cepasi, Santo Domingo', 'border-[#17663A]'],
  ['14/03/2025', 'Instalado en la Nave 2', 'Salió del almacén de Cepasi con el lote L-2025-0871', 'border-[#6B2370]'],
]

export default function Ficha() {
  const { codigo } = useParams<{ codigo: string }>()
  const e = buscar(codigo)
  if (!e) {
    return (
      <Pantalla sobre="Código escaneado" titulo={codigo} atras="/tecnico/escanear" menu="ficha">
        <Tarjeta>
          <h2 className="font-bold">No está en el viaje</h2>
          <p className="mt-1 text-sm text-[#5E5463]">Este equipo no se descargó en el teléfono. En la app real se guarda y se completa al enviar.</p>
        </Tarjeta>
      </Pantalla>
    )
  }
  const alerta = e.estado === 'alerta'
  return (
    <Pantalla sobre={`Código QR-${e.codigo}`} titulo={e.codigo} atras="/tecnico/escanear" menu="ficha">
      <Tarjeta>
        <div className="flex items-center gap-3.5">
          <Cuadro color="rojo" n="extintor" />
          <div className="min-w-0 flex-1"><h2 className="text-xl font-bold">{e.tipo}</h2><div className="text-sm text-[#5E5463]">{e.marca}</div></div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {alerta ? <Etiqueta color="rojo"><Icono n="aviso" t={14} />Fuera de servicio</Etiqueta> : <Etiqueta color="verde"><Icono n="listo" t={14} />En servicio</Etiqueta>}
          <Etiqueta color="ambar"><Icono n="reloj" t={14} />Recarga en 23 días</Etiqueta>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
          {[['Instalado', '14/03/2025'], ['Última recarga', '20/01/2026'], ['Próxima recarga', '20/01/2027'], ['Prueba hidrostática', '03/2030']].map(([t, v]) => (
            <div key={t}><dt className="text-xs font-semibold text-[#5E5463]">{t}</dt><dd className={`text-[15px] font-semibold ${t === 'Próxima recarga' ? 'text-[#7A4A00]' : ''}`}>{v}</dd></div>
          ))}
        </dl>
      </Tarjeta>
      <Tarjeta>
        <div className="flex gap-2.5"><Icono n="lugar" t={22} c="text-[#6B2370]" />
          <div className="flex-1"><div className="font-bold">{e.cliente} · {e.sede}</div><div className="text-sm leading-snug text-[#5E5463]">{e.lugar}</div></div></div>
        <Link href="/tecnico/plano" className="mt-3 flex h-12 items-center justify-center gap-2 rounded-[14px] bg-[#F3E8F4] font-bold text-[#3B0F3F]"><Icono n="plano" />Ver en el plano</Link>
      </Tarjeta>
      <div className="flex flex-col gap-2.5">
        <Link href={`/tecnico/equipo/${e.codigo}/inspeccion`} className={`${BOTON} bg-[#6B2370] text-white`}><Icono n="listo" t={22} />Hacer inspección</Link>
        <Link href={`/tecnico/equipo/${e.codigo}/falla`} className={`${BOTON} border-2 border-[#B42318] bg-white text-[#B42318]`}><Icono n="aviso" t={22} />Reportar falla o uso</Link>
      </div>
      <Tarjeta>
        <h2 className="mb-3 font-bold">Historial</h2>
        {HISTORIAL.map(([fecha, que, quien, borde], i) => (
          <div key={fecha} className="relative pb-3.5 pl-7">
            <span className={`absolute left-0 top-1 size-4 rounded-full border-4 bg-white ${borde}`} />
            {i < HISTORIAL.length - 1 && <span className="absolute -bottom-1.5 left-[7px] top-[22px] w-0.5 bg-[#E4DCE6]" />}
            <div className="text-xs font-semibold text-[#5E5463]">{fecha}</div><div className="text-[15px] font-semibold">{que}</div><div className="text-[13px] text-[#5E5463]">{quien}</div>
          </div>
        ))}
      </Tarjeta>
    </Pantalla>
  )
}
