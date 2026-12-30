'use client'
import Link from 'next/link'
import { useState } from 'react'
import { Espera, Tarjeta, useApi } from '../../../componentes/panel'
import { Migas } from '../../../componentes/migas'

type Tecnico = { id: string; ficha: string; nombre: string; foto: string | null; activo: boolean; con_pin: boolean; bloqueado: boolean }

export default function Tecnicos() {
  const { datos, error, recargar } = useApi<Tecnico[]>('/panel/tecnicos')
  const [nuevo, setNuevo] = useState<{ id: string; pin: string }>()
  const [fallo, setFallo] = useState('')

  async function generar(t: Tecnico) {
    if (t.con_pin && !confirm(`El PIN actual de ${t.nombre} dejará de servir y se cerrará su sesión. ¿Generar otro?`)) return
    setFallo('')
    const r = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/panel/tecnicos/${t.id}/pin`, { method: 'POST', signal: AbortSignal.timeout(15_000) }).catch(() => null)
    if (!r?.ok) return setFallo('No se pudo generar el PIN.')
    setNuevo({ id: t.id, pin: (await r.json()).pin })
    recargar()
  }

  return (
    <>
      <Migas ruta={[['Técnicos y PIN']]} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Técnicos y PIN</h1>
        <Link href="/panel/tecnicos/nuevo" className="rounded-lg bg-[#6b2a70] px-4 py-2 text-sm font-semibold text-white">+ Agregar técnico</Link>
      </div>
      <p className="text-gray-600">Cada técnico entra en la app del celular con su ficha y su PIN. «Generar PIN» crea uno de 6 cifras y lo muestra una sola vez.</p>
      {fallo && <p role="alert" className="font-semibold text-red-700">{fallo}</p>}
      <Tarjeta>
        {!datos ? <Espera error={error} /> : !datos.length ? <p className="text-gray-600">No hay técnicos.</p> : (
          <ul className="divide-y divide-gray-100">
            {datos.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                {t.foto ? <img src={t.foto} alt="" className="size-10 rounded-full object-cover" /> : <span aria-hidden className="grid size-10 place-items-center rounded-full bg-gray-200">👤</span>}
                <div className="mr-auto">
                  <p className="font-medium">{t.ficha} · {t.nombre}</p>
                  <p className="text-sm text-gray-600">{!t.activo ? 'Inactivo: no puede entrar' : t.bloqueado ? 'Bloqueado 15 minutos por intentos fallidos' : t.con_pin ? 'Con PIN' : 'Sin PIN: todavía no puede entrar'}</p>
                </div>
                {nuevo?.id === t.id && <p role="status" className="rounded-lg bg-amber-100 px-3 py-1 text-sm">PIN nuevo: <strong className="text-lg tracking-widest">{nuevo.pin}</strong> · anótelo ahora</p>}
                <button type="button" hidden={!t.activo} onClick={() => generar(t)} className="rounded-lg bg-[#6b2a70] px-3 py-1 text-sm font-medium text-white">{t.con_pin ? 'Generar otro PIN' : 'Generar PIN'}</button>
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>
    </>
  )
}
