'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { descargar, salir, type Registro, type Tecnico, type Viaje } from '@/componentes/campo/almacen'
import { conAlerta, momento, revisadoHoy } from '@/componentes/campo/formato'
import { useEnLinea } from '@/componentes/campo/red'
import { useSede } from '@/componentes/campo/sede'
import { SelectorSede } from '@/componentes/campo/selector'
import { Icono, Pantalla, Tarjeta } from '@/componentes/campo/ui'
import { ConViaje, FilaEquipo } from '@/componentes/campo/vista'

function Contenido({ viaje, cola, tecnico }: { viaje: Viaje; cola: Registro[]; tecnico: Tecnico }) {
  const router = useRouter()
  const enLinea = useEnLinea()
  const [aviso, setAviso] = useState('')
  const { equipos, ...sede } = useSede(viaje)
  const esperan = cola.filter((r) => r.estado !== 'enviado').length
  const hechos = equipos.filter(revisadoHoy).length
  const pendientes = equipos.filter((e) => !revisadoHoy(e) && (e.inspeccion_pendiente || conAlerta(e)))
    .sort((a, b) => Number(conAlerta(b)) - Number(conAlerta(a)))
  const avance = equipos.length ? Math.round((hechos / equipos.length) * 100) : 0

  return (
    <Pantalla sobre={`Hola, ${tecnico.nombre}`} titulo={new Date().toLocaleDateString('es-DO', { weekday: 'long', day: 'numeric', month: 'short' })} menu="inicio">
      {(esperan > 0 || !enLinea) && (
        <Link href="/tecnico/envios" className="flex min-h-[60px] items-center gap-3 rounded-2xl bg-[#FFF1D6] px-3.5 py-3 text-[#4A2E00]">
          <Icono n={enLinea ? 'envios' : 'sinSenal'} t={24} />
          <span className="flex-1"><span className="block text-[15px] font-bold">{enLinea ? 'Registros por enviar' : 'Trabajando sin conexión'}</span><span className="text-[13px]">{esperan} en este teléfono</span></span>
          <Icono n="seguir" />
        </Link>
      )}
      <SelectorSede {...sede} />
      <div className="flex gap-2.5">
        {([[equipos.length, 'En la sede', 'text-[#1D1420]'], [hechos, 'Revisados hoy', 'text-[#17663A]'], [equipos.filter(conAlerta).length, 'Con alerta', 'text-[#B42318]']] as const).map(([n, t, c]) => (
          <div key={t} className="flex-1 rounded-2xl border border-[#E4DCE6] bg-white p-3">
            <div className={`text-[26px] font-extrabold ${c}`}>{n}</div><div className="text-xs font-semibold text-[#5E5463]">{t}</div>
          </div>
        ))}
      </div>
      <Tarjeta>
        <div className="mb-1.5 flex justify-between text-[13px] font-semibold"><span>{hechos} de {equipos.length} equipos revisados hoy</span><span className="text-[#5E5463]">{avance} %</span></div>
        <div className="h-2.5 rounded-full bg-[#EFEAF0]"><div className="h-2.5 rounded-full bg-[#6B2370]" style={{ width: `${avance}%` }} /></div>
        <div className="mt-3.5 flex gap-2.5">
          <Link href="/tecnico/plano" className="flex h-[52px] flex-1 items-center justify-center gap-2 rounded-[14px] border-[1.5px] border-[#6B2370] font-bold text-[#6B2370]"><Icono n="plano" />Ver plano</Link>
          <Link href="/tecnico/escanear" className="flex h-[52px] flex-1 items-center justify-center gap-2 rounded-[14px] bg-[#6B2370] font-bold text-white"><Icono n="escanear" />Escanear</Link>
        </div>
      </Tarjeta>
      <Tarjeta>
        <h2 className="mb-1.5 font-bold">Faltan en esta sede ({pendientes.length})</h2>
        {pendientes.slice(0, 30).map((e) => <FilaEquipo key={e.id} e={e} />)}
        {!pendientes.length && <p className="text-sm text-[#5E5463]">No queda nada pendiente aquí.</p>}
      </Tarjeta>
      <p className="text-center text-xs text-[#5E5463]">Datos descargados: {momento(viaje.descargado)}</p>
      {aviso && <p role="status" className="text-center text-sm font-bold">{aviso}</p>}
      <button type="button" onClick={() => { setAviso('Actualizando…'); descargar().then(() => setAviso('Datos actualizados.')).catch(() => setAviso('No se pudo actualizar. Revisa la señal.')) }}
        className="flex h-[52px] items-center justify-center gap-2 rounded-[14px] border-[1.5px] border-[#6B2370] bg-white font-bold text-[#6B2370]"><Icono n="reintentar" />Actualizar datos</button>
      <button type="button" onClick={() => {
        if (esperan && !confirm('Hay registros sin enviar. Quedan guardados y salen cuando su técnico vuelva a entrar. ¿Cerrar sesión?')) return
        salir().then(() => router.push('/tecnico'))
      }} className="h-11 text-sm font-semibold text-[#5E5463] underline">Cerrar sesión</button>
    </Pantalla>
  )
}

export default function Inicio() {
  return <ConViaje>{(c) => <Contenido {...c} />}</ConViaje>
}
