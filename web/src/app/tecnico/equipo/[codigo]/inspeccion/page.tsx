'use client'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useState } from 'react'
import { guardar, hora } from '@/componentes/campo/cola'
import { PUNTOS } from '@/componentes/campo/datos'
import { BOTON, Fotos, Icono, Pantalla, Tarjeta } from '@/componentes/campo/ui'

const RESPUESTA = 'h-14 flex-1 rounded-[14px] border-2 text-[17px] font-bold'
const SIN_MARCAR = 'border-[#CFC3D2] bg-white text-[#5E5463]'

export default function Inspeccion() {
  const { codigo } = useParams<{ codigo: string }>()
  const router = useRouter()
  const [respuestas, setRespuestas] = useState<Record<number, boolean>>({})
  const [fotos, setFotos] = useState(0)
  const [error, setError] = useState('')
  const contestadas = Object.keys(respuestas).length

  const enviar = () => {
    if (contestadas < PUNTOS.length) return setError(`Faltan ${PUNTOS.length - contestadas} puntos por responder.`)
    const ok = guardar(`Inspección ${codigo}`, `${hora()} · 6 puntos · ${fotos} ${fotos === 1 ? 'foto' : 'fotos'}`)
    if (!ok) return setError('El teléfono no dejó guardar. La inspección no quedó registrada.')
    router.push('/tecnico/envios')
  }

  return (
    <Pantalla sobre={`${codigo} · revisión mensual`} titulo="Inspección" atras={`/tecnico/equipo/${codigo}`} pie={<>
      {error && <p role="alert" className="text-center text-sm font-bold text-[#B42318]">{error}</p>}
      <button type="button" onClick={enviar} className={`${BOTON} bg-[#6B2370] text-white`}><Icono n="listo" t={22} />Guardar inspección</button>
      <div className="flex items-center justify-center gap-1.5 text-center text-xs text-[#5E5463]"><Icono n="sinSenal" t={14} />Sin señal: se guarda aquí y se envía después</div>
    </>}>
      <div className="flex items-center justify-between"><span className="text-[15px] font-bold">Lista de revisión</span><span className="text-sm font-semibold text-[#5E5463]">{contestadas} de {PUNTOS.length} respondidas</span></div>
      {PUNTOS.map((punto, i) => (
        <Tarjeta key={punto} className="!p-3.5">
          <div className="mb-2.5 font-semibold leading-snug">{punto}</div>
          <div className="flex gap-2.5">
            {([[true, 'Sí, bien', 'border-[#17663A] bg-[#E3F4EA] text-[#17663A]'], [false, 'No', 'border-[#B42318] bg-[#FDE7E5] text-[#B42318]']] as const).map(([valor, texto, marcado]) => (
              <button key={texto} type="button" aria-pressed={respuestas[i] === valor} onClick={() => { setRespuestas({ ...respuestas, [i]: valor }); setError('') }}
                className={`${RESPUESTA} ${respuestas[i] === valor ? marcado : SIN_MARCAR}`}>{texto}</button>
            ))}
          </div>
          {respuestas[i] === false && (
            <Link href={`/tecnico/equipo/${codigo}/falla`} className="mt-2.5 flex items-center gap-2 text-sm font-bold text-[#B42318]"><Icono n="aviso" t={18} />Añadir reporte de falla para este punto</Link>
          )}
        </Tarjeta>
      ))}
      <Tarjeta><h2 className="mb-2.5 font-bold">Fotos</h2><Fotos texto="Tomar foto" alCambiar={setFotos} /></Tarjeta>
      <label className="flex flex-col gap-1.5 text-sm font-semibold text-[#5E5463]">Notas (opcional)
        <textarea rows={3} placeholder="Ej.: el acceso estaba bloqueado por paletas" className="resize-none rounded-[14px] border-[1.5px] border-[#CFC3D2] bg-white px-3.5 py-3 text-base text-[#1D1420]" />
      </label>
    </Pantalla>
  )
}
