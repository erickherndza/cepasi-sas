'use client'
import { useEffect, useState } from 'react'

/** Código de tarjeta a partir de lo leído. Del QR solo se toma el código: nunca se abre la dirección que traiga. */
export function codigoDeTarjeta(texto: string) {
  const t = texto.trim()
  const enEnlace = t.match(/\/e\/([A-Za-z0-9]{8,16})(?:[/?#]|$)/)
  if (enEnlace) return enEnlace[1].toUpperCase()
  return /^(?=.*[A-Za-z])[A-Za-z0-9]{8,16}$/.test(t) ? t.toUpperCase() : null
}

const clave = (codigo: string) => `cepasi-numero-${codigo}`
export const recordarNumero = (codigo: string, numero: string) => { try { sessionStorage.setItem(clave(codigo), numero) } catch { /* solo afecta al título */ } }

/** El número del equipo para una tarjeta ya consultada; si no, el propio código. */
export function useNumero(codigo: string) {
  const [numero, setNumero] = useState(codigo)
  useEffect(() => { try { setNumero(sessionStorage.getItem(clave(codigo)) ?? codigo) } catch { setNumero(codigo) } }, [codigo])
  return numero
}
