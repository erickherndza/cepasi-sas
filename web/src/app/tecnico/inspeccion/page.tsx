'use client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { registrar, type Equipo } from '@/componentes/campo/almacen'
import { BOTON, Icono, Pantalla, Tarjeta } from '@/componentes/campo/ui'
import { ConEquipo } from '@/componentes/campo/vista'

const PUNTOS = [
  'Manómetro en la zona verde', 'Precinto y pasador en su lugar', 'Manguera y boquilla sin daños',
  'Cilindro sin golpes ni óxido', 'Señal visible y acceso libre', 'Etiqueta de servicio vigente',
]
const RESPUESTA = 'h-14 flex-1 rounded-[14px] border-2 text-[17px] font-bold'

function Formulario({ e }: { e: Equipo }) {
  const router = useRouter()
  const [respuestas, setRespuestas] = useState<Record<number, boolean>>({})
  const [notas, setNotas] = useState('')
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const contestadas = Object.keys(respuestas).length

  const guardar = async () => {
    if (contestadas < PUNTOS.length) return setError(`Faltan ${PUNTOS.length - contestadas} puntos por responder.`)
    const mal = PUNTOS.filter((_, i) => respuestas[i] === false)
    const nota = [mal.length ? `No cumple: ${mal.join('; ')}.` : 'Los 6 puntos bien.', notas.trim()].filter(Boolean).join(' ')
    setOcupado(true)
    try {
      await registrar(e, { tipo: 'inspeccion', nota: nota.slice(0, 1000) })
    } catch {
      setOcupado(false)
      return setError('El teléfono no dejó guardar. La inspección NO quedó registrada.')
    }
    // Con algún punto mal, se sigue con el reporte de la falla.
    router.replace(mal.length ? `/tecnico/falla?id=${e.id}` : '/tecnico/envios')
  }

  return (
    <Pantalla sobre={`${e.numero} · revisión mensual`} titulo="Inspección" atras={`/tecnico/equipo?id=${e.id}`} pie={<>
      {error && <p role="alert" className="text-center text-sm font-bold text-[#B42318]">{error}</p>}
      <button type="button" disabled={ocupado} onClick={guardar} className={`${BOTON} bg-[#6B2370] text-white disabled:opacity-60`}><Icono n="listo" t={22} />Guardar inspección</button>
    </>}>
      <div className="flex items-center justify-between"><span className="text-[15px] font-bold">Lista de revisión</span><span className="text-sm font-semibold text-[#5E5463]">{contestadas} de {PUNTOS.length} respondidas</span></div>
      {PUNTOS.map((punto, i) => (
        <Tarjeta key={punto} className="!p-3.5">
          <div className="mb-2.5 font-semibold leading-snug">{punto}</div>
          <div className="flex gap-2.5">
            {([[true, 'Sí, bien', 'border-[#17663A] bg-[#E3F4EA] text-[#17663A]'], [false, 'No', 'border-[#B42318] bg-[#FDE7E5] text-[#B42318]']] as const).map(([valor, texto, marcado]) => (
              <button key={texto} type="button" aria-pressed={respuestas[i] === valor} onClick={() => { setRespuestas({ ...respuestas, [i]: valor }); setError('') }}
                className={`${RESPUESTA} ${respuestas[i] === valor ? marcado : 'border-[#CFC3D2] bg-white text-[#5E5463]'}`}>{texto}</button>
            ))}
          </div>
        </Tarjeta>
      ))}
      <label className="flex flex-col gap-1.5 text-sm font-semibold text-[#5E5463]">Notas (opcional)
        <textarea rows={3} maxLength={600} value={notas} onChange={(x) => setNotas(x.target.value)} placeholder="Ej.: el acceso estaba bloqueado por paletas" className="resize-none rounded-[14px] border-[1.5px] border-[#CFC3D2] bg-white px-3.5 py-3 text-base text-[#1D1420]" />
      </label>
    </Pantalla>
  )
}

export default function Pagina() {
  return <ConEquipo>{(e) => <Formulario key={e.id} e={e} />}</ConEquipo>
}
