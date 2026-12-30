'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { historial, type Equipo, type Registro } from '@/componentes/campo/almacen'
import { dia, estadoDe, momento } from '@/componentes/campo/formato'
import { BOTON, Cuadro, Etiqueta, Icono, Pantalla, Tarjeta } from '@/componentes/campo/ui'
import { ConEquipo } from '@/componentes/campo/vista'

const TIPOS: Record<string, string> = { despacho: 'Despacho', instalacion: 'Instalación', inspeccion: 'Inspección', uso: 'Uso', falla: 'Falla', retiro: 'Retiro', recarga: 'Recarga', mantenimiento: 'Mantenimiento', baja: 'Baja', anulacion: 'Anulación' }

function Ficha({ e, cola }: { e: Equipo; cola: Registro[] }) {
  const [eventos, setEventos] = useState<Awaited<ReturnType<typeof historial>> | 'sin-red'>()
  const enviados = cola.filter((r) => r.equipoId === e.id && r.estado === 'enviado').length
  useEffect(() => { historial(e.id).then(setEventos).catch(() => setEventos('sin-red')) }, [e.id, enviados])
  const estado = estadoDe(e)
  const sinSalir = cola.filter((r) => r.equipoId === e.id && r.estado !== 'enviado')
  const puede = e.estado === 'operativo' || e.estado === 'con_falla'
  return (
    <Pantalla sobre={e.codigo ? `Tarjeta ${e.codigo}` : 'Sin tarjeta'} titulo={e.numero} atras="/tecnico/escanear" menu="ficha">
      <Tarjeta>
        <div className="flex items-center gap-3.5">
          <Cuadro color="rojo" n="extintor" />
          <div className="min-w-0 flex-1"><h2 className="text-xl font-bold">{e.articulo}</h2><div className="text-sm text-[#5E5463]">{e.datos.marca ?? '—'}</div></div>
        </div>
        <div className="mt-3"><Etiqueta color={estado.color}>{estado.texto}</Etiqueta></div>
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
          {[['Última inspección', dia(e.ultima_revision)], ['Próximo mantenimiento', dia(e.proximo)]].map(([t, v]) => (
            <div key={t}><dt className="text-xs font-semibold text-[#5E5463]">{t}</dt><dd className="text-[15px] font-semibold">{v}</dd></div>
          ))}
        </dl>
      </Tarjeta>
      <Tarjeta>
        <div className="flex gap-2.5"><Icono n="lugar" t={22} c="text-[#6B2370]" />
          <div className="flex-1"><div className="font-bold">{e.empresa ?? 'Sin cliente'} · {e.planta ?? 'Sin sede'}</div><div className="text-sm text-[#5E5463]">{e.ubicacion ?? 'Sin ubicación anotada'}</div></div></div>
      </Tarjeta>
      {puede ? (
        <div className="flex flex-col gap-2.5">
          {e.estado === 'operativo' && <Link href={`/tecnico/inspeccion?id=${e.id}`} className={`${BOTON} bg-[#6B2370] text-white`}><Icono n="listo" t={22} />Hacer inspección</Link>}
          <Link href={`/tecnico/falla?id=${e.id}`} className={`${BOTON} border-2 border-[#B42318] bg-white text-[#B42318]`}><Icono n="aviso" t={22} />Reportar falla o uso</Link>
        </div>
      ) : <p className="text-center text-sm text-[#5E5463]">En este estado no se registran inspecciones ni fallas. La recarga se anota en la oficina.</p>}
      <Tarjeta>
        <h2 className="mb-2 font-bold">Historial</h2>
        {sinSalir.map((r) => (
          <div key={r.id} className="border-t border-[#E4DCE6] py-2.5"><div className="text-[15px] font-semibold">{TIPOS[r.evento.tipo]} · {r.estado === 'rechazado' ? 'rechazada' : 'por enviar'}</div><div className="text-xs text-[#5E5463]">{momento(r.evento.ocurrido_en)}</div></div>
        ))}
        {eventos === 'sin-red' && <p className="text-sm text-[#5E5463]">El historial completo necesita señal.</p>}
        {!eventos && <p className="text-sm text-[#5E5463]">Cargando…</p>}
        {Array.isArray(eventos) && eventos.slice(0, 20).map((v) => (
          <div key={v.id} className={`border-t border-[#E4DCE6] py-2.5 ${v.anulado ? 'line-through opacity-60' : ''}`}>
            <div className="text-xs font-semibold text-[#5E5463]">{momento(v.ocurrido_en)} · {v.tecnico}</div>
            <div className="text-[15px] font-semibold">{TIPOS[v.tipo] ?? v.tipo}</div>
            {v.nota && <div className="text-[13px] text-[#5E5463]">{v.nota}</div>}
          </div>
        ))}
      </Tarjeta>
    </Pantalla>
  )
}

export default function Pagina() {
  return <ConEquipo>{(e, c) => <Ficha key={e.id} e={e} cola={c.cola} />}</ConEquipo>
}
