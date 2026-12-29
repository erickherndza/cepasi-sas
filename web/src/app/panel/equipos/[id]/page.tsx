'use client'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { FichaExtintor } from '../../../../componentes/detalle'

export default function Equipo() {
  const { id } = useParams<{ id: string }>()
  return (
    <div className="mx-auto max-w-5xl space-y-3">
      <Link href="/panel/equipos" className="text-sm underline">‹ Volver al inventario</Link>
      <div className="rounded-xl border border-gray-200 bg-white shadow-sm"><FichaExtintor id={id} /></div>
    </div>
  )
}
