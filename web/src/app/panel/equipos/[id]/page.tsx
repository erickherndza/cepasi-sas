'use client'
import { useParams } from 'next/navigation'
import { FichaExtintor } from '../../../../componentes/detalle'
import { Migas } from '../../../../componentes/migas'
import { useApi } from '../../../../componentes/panel'

export default function Equipo() {
  const { id } = useParams<{ id: string }>()
  const { datos } = useApi<{ numero: string }>(`/panel/equipos/${encodeURIComponent(id)}`)
  return (
    <>
      <Migas ruta={[['Inventario', '/panel/equipos'], [datos?.numero ?? 'Extintor']]} />
      <div className="mx-auto max-w-5xl rounded-xl border border-gray-200 bg-white shadow-sm"><FichaExtintor id={id} /></div>
    </>
  )
}
