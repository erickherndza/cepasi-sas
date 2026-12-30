'use client'
import { useState } from 'react'
import { descartar, enviar, type Registro } from '@/componentes/campo/almacen'
import { momento } from '@/componentes/campo/formato'
import { useEnLinea } from '@/componentes/campo/red'
import { Cuadro, Etiqueta, Icono, Pantalla, Tarjeta } from '@/componentes/campo/ui'
import { ConViaje } from '@/componentes/campo/vista'

const NOMBRES = { inspeccion: 'Inspección', falla: 'Falla', uso: 'Uso' }

function Contenido({ cola }: { cola: Registro[] }) {
  const enLinea = useEnLinea()
  const [aviso, setAviso] = useState('')
  const espera = cola.filter((r) => r.estado !== 'enviado')
  const enviados = cola.filter((r) => r.estado === 'enviado')
  const fila = (r: Registro) => (
    <div key={r.id} className="flex min-h-16 items-center gap-3 border-t border-[#E4DCE6] py-3">
      <Cuadro color={r.estado === 'rechazado' ? 'rojo' : 'morado'} n="envios" />
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold">{NOMBRES[r.evento.tipo]} {r.numero}</span>
        <span className="block text-[13px] text-[#5E5463]">{momento(r.evento.ocurrido_en)}</span>
        {r.error && <span className="block text-[13px] font-semibold text-[#B42318]">{r.error}</span>}
        {r.estado === 'rechazado' && <button type="button" onClick={() => { if (confirm('El registro no entró en el sistema. ¿Quitarlo del teléfono?')) descartar(r.id) }} className="h-9 text-[13px] font-bold text-[#B42318] underline">Quitar</button>}
      </span>
      {r.estado === 'enviado' ? <Etiqueta color="verde"><Icono n="listo" t={14} />Enviado</Etiqueta>
        : r.estado === 'rechazado' ? <Etiqueta color="rojo">Rechazado</Etiqueta> : <Etiqueta color="ambar">En espera</Etiqueta>}
    </div>
  )
  return (
    <Pantalla sobre="Lo guardado en este teléfono" titulo="Envíos" menu="envios">
      <section className="rounded-[18px] bg-[#FFF1D6] p-4 text-[#4A2E00]">
        <div className="flex items-center gap-3"><Icono n={enLinea ? 'envios' : 'sinSenal'} t={28} />
          <div><div className="text-lg font-extrabold">{enLinea ? 'Hay conexión' : 'Sin señal'}</div>
            <p className="text-sm leading-snug">{espera.length ? `${espera.length} sin enviar. Se envían solos.` : 'Todo está enviado.'}</p></div></div>
        <button type="button" onClick={() => { setAviso('Enviando…'); enviar().then(() => setAviso('')).catch(() => setAviso('No se pudo enviar.')) }} className="mt-3.5 flex h-[52px] w-full items-center justify-center gap-2 rounded-[14px] border-2 border-[#7A4A00] font-bold"><Icono n="reintentar" />Intentar enviar ahora</button>
        {aviso && <p role="status" className="mt-2 text-center text-sm font-bold">{aviso}</p>}
      </section>
      <Tarjeta className="!pb-1.5"><h2 className="mb-1 font-bold">En espera ({espera.length})</h2>{espera.map(fila)}</Tarjeta>
      <Tarjeta className="!pb-1.5"><h2 className="mb-1 font-bold">Enviados ({enviados.length})</h2>{enviados.slice(0, 50).map(fila)}</Tarjeta>
    </Pantalla>
  )
}

export default function Envios() {
  return <ConViaje>{(c) => <Contenido cola={c.cola} />}</ConViaje>
}
