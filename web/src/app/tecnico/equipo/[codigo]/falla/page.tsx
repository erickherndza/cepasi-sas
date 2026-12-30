'use client'
import { useParams, useRouter } from 'next/navigation'
import { useState } from 'react'
import { guardar, hora } from '@/componentes/campo/cola'
import { buscar, FALLAS } from '@/componentes/campo/datos'
import { BOTON, Fotos, Icono, Pantalla, Pendiente, Tarjeta } from '@/componentes/campo/ui'

export default function Falla() {
  const { codigo } = useParams<{ codigo: string }>()
  const router = useRouter()
  const [que, setQue] = useState('')
  const [urgente, setUrgente] = useState<boolean>()
  const [fotos, setFotos] = useState(0)
  const [error, setError] = useState('')

  const enviar = () => {
    if (!que || urgente === undefined) return setError('Elige qué pasó y la urgencia.')
    const ok = guardar(`Falla ${codigo}`, `${hora()} · ${urgente ? 'urgente' : 'normal'} · ${que.toLowerCase()} · ${fotos} ${fotos === 1 ? 'foto' : 'fotos'}`)
    if (!ok) return setError('El teléfono no dejó guardar. El reporte no quedó registrado.')
    router.push('/tecnico/envios')
  }

  return (
    <Pantalla sobre={`${codigo} · ${buscar(codigo)?.cliente ?? 'Sin datos del viaje'}`} titulo="Reportar falla" atras={`/tecnico/equipo/${codigo}`} pie={<>
      {error && <p role="alert" className="text-center text-sm font-bold text-[#B42318]">{error}</p>}
      <button type="button" onClick={enviar} className={`${BOTON} bg-[#6B2370] text-white`}><Icono n="listo" t={22} />Enviar reporte</button>
      <div className="flex items-center justify-center gap-1.5 text-center text-xs text-[#5E5463]"><Icono n="sinSenal" t={14} />Sin señal: se envía al volver la conexión</div>
    </>}>
      <h2 className="font-bold">¿Qué pasó?</h2>
      <div className="grid grid-cols-2 gap-2.5">
        {FALLAS.map((f) => (
          <button key={f} type="button" aria-pressed={que === f} onClick={() => { setQue(f); setError('') }}
            className={`min-h-[60px] rounded-[14px] border-2 px-2.5 py-2 text-[15px] font-bold leading-tight ${que === f ? 'border-[#6B2370] bg-[#F3E8F4] text-[#3B0F3F]' : 'border-[#CFC3D2] bg-white'}`}>{f}</button>
        ))}
      </div>
      <h2 className="font-bold">Urgencia</h2>
      <div className="flex gap-2.5">
        {([[false, 'Normal', 'border-[#6B2370] bg-[#F3E8F4] text-[#3B0F3F]'], [true, 'Urgente: sacar de servicio', 'border-[#B42318] bg-[#FDE7E5] text-[#B42318]']] as const).map(([valor, texto, marcado]) => (
          <button key={texto} type="button" aria-pressed={urgente === valor} onClick={() => { setUrgente(valor); setError('') }}
            className={`min-h-14 flex-1 rounded-[14px] border-2 px-2 text-base font-bold leading-tight ${urgente === valor ? marcado : 'border-[#CFC3D2] bg-white text-[#5E5463]'}`}>{texto}</button>
        ))}
      </div>
      <Fotos texto="Añadir foto" alCambiar={setFotos} />
      <label className="flex flex-col gap-1.5 text-sm font-semibold text-[#5E5463]">Descripción
        <textarea rows={3} placeholder="Ej.: la aguja del manómetro marca por debajo de la zona verde" className="resize-none rounded-[14px] border-[1.5px] border-[#CFC3D2] bg-white px-3.5 py-3 text-base text-[#1D1420]" />
      </label>
      <Tarjeta>
        <div className="flex gap-2.5"><Icono n="envios" t={22} c="text-[#6B2370]" />
          <div><div className="text-[15px] font-bold">Aviso por correo</div>
            <p className="mt-0.5 text-sm leading-snug text-[#5E5463]">Al enviarse, Cepasi recibe el reporte en <strong className="text-[#1D1420]">reportes@cepasi.com.do</strong> y el contacto de la sede recibe una copia.</p></div></div>
        <div className="mt-3"><Pendiente>Falta confirmar a qué correo de Cepasi llegan los reportes y si el cliente recibe copia. La dirección de arriba es solo un ejemplo.</Pendiente></div>
      </Tarjeta>
    </Pantalla>
  )
}
