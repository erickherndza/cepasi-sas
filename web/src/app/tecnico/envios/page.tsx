'use client'
import { useState } from 'react'
import { useCola } from '@/componentes/campo/cola'
import { Cuadro, Etiqueta, Icono, Pantalla, Tarjeta } from '@/componentes/campo/ui'

const FILA = 'flex min-h-16 items-center gap-3 border-t border-[#E4DCE6] py-3'

export default function Envios() {
  const cola = useCola()
  const [probado, setProbado] = useState(false)
  return (
    <Pantalla sobre="Lo guardado en este teléfono" titulo="Envíos" menu="envios">
      <section className="rounded-[18px] bg-[#FFF1D6] p-4 text-[#4A2E00]">
        <div className="flex items-center gap-3"><Icono n="sinSenal" t={28} />
          <div><div className="text-lg font-extrabold">Sin señal desde las 10:42 AM</div>
            <p className="text-sm leading-snug">{cola.length} registros esperan aquí. Se envían solos cuando vuelva la conexión.</p></div></div>
        <button type="button" onClick={() => setProbado(true)} className="mt-3.5 flex h-[52px] w-full items-center justify-center gap-2 rounded-[14px] border-2 border-[#7A4A00] font-bold"><Icono n="reintentar" />Intentar enviar ahora</button>
        {probado && <p role="status" className="mt-2 text-center text-sm font-bold">En la demostración no se envía nada.</p>}
      </section>
      <Tarjeta className="!pb-1.5">
        <h2 className="mb-1 font-bold">En espera ({cola.length})</h2>
        {cola.map((r) => (
          <div key={r.id} className={FILA}>
            <Cuadro color="morado" n={r.recibo ? 'recibo' : 'envios'} />
            <span className="min-w-0 flex-1"><span className="block text-[15px] font-bold">{r.titulo}</span><span className="text-[13px] text-[#5E5463]">{r.detalle}</span></span>
            <Etiqueta color="ambar">En espera</Etiqueta>
          </div>
        ))}
      </Tarjeta>
      <Tarjeta className="!pb-1.5">
        <h2 className="mb-1 font-bold">Enviados hoy</h2>
        {[['Inspección EXT-013', '8:52 AM'], ['Inspección EXT-012', '8:47 AM']].map(([titulo, h]) => (
          <div key={titulo} className={FILA}>
            <Cuadro color="morado" n="envios" />
            <span className="min-w-0 flex-1"><span className="block text-[15px] font-bold">{titulo}</span><span className="text-[13px] text-[#5E5463]">{h}</span></span>
            <Etiqueta color="verde"><Icono n="listo" t={14} />Enviado</Etiqueta>
          </div>
        ))}
      </Tarjeta>
      <p className="text-[13px] leading-snug text-[#5E5463]">Las fotos ocupan 4.2 MB en este teléfono y se borran de aquí cuando el servidor confirma que llegaron.</p>
    </Pantalla>
  )
}
