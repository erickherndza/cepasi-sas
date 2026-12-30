'use client'
import Link from 'next/link'
import { useState } from 'react'
import { useCola } from './cola'

const TRAZOS = {
  extintor: <><path d="M9 8h6v12a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1z" /><path d="M12 8V5M12 5h4l2-2M10 5h2" /></>,
  sinSenal: <><path d="M3 3l18 18" /><path d="M8.5 16.5a5 5 0 0 1 7 0" /><path d="M5 12.6a10 10 0 0 1 5-2.7" /><path d="M19 12.6a10 10 0 0 0-2.4-1.7" /><path d="M2 8.8a15 15 0 0 1 4.2-2.7" /><path d="M22 8.8A15 15 0 0 0 10.7 5" /><path d="M12 20h.01" /></>,
  seguir: <path d="M9 5l7 7-7 7" />,
  volver: <path d="M15 5l-7 7 7 7" />,
  lugar: <><path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z" /><circle cx="12" cy="9" r="2.5" /></>,
  plano: <><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z" /><path d="M9 4v14M15 6v14" /></>,
  escanear: <><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3" /><path d="M7 12h10" /></>,
  inicio: <><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /><path d="M10 21v-6h4v6" /></>,
  alertas: <><path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4l2-2z" /><path d="M10 20a2 2 0 0 0 4 0" /></>,
  envios: <><path d="M7 18a5 5 0 1 1 1-9.9A6 6 0 0 1 19.5 10 4 4 0 0 1 18 18" /><path d="M12 12v8M9 15l3-3 3 3" /></>,
  cerrar: <path d="M6 6l12 12M18 6 6 18" />,
  listo: <path d="M5 12.5 10 17 19 7" />,
  teclado: <><rect x="2" y="6" width="20" height="12" rx="2" /><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10" /></>,
  reloj: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  aviso: <><path d="M12 3 2 20h20z" /><path d="M12 10v4M12 17h.01" /></>,
  camara: <><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>,
  reintentar: <><path d="M20 11a8 8 0 0 0-14.6-4.5L4 8" /><path d="M4 4v4h4" /><path d="M4 13a8 8 0 0 0 14.6 4.5L20 16" /><path d="M20 20v-4h-4" /></>,
  recibo: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6" /></>,
}

export type NombreIcono = keyof typeof TRAZOS

export function Icono({ n, t = 20, c = '' }: { n: NombreIcono; t?: number; c?: string }) {
  return (
    <svg width={t} height={t} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={`flex-none ${c}`}>
      {TRAZOS[n]}
    </svg>
  )
}

export const SinSenal = () => (
  <span className="flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#FFE3A3] px-2.5 py-1.5 text-xs font-bold text-[#4A2E00]">
    <Icono n="sinSenal" t={14} />Sin señal
  </span>
)

const COLORES = {
  morado: 'bg-[#F3E8F4] text-[#3B0F3F]', verde: 'bg-[#E3F4EA] text-[#17663A]',
  ambar: 'bg-[#FFF1D6] text-[#7A4A00]', rojo: 'bg-[#FDE7E5] text-[#B42318]',
}
export type Color = keyof typeof COLORES

export const Etiqueta = ({ color, children }: { color: Color; children: React.ReactNode }) => (
  <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${COLORES[color]}`}>{children}</span>
)

export const Cuadro = ({ color, n }: { color: Color; n: NombreIcono }) => (
  <span className={`flex size-11 flex-none items-center justify-center rounded-xl ${COLORES[color]}`}><Icono n={n} t={22} /></span>
)

export const Tarjeta = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => (
  <section className={`rounded-[18px] border border-[#E4DCE6] bg-white p-4 ${className}`}>{children}</section>
)

export const Pendiente = ({ children }: { children: React.ReactNode }) => (
  <div className="rounded-[14px] border border-dashed border-[#C98A12] bg-[#FFF7E6] px-3.5 py-3 text-[13px] leading-snug text-[#4A2E00]">
    <strong className="mb-0.5 block text-xs uppercase tracking-wide">Pendiente de Cepasi</strong>{children}
  </div>
)

function Menu({ activo }: { activo: string }) {
  const envios = useCola().length
  const enlace = (id: string, href: string, n: NombreIcono, texto: string, numero?: number) => (
    <Link href={href} aria-current={activo === id ? 'page' : undefined}
      className={`relative flex min-h-[60px] flex-1 flex-col items-center justify-center gap-[3px] rounded-[14px] text-xs font-semibold ${activo === id ? 'bg-[#F3E8F4] text-[#3B0F3F]' : 'text-[#5E5463]'}`}>
      <Icono n={n} t={22} />{texto}
      {!!numero && <span className="absolute left-1/2 top-1 ml-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#B42318] px-1.5 text-[11px] font-bold text-white">{numero}</span>}
    </Link>
  )
  return (
    <nav aria-label="Menú principal" className="flex flex-none items-start gap-0.5 border-t border-[#E4DCE6] bg-white px-2 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
      {enlace('inicio', '/tecnico/inicio', 'inicio', 'Inicio')}
      {enlace('plano', '/tecnico/plano', 'plano', 'Plano')}
      <Link href="/tecnico/escanear" className="-mt-[26px] flex flex-1 flex-col items-center gap-[3px] text-xs font-bold text-[#3B0F3F]">
        <span className="flex size-[68px] items-center justify-center rounded-full border-[5px] border-[#F6F3F7] bg-[#6B2370] text-white"><Icono n="escanear" t={28} /></span>Escanear
      </Link>
      {enlace('alertas', '/tecnico/alertas', 'alertas', 'Alertas', 4)}
      {enlace('envios', '/tecnico/envios', 'envios', 'Envíos', envios)}
    </nav>
  )
}

export function Pantalla({ sobre, titulo, atras, menu, pie, children }: {
  sobre: string; titulo: string; atras?: string; menu?: 'inicio' | 'plano' | 'alertas' | 'envios' | 'ficha'; pie?: React.ReactNode; children: React.ReactNode
}) {
  return (
    <>
      <header className="flex flex-none items-center gap-2 bg-[#3B0F3F] px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] text-white">
        {atras && <Link href={atras} aria-label="Volver" className="-ml-2 flex size-12 items-center justify-center rounded-xl"><Icono n="volver" t={26} /></Link>}
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-medium text-[#E7D3E9]">{sobre}</div>
          <h1 className="truncate text-[19px] font-bold">{titulo}</h1>
        </div>
        <SinSenal />
      </header>
      <main className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 *:flex-none">{children}</main>
      {pie && <div className="flex flex-none flex-col gap-2 border-t border-[#E4DCE6] bg-white px-4 pt-3 pb-[max(1.125rem,env(safe-area-inset-bottom))]">{pie}</div>}
      {menu && <Menu activo={menu} />}
    </>
  )
}

export const BOTON = 'flex h-[60px] items-center justify-center gap-2.5 rounded-2xl text-lg font-bold'

/** Fotos de la demostración: se ven en pantalla pero no se guardan ni se suben. */
export function Fotos({ texto, alCambiar }: { texto: string; alCambiar: (n: number) => void }) {
  const [fotos, setFotos] = useState<string[]>([])
  return (
    <div className="flex flex-wrap gap-2.5">
      {fotos.map((url, i) => <img key={url} src={url} alt={`Foto ${i + 1}`} className="size-24 rounded-[14px] object-cover" />)}
      <label className="flex h-24 min-w-32 flex-1 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[14px] border-2 border-dashed border-[#CFC3D2] bg-white text-[15px] font-bold text-[#3B0F3F]">
        <Icono n="camara" t={24} />{texto}
        <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => {
          const archivo = e.target.files?.[0]
          if (!archivo) return
          const nuevas = [...fotos, URL.createObjectURL(archivo)]
          setFotos(nuevas)
          alCambiar(nuevas.length)
        }} />
      </label>
    </div>
  )
}
