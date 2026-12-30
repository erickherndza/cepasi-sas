'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Icono, SinSenal } from '@/componentes/campo/ui'

const ESQUINAS = [
  'left-0 top-0 rounded-tl-[22px] border-l-[5px] border-t-[5px]', 'right-0 top-0 rounded-tr-[22px] border-r-[5px] border-t-[5px]',
  'bottom-0 left-0 rounded-bl-[22px] border-b-[5px] border-l-[5px]', 'bottom-0 right-0 rounded-br-[22px] border-b-[5px] border-r-[5px]',
]

export default function Escanear() {
  const router = useRouter()
  const [aMano, setAMano] = useState(false)
  return (
    <main className="flex min-h-0 flex-1 flex-col items-center gap-4 overflow-y-auto bg-[#17101A] px-4 pt-3 pb-[max(1.75rem,env(safe-area-inset-bottom))] text-white *:flex-none">
      <div className="flex w-full items-center gap-2">
        <Link href="/tecnico/inicio" aria-label="Cerrar el escáner" className="flex size-[52px] items-center justify-center rounded-full bg-white/10"><Icono n="cerrar" t={24} /></Link>
        <h1 className="flex-1 pr-[52px] text-center text-xl font-bold">Escanear QR</h1>
      </div>
      <SinSenal />
      <Link href="/tecnico/equipo/EXT-014" aria-label="Simular la lectura del código de EXT-014" className="relative mt-4 flex size-[260px] items-center justify-center rounded-3xl bg-white/5">
        {ESQUINAS.map((c) => <span key={c} className={`absolute size-11 border-white ${c}`} />)}
        <Icono n="escanear" t={130} c="opacity-40" />
        <span className="absolute inset-x-6 top-1/2 h-[3px] rounded-full bg-[#F2B8F5]" />
      </Link>
      <p className="text-center text-[17px] font-semibold">Apunta al código pegado en el extintor</p>
      <p className="px-4 text-center text-sm leading-snug text-[#CDBFD0]">Lee el código aunque no haya señal. En este prototipo, toca el recuadro para simular la lectura.</p>
      <div className="mt-auto flex w-full flex-col gap-3">
        <div className="text-[13px] font-semibold text-[#CDBFD0]">Escaneados hace poco</div>
        <div className="flex gap-2">
          {['EXT-013', 'EXT-021'].map((c) => (
            <Link key={c} href={`/tecnico/equipo/${c}`} className="flex h-12 flex-1 items-center justify-center gap-1.5 rounded-[14px] bg-white/10 text-sm font-semibold"><Icono n="listo" t={18} />{c}</Link>
          ))}
        </div>
        {aMano ? (
          <form className="flex gap-2" onSubmit={(e) => {
            e.preventDefault()
            const cifras = String(new FormData(e.currentTarget).get('numero')).replace(/\D/g, '')
            if (cifras) router.push(`/tecnico/equipo/EXT-${cifras.padStart(3, '0')}`)
          }}>
            <input name="numero" inputMode="numeric" autoFocus required aria-label="Número del equipo" placeholder="Número, p. ej. 42" className="h-[60px] min-w-0 flex-1 rounded-2xl bg-white px-4 text-lg font-semibold text-[#1D1420]" />
            <button className="h-[60px] rounded-2xl bg-[#6B2370] px-6 font-bold">Buscar</button>
          </form>
        ) : (
          <button type="button" onClick={() => setAMano(true)} className="flex h-[60px] items-center justify-center gap-2.5 rounded-2xl bg-white text-[17px] font-bold text-[#3B0F3F]"><Icono n="teclado" t={22} />Escribir el código a mano</button>
        )}
      </div>
    </main>
  )
}
