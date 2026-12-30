'use client'
import { useEffect, useState } from 'react'
import type { Viaje } from './almacen'
import { claveSede } from './formato'

/** La sede que el técnico está visitando. Se recuerda en el teléfono. */
export function useSede(viaje: Viaje) {
  const sedes = [...new Set(viaje.equipos.filter((e) => e.planta).map(claveSede))].sort()
  const [elegida, setElegida] = useState('')
  useEffect(() => setElegida(localStorage.getItem('cepasi-sede') ?? ''), [])
  const sede = sedes.includes(elegida) ? elegida : sedes[0] ?? ''
  return {
    sede, sedes,
    equipos: viaje.equipos.filter((e) => claveSede(e) === sede),
    elegir: (s: string) => { localStorage.setItem('cepasi-sede', s); setElegida(s) },
  }
}
