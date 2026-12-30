'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { Camara } from '@/componentes/campo/camara'
import { codigoEnServidor, descargar, useCampo } from '@/componentes/campo/almacen'
import { codigoDeTarjeta } from '@/componentes/campo/codigo'
import { Conexion, Icono } from '@/componentes/campo/ui'

const ESQUINAS = [
  'left-0 top-0 rounded-tl-[22px] border-l-[5px] border-t-[5px]', 'right-0 top-0 rounded-tr-[22px] border-r-[5px] border-t-[5px]',
  'bottom-0 left-0 rounded-bl-[22px] border-b-[5px] border-l-[5px]', 'bottom-0 right-0 rounded-br-[22px] border-b-[5px] border-r-[5px]',
]

export default function Escanear() {
  const router = useRouter()
  const [aMano, setAMano] = useState(false)
  const [aviso, setAviso] = useState('')
  const campo = useCampo()
  const ocupado = useRef(false)

  // Primero se busca en el viaje descargado (funciona sin señal) y después en el servidor.
  const abrirEquipo = async (texto: string) => {
    if (ocupado.current || !campo?.viaje) return
    const codigo = codigoDeTarjeta(texto)
    const numero = texto.replace(/^EXT-?/i, '').replace(/\D/g, '')
    const equipos = campo.viaje.equipos
    let e = codigo && !/^EXT/i.test(codigo) ? equipos.find((x) => x.codigo === codigo)
      : numero ? equipos.find((x) => Number(x.numero.slice(4)) === Number(numero)) : undefined
    let id = e?.id
    ocupado.current = true
    if (!id && codigo) {
      id = (await codigoEnServidor(codigo).catch(() => null)) ?? undefined
      if (id) await descargar().catch(() => {})
    }
    if (!id) {
      ocupado.current = false
      return setAviso(navigator.onLine ? 'Ese código no corresponde a ningún equipo.' : 'Ese equipo no está en lo descargado. Vuelve a intentar con señal.')
    }
    navigator.vibrate?.(80)
    router.push(`/tecnico/equipo?id=${id}`)
  }
  return (
    <main className="flex min-h-0 flex-1 flex-col items-center gap-4 overflow-y-auto bg-[#17101A] px-4 pt-3 pb-[max(1.75rem,env(safe-area-inset-bottom))] text-white *:flex-none">
      <div className="flex w-full items-center gap-2">
        <Link href="/tecnico/inicio" aria-label="Cerrar el escáner" className="flex size-[52px] items-center justify-center rounded-full bg-white/10"><Icono n="cerrar" t={24} /></Link>
        <h1 className="flex-1 pr-[52px] text-center text-xl font-bold">Escanear QR</h1>
      </div>
      <Conexion />
      <div className="relative mt-2 size-[260px]">
        <Camara alLeer={abrirEquipo} />
        {ESQUINAS.map((c) => <span key={c} className={`pointer-events-none absolute size-11 border-white ${c}`} />)}
      </div>
      {aviso && <p role="alert" className="text-center text-sm font-bold text-[#FFE3A3]">{aviso}</p>}
      <p className="text-center text-[17px] font-semibold">Apunta al código pegado en el extintor</p>
      <p className="px-4 text-center text-sm leading-snug text-[#CDBFD0]">Centra el código en el recuadro; se lee solo.</p>
      <div className="mt-auto flex w-full flex-col gap-3">
        {aMano ? (
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); abrirEquipo(String(new FormData(e.currentTarget).get('numero')).trim()) }}>
            <input name="numero" autoFocus required autoCapitalize="characters" autoComplete="off" aria-label="Número del equipo o código de la tarjeta" placeholder="Número o código" className="h-[60px] min-w-0 flex-1 rounded-2xl bg-white px-4 text-lg font-semibold text-[#1D1420]" />
            <button className="h-[60px] rounded-2xl bg-[#6B2370] px-6 font-bold">Buscar</button>
          </form>
        ) : (
          <button type="button" onClick={() => setAMano(true)} className="flex h-[60px] items-center justify-center gap-2.5 rounded-2xl bg-white text-[17px] font-bold text-[#3B0F3F]"><Icono n="teclado" t={22} />Escribir el código a mano</button>
        )}
      </div>
    </main>
  )
}
