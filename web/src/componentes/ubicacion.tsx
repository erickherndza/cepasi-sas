'use client'
import { useState } from 'react'
import { leerUbicacion } from '../lib/ubicacion'

export type Sede = { id: string; nombre: string; latitud: number | null; longitud: number | null; equipos: number }

const boton = 'rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-gray-100'

export function Ubicacion({ sede, alGuardar }: { sede: Sede; alGuardar?: () => void }) {
  const [punto, setPunto] = useState(sede.latitud === null ? null : { latitud: sede.latitud, longitud: sede.longitud! })
  const [texto, setTexto] = useState('')
  const [aviso, setAviso] = useState('')

  async function guardar(nuevo: { latitud: number; longitud: number }) {
    setAviso('Guardando…')
    const r = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/panel/plantas/${sede.id}/ubicacion`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(nuevo),
      signal: AbortSignal.timeout(15_000),
    }).catch(() => null)
    if (!r?.ok) return setAviso('No se pudo guardar.')
    setPunto(nuevo); setTexto(''); setAviso('Ubicación guardada.'); alGuardar?.()
  }

  const aqui = () => {
    setAviso('Buscando señal…')
    navigator.geolocation.getCurrentPosition(
      (p) => guardar({ latitud: Number(p.coords.latitude.toFixed(6)), longitud: Number(p.coords.longitude.toFixed(6)) }),
      () => setAviso('No se pudo obtener la ubicación. Revise el permiso del navegador.'),
      { enableHighAccuracy: true, timeout: 15_000 })
  }

  const coord = punto && `${punto.latitud},${punto.longitud}`
  return (
    <div className="space-y-3">
      {coord ? (
        <>
          <iframe title={`Mapa de ${sede.nombre}`} src={`https://www.google.com/maps?q=${coord}&z=16&output=embed`}
            loading="lazy" referrerPolicy="no-referrer" className="h-64 w-full rounded-lg border border-gray-200" />
          <div className="flex flex-wrap items-center gap-2">
            <a className={boton} target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${coord}`}>Abrir en Google Maps</a>
            <a className={boton} target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${coord}`}>Cómo llegar</a>
            <span className="text-sm text-gray-600">{coord}</span>
          </div>
        </>
      ) : <p className="rounded-lg bg-slate-50 p-4 text-sm text-gray-600">Esta sede no tiene ubicación.</p>}
      <form className="flex flex-wrap gap-2" onSubmit={(e) => {
        e.preventDefault()
        const leido = leerUbicacion(texto)
        if (leido) guardar(leido)
        else setAviso('No encontré coordenadas. En Google Maps, haga clic derecho sobre el lugar, copie los números y péguelos aquí.')
      }}>
        <input value={texto} onChange={(e) => setTexto(e.target.value)} aria-label={`Ubicación de ${sede.nombre}`}
          placeholder="Pegue coordenadas o enlace de Google Maps" className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-1.5 text-sm" />
        <button className={boton} disabled={!texto.trim()}>Guardar</button>
        <button type="button" className={boton} onClick={aqui}>📍 Usar mi ubicación actual</button>
      </form>
      <p aria-live="polite" className="text-sm text-gray-600">{aviso}</p>
    </div>
  )
}
