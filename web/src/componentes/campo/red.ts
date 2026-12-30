'use client'
import { useEffect, useState } from 'react'

/** true si el teléfono tiene red. No garantiza que el servidor responda. */
export function useEnLinea() {
  const [enLinea, setEnLinea] = useState(true)
  useEffect(() => {
    const mirar = () => setEnLinea(navigator.onLine)
    mirar()
    addEventListener('online', mirar)
    addEventListener('offline', mirar)
    return () => { removeEventListener('online', mirar); removeEventListener('offline', mirar) }
  }, [])
  return enLinea
}
