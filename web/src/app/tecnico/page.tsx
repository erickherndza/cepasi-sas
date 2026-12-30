'use client'
import { useRouter } from 'next/navigation'
import { Icono, Pendiente } from '@/componentes/campo/ui'

const CAMPO = 'h-[58px] rounded-[14px] border-[1.5px] border-[#CFC3D2] px-4 font-semibold text-[#1D1420]'

export default function Ingreso() {
  const router = useRouter()
  return (
    <main className="min-h-0 flex-1 overflow-y-auto pb-7">
      <div className="bg-[#3B0F3F] px-7 pb-16 pt-10 text-white">
        <div className="flex size-14 items-center justify-center rounded-2xl bg-white text-[#B42318]"><Icono n="extintor" t={30} /></div>
        <h1 className="mt-5 text-[34px] font-extrabold tracking-tight">Cepasi Campo</h1>
        <p className="mt-1.5 max-w-[300px] leading-normal text-[#E7D3E9]">Inspecciones, fallas y viajes de los técnicos, con o sin señal.</p>
      </div>
      <form className="relative mx-4 -mt-8 flex flex-col gap-4 rounded-3xl border border-[#E4DCE6] bg-white px-5 py-6"
        onSubmit={(e) => { e.preventDefault(); router.push('/tecnico/inicio') }}>
        <h2 className="text-xl font-bold">Entrar</h2>
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-[#5E5463]">Número de empleado
          <input inputMode="numeric" required defaultValue="0142" autoComplete="off" className={`${CAMPO} text-xl`} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-[#5E5463]">PIN de 4 dígitos
          <input type="password" inputMode="numeric" required pattern="[0-9]{4}" maxLength={4} autoComplete="off" placeholder="••••" className={`${CAMPO} text-2xl tracking-[.3em]`} />
        </label>
        <button className="h-[60px] rounded-2xl bg-[#6B2370] text-lg font-bold text-white">Entrar</button>
        <p className="flex gap-2.5 text-[13px] leading-snug text-[#5E5463]"><Icono n="sinSenal" t={18} />
          <span>Después del primer ingreso funciona sin señal. Lo que registres se envía solo cuando vuelva la conexión.</span></p>
      </form>
      <div className="mx-4 mt-4 flex flex-col gap-3">
        <p className="text-center text-[13px] text-[#5E5463]">En la demostración sirve cualquier PIN de 4 dígitos.</p>
        <Pendiente>Supuse que cada técnico usa su propio teléfono, por eso pide PIN y cierra la sesión cada 12 horas. Si son de la empresa, el ingreso puede quedar guardado.</Pendiente>
      </div>
    </main>
  )
}
