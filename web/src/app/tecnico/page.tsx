'use client'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { descargar, entrar, enviar, guardarTecnico, leerTecnico } from '@/componentes/campo/almacen'
import { Icono } from '@/componentes/campo/ui'

const CAMPO = 'h-[58px] rounded-[14px] border-[1.5px] border-[#CFC3D2] bg-white px-4 text-lg font-semibold text-[#1D1420]'

export default function Ingreso() {
  const router = useRouter()
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)

  useEffect(() => {
    if (leerTecnico()) router.replace('/tecnico/inicio')
  }, [router])

  return (
    <main className="min-h-0 flex-1 overflow-y-auto pb-7">
      <div className="bg-[#3B0F3F] px-7 pb-16 pt-10 text-white">
        <div className="flex size-14 items-center justify-center rounded-2xl bg-white text-[#B42318]"><Icono n="extintor" t={30} /></div>
        <h1 className="mt-5 text-[34px] font-extrabold tracking-tight">Cepasi Campo</h1>
        <p className="mt-1.5 max-w-[300px] leading-normal text-[#E7D3E9]">Inspecciones y fallas de los técnicos, con o sin señal.</p>
      </div>
      <form className="relative mx-4 -mt-8 flex flex-col gap-4 rounded-3xl border border-[#E4DCE6] bg-white px-5 py-6"
        onSubmit={async (e) => {
          e.preventDefault()
          const datos = new FormData(e.currentTarget)
          setOcupado(true)
          setError('')
          try {
            await entrar(String(datos.get('ficha')).trim(), String(datos.get('pin')))
          } catch (fallo) {
            setError(fallo instanceof TypeError || !navigator.onLine ? 'Para entrar hace falta señal.' : (fallo as Error).message)
            return setOcupado(false)
          }
          try {
            await descargar()
            enviar().catch(() => {})
            router.push('/tecnico/inicio')
          } catch {
            guardarTecnico(null)
            setError('No se pudieron descargar los equipos. Revisa la señal y vuelve a intentar.')
            setOcupado(false)
          }
        }}>
        <h2 className="text-xl font-bold">Entrar</h2>
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-[#5E5463]">Ficha
          <input name="ficha" required maxLength={20} autoCapitalize="characters" autoComplete="off" placeholder="T-001" className={CAMPO} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-[#5E5463]">PIN
          {/* No es type="password": el gestor del navegador pediría cambiar el PIN por débil o filtrado. */}
          <input name="pin" type="text" required inputMode="numeric" pattern="[0-9]{4,6}" maxLength={6} autoComplete="off" className={`${CAMPO} [-webkit-text-security:disc]`} />
        </label>
        {error && <p role="alert" className="text-sm font-bold text-[#B42318]">{error}</p>}
        <button disabled={ocupado} className="h-[60px] rounded-2xl bg-[#6B2370] text-lg font-bold text-white disabled:opacity-60">{ocupado ? 'Entrando…' : 'Entrar'}</button>
        <p className="flex gap-2.5 text-[13px] leading-snug text-[#5E5463]"><Icono n="sinSenal" t={18} />
          <span>Al entrar se descargan los equipos y después funciona sin señal. Lo que registres se envía solo cuando vuelva la conexión.</span></p>
      </form>
    </main>
  )
}
