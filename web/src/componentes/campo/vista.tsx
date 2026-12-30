'use client'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useEffect } from 'react'
import { useCampo, type Equipo, type Registro, type Tecnico, type Viaje } from './almacen'
import { estadoDe } from './formato'
import { Cuadro, Etiqueta, Icono, Pantalla, Tarjeta } from './ui'

type Campo = { viaje: Viaje; cola: Registro[]; tecnico: Tecnico }

/** Espera a tener técnico y viaje en el teléfono; sin ellos manda al ingreso. */
export function ConViaje({ children }: { children: (c: Campo) => React.ReactNode }) {
  const router = useRouter()
  const campo = useCampo()
  const falta = campo && (!campo.tecnico || !campo.viaje)
  useEffect(() => {
    if (!falta) return
    localStorage.removeItem('cepasi-tecnico')
    router.replace('/tecnico')
  }, [falta, router])
  if (!campo?.viaje || !campo.tecnico) return <p role="status" className="p-6 text-center">Cargando…</p>
  return <>{children(campo as Campo)}</>
}

function Elegido({ children }: { children: (e: Equipo, c: Campo) => React.ReactNode }) {
  const id = useSearchParams().get('id')
  return (
    <ConViaje>{(c) => {
      const equipo = c.viaje.equipos.find((e) => e.id === id)
      return equipo ? <>{children(equipo, c)}</> : (
        <Pantalla sobre="Equipo" titulo="No encontrado" atras="/tecnico/escanear">
          <Tarjeta>Ese equipo no está en lo descargado. Actualiza con señal y vuelve a escanear.</Tarjeta>
        </Pantalla>
      )
    }}</ConViaje>
  )
}

/** Las pantallas de un equipo lo reciben en ?id= para que la misma página sirva sin señal. */
export const ConEquipo = ({ children }: { children: (e: Equipo, c: Campo) => React.ReactNode }) => (
  <Suspense><Elegido>{children}</Elegido></Suspense>
)

export function FilaEquipo({ e, detalle }: { e: Equipo; detalle?: string }) {
  const estado = estadoDe(e)
  return (
    <Link href={`/tecnico/equipo?id=${e.id}`} className="flex min-h-16 items-center gap-3 border-t border-[#E4DCE6] py-2.5">
      <Cuadro color={estado.color === 'verde' ? 'morado' : estado.color} n="extintor" />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{e.numero} · {e.articulo}</span>
        <span className="block text-[13px] text-[#5E5463]">{detalle ?? e.ubicacion ?? e.planta ?? 'Sin ubicación'}</span>
      </span>
      {estado.color !== 'verde' && <Etiqueta color={estado.color}>{estado.texto}</Etiqueta>}
      <Icono n="seguir" />
    </Link>
  )
}
