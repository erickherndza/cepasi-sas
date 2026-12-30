'use client'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { descargar, guardarTecnico, leerTecnico, tecnicos, type Tecnico } from '@/componentes/campo/almacen'
import { Icono } from '@/componentes/campo/ui'

export default function Ingreso() {
  const router = useRouter()
  const [lista, setLista] = useState<Tecnico[]>()
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)

  useEffect(() => {
    if (leerTecnico()) return router.replace('/tecnico/inicio')
    tecnicos().then(setLista).catch(() => setError('Para entrar por primera vez hace falta señal.'))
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
          const elegido = lista?.find((t) => t.id === new FormData(e.currentTarget).get('tecnico'))
          if (!elegido) return
          setOcupado(true)
          setError('')
          try {
            guardarTecnico(elegido)
            await descargar()
            router.push('/tecnico/inicio')
          } catch {
            guardarTecnico(null)
            setError('No se pudieron descargar los equipos. Revisa la señal y vuelve a intentar.')
            setOcupado(false)
          }
        }}>
        <h2 className="text-xl font-bold">Entrar</h2>
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-[#5E5463]">Técnico
          <select name="tecnico" required className="h-[58px] rounded-[14px] border-[1.5px] border-[#CFC3D2] bg-white px-4 text-lg font-semibold text-[#1D1420]">
            {lista?.map((t) => <option key={t.id} value={t.id}>{t.ficha} · {t.nombre}</option>)}
          </select>
        </label>
        {error && <p role="alert" className="text-sm font-bold text-[#B42318]">{error}</p>}
        <button disabled={ocupado || !lista?.length} className="h-[60px] rounded-2xl bg-[#6B2370] text-lg font-bold text-white disabled:opacity-60">{ocupado ? 'Descargando equipos…' : 'Entrar'}</button>
        <p className="flex gap-2.5 text-[13px] leading-snug text-[#5E5463]"><Icono n="sinSenal" t={18} />
          <span>Al entrar se descargan los equipos y después funciona sin señal. Lo que registres se envía solo cuando vuelva la conexión.</span></p>
      </form>
    </main>
  )
}
