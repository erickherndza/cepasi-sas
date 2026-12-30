'use client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { registrar, type Equipo } from '@/componentes/campo/almacen'
import { BOTON, Icono, Pantalla } from '@/componentes/campo/ui'
import { ConEquipo } from '@/componentes/campo/vista'

const USO = 'Fue usado o descargado'
const FALLAS = ['Manómetro dañado', 'Precinto roto', 'Fuga', USO, 'Golpe u óxido', 'Otro']
const elegido = 'border-[#6B2370] bg-[#F3E8F4] text-[#3B0F3F]'
const libre = 'border-[#CFC3D2] bg-white'

function Formulario({ e }: { e: Equipo }) {
  const router = useRouter()
  // Una falla solo se anota sobre un equipo operativo; uno con falla solo puede pasar a usado.
  const opciones = e.estado === 'operativo' ? FALLAS : [USO]
  const [que, setQue] = useState(opciones.length === 1 ? USO : '')
  const [descripcion, setDescripcion] = useState('')
  const [motivo, setMotivo] = useState('')
  const [efectivo, setEfectivo] = useState('')
  const [desperfecto, setDesperfecto] = useState<boolean>()
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)

  const guardar = async () => {
    if (!que) return setError('Elige qué pasó.')
    const uso = que === USO
    if (uso && (!motivo.trim() || !efectivo || desperfecto === undefined)) return setError('Indica para qué se usó, si fue efectivo y si quedó con daño.')
    if (uso && desperfecto && !descripcion.trim()) return setError('Describe el daño.')
    if (que === 'Otro' && !descripcion.trim()) return setError('Describe la falla.')
    setOcupado(true)
    try {
      await registrar(e, uso
        ? { tipo: 'uso', nota: descripcion.trim() || undefined, datos: { motivo: motivo.trim(), efectivo, desperfecto: desperfecto! } }
        : { tipo: 'falla', nota: [que, descripcion.trim()].filter(Boolean).join(': ') })
    } catch {
      setOcupado(false)
      return setError('El teléfono no dejó guardar. El reporte NO quedó registrado.')
    }
    router.replace('/tecnico/envios')
  }

  const botones = <T extends string | boolean>(lista: readonly (readonly [T, string])[], actual: T | undefined, poner: (v: T) => void) => (
    <div className="flex gap-2.5">
      {lista.map(([v, texto]) => (
        <button key={texto} type="button" aria-pressed={actual === v} onClick={() => { poner(v); setError('') }}
          className={`min-h-14 flex-1 rounded-[14px] border-2 px-2 font-bold ${actual === v ? elegido : libre}`}>{texto}</button>
      ))}
    </div>
  )

  return (
    <Pantalla sobre={`${e.numero} · ${e.empresa ?? 'Sin cliente'}`} titulo="Reportar falla" atras={`/tecnico/equipo?id=${e.id}`} pie={<>
      {error && <p role="alert" className="text-center text-sm font-bold text-[#B42318]">{error}</p>}
      <button type="button" disabled={ocupado} onClick={guardar} className={`${BOTON} bg-[#6B2370] text-white disabled:opacity-60`}><Icono n="listo" t={22} />Enviar reporte</button>
      <p className="text-center text-xs text-[#5E5463]">El equipo queda fuera de servicio.</p>
    </>}>
      <h2 className="font-bold">¿Qué pasó?</h2>
      <div className="grid grid-cols-2 gap-2.5">
        {opciones.map((f) => (
          <button key={f} type="button" aria-pressed={que === f} onClick={() => { setQue(f); setError('') }}
            className={`min-h-[60px] rounded-[14px] border-2 px-2.5 py-2 text-[15px] font-bold leading-tight ${que === f ? elegido : libre}`}>{f}</button>
        ))}
      </div>
      {que === USO && <>
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-[#5E5463]">¿Para qué se usó?
          <input maxLength={200} value={motivo} onChange={(x) => setMotivo(x.target.value)} className="h-14 rounded-[14px] border-[1.5px] border-[#CFC3D2] bg-white px-3.5 text-base text-[#1D1420]" />
        </label>
        <h2 className="font-bold">¿Fue efectivo?</h2>
        {botones([['si', 'Sí'], ['parcial', 'En parte'], ['no', 'No']] as const, efectivo as 'si' | 'parcial' | 'no', setEfectivo)}
        <h2 className="font-bold">¿Quedó con daño?</h2>
        {botones([[false, 'No'], [true, 'Sí']] as const, desperfecto, setDesperfecto)}
      </>}
      <label className="flex flex-col gap-1.5 text-sm font-semibold text-[#5E5463]">Descripción
        <textarea rows={3} maxLength={600} value={descripcion} onChange={(x) => setDescripcion(x.target.value)} placeholder="Ej.: la aguja del manómetro marca por debajo de la zona verde" className="resize-none rounded-[14px] border-[1.5px] border-[#CFC3D2] bg-white px-3.5 py-3 text-base text-[#1D1420]" />
      </label>
    </Pantalla>
  )
}

export default function Pagina() {
  return <ConEquipo>{(e) => <Formulario key={`${e.id}-${e.estado}`} e={e} />}</ConEquipo>
}
