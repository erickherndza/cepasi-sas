'use client'
import { useEffect, useState } from 'react'

// Cola de la demostración: solo vive en este teléfono y no se envía. El envío real usará IndexedDB.
export type Registro = { id: string; titulo: string; detalle: string; recibo?: boolean }

const CLAVE = 'cepasi-campo-demo'
const INICIALES: Registro[] = [
  { id: 'a', titulo: 'Inspección EXT-014', detalle: '11:05 AM · 6 puntos · 1 foto' },
  { id: 'b', titulo: 'Falla EXT-042', detalle: '10:58 AM · urgente · 2 fotos' },
  { id: 'c', titulo: 'Recibo de combustible', detalle: '9:40 AM · RD$ 1,850 · Autopista Duarte', recibo: true },
]

function leer(): Registro[] {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE) ?? 'null')
    return Array.isArray(guardado) ? guardado : INICIALES
  } catch {
    return INICIALES
  }
}

export const hora = () => new Date().toLocaleTimeString('es-DO', { hour: 'numeric', minute: '2-digit' })

/** Devuelve false si el teléfono no dejó guardar: hay que decírselo al técnico. */
export function guardar(titulo: string, detalle: string) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify([{ id: crypto.randomUUID?.() ?? String(Date.now()), titulo, detalle }, ...leer()]))
    return true
  } catch {
    return false
  }
}

export function useCola() {
  const [cola, setCola] = useState<Registro[]>(INICIALES)
  useEffect(() => setCola(leer()), [])
  return cola
}
