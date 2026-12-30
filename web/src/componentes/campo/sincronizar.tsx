'use client'
import { useEffect } from 'react'
import { enviar } from './almacen'

/** Registra el service worker y envía la cola al abrir, al volver la señal y cada 30 segundos. */
export function Sincronizar() {
  useEffect(() => {
    navigator.serviceWorker?.register('/sw-tecnico.js', { scope: '/tecnico' }).catch(() => {})
    const intentar = () => { if (navigator.onLine) enviar().catch(() => {}) }
    intentar()
    addEventListener('online', intentar)
    document.addEventListener('visibilitychange', intentar)
    const reloj = setInterval(intentar, 30000)
    return () => { removeEventListener('online', intentar); document.removeEventListener('visibilitychange', intentar); clearInterval(reloj) }
  }, [])
  return null
}
