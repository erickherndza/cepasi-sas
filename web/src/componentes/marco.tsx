'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

// Nombre y destino. Sin destino se muestra apagado.
export type Menu = [string, [string, string?, number?][]][]

const PANEL: Menu = [
  ['📌 General', [['panel-general', '/panel'], ['alertas-y-vencidos', '/panel/alertas'], ['avisos-por-correo', '/panel/avisos']]],
  ['🛠️ Técnicos y PWA', [['estado-técnicos-campo'], ['descargas-de-viaje'], ['cola-de-envío']]],
  ['🧯 Administración', [['clientes', '/panel/clientes'], ['inventario-extintores', '/panel/equipos'], ['planos-y-ubicaciones', '/panel/planos'], ['códigos-qr', '/panel/codigos']]],
  ['📝 Reportes y eventos', [['reportes-por-confirmar', '/panel/reportes'], ['buzón-de-clientes']]],
  ['🚀 Fase 2', [['rutas-y-bitácoras'], ['ventas-y-catálogo']]],
]

/** Cabecera, menú lateral y pie que comparten el panel y la ficha pública. */
export function Marco({ menu, etiqueta, derecha, centro, children }: {
  menu: Menu; etiqueta: string; derecha: React.ReactNode; centro: React.ReactNode; children: React.ReactNode
}) {
  const actual = usePathname()
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-gray-900">
      <header className="flex print:hidden items-center gap-4 bg-[#350d36] px-4 py-2 text-white">
        <Link href="/panel" className="shrink-0 text-lg font-bold md:w-52">Cepasi 🧯</Link>
        <div className="min-w-0 flex-1">{centro}</div>
        <div className="shrink-0 text-right text-xs leading-tight">{derecha}</div>
      </header>
      <div className="flex flex-1 flex-col md:flex-row">
        <nav aria-label={etiqueta} className="print:hidden flex shrink-0 overflow-x-auto whitespace-nowrap bg-[#3f0f40] px-2 py-2 text-sm text-white/90 md:block md:w-60 md:whitespace-normal md:py-3">
          {menu.map(([grupo, enlaces]) => (
            <div key={grupo} className="flex md:mb-4 md:block">
              <p className="hidden px-2 pb-1 text-xs font-bold uppercase text-white/60 md:block">{grupo}</p>
              {enlaces.map(([nombre, href, aviso]) => href ? (
                <Link key={nombre} href={href} aria-current={actual === href ? 'page' : undefined}
                  className={`flex justify-between gap-2 rounded-md px-3 py-1 hover:bg-white/10 ${actual === href ? 'bg-white/20 font-semibold' : ''}`}>
                  <span># {nombre}</span>
                  {!!aviso && <span className="rounded-full bg-orange-500 px-2 text-xs font-bold leading-5 text-white">{aviso}</span>}
                </Link>
              ) : (
                <span key={nombre} className="hidden justify-between px-3 py-1 text-white/40 md:flex"># {nombre}<small>Pronto</small></span>
              ))}
            </div>
          ))}
        </nav>
        <main className="min-w-0 flex-1 space-y-5 p-4 md:p-6">{children}</main>
      </div>
      <footer className="print:hidden flex flex-wrap justify-between gap-2 border-t border-white/10 bg-[#350d36] px-4 py-3 text-xs text-white/80">
        <span>Cepasi · Seguridad industrial y salud ocupacional · República Dominicana</span>
        <span>En una emergencia llame al <a href="tel:911" className="font-bold text-white underline">9-1-1</a></span>
      </footer>
    </div>
  )
}

export function MarcoPanel({ children }: { children: React.ReactNode }) {
  const ir = useRouter()
  const actual = usePathname()
  const [cifras, setCifras] = useState<{ alertas: number; reportes: number }>()
  // Si falla, el menú queda sin números; la pantalla ya informa el error.
  const [cambios, setCambios] = useState(0)
  useEffect(() => {
    const contar = () => setCambios((n) => n + 1)
    window.addEventListener('cepasi:cambio', contar)
    return () => window.removeEventListener('cepasi:cambio', contar)
  }, [])
  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/panel/resumen`)
      .then((r) => (r.ok ? r.json() : undefined)).then(setCifras).catch(() => {})
  }, [actual, cambios])
  const avisos: Record<string, number | undefined> = { '/panel/alertas': cifras?.alertas, '/panel/reportes': cifras?.reportes }
  const menu: Menu = PANEL.map(([grupo, enlaces]) => [grupo, enlaces.map(([nombre, href]) => [nombre, href, avisos[href ?? '']])])
  return (
    <Marco menu={menu} etiqueta="Panel" derecha={<span className="flex items-center gap-2">
      <span aria-hidden className="grid size-8 place-items-center rounded-md bg-white/20 font-bold">SP</span>
      <span className="hidden text-left sm:block">Sesión local<br />de prueba</span>
    </span>} centro={
      <form role="search" onSubmit={(e) => {
        e.preventDefault()
        ir.push(`/panel/equipos?q=${encodeURIComponent(String(new FormData(e.currentTarget).get('q')))}`)
      }}>
        <input name="q" aria-label="Buscar extintor" placeholder="Buscar extintor, planta o cliente…"
          className="w-full max-w-2xl rounded-md bg-white/15 px-3 py-1.5 text-sm placeholder:text-white/70" />
      </form>
    }>{children}</Marco>
  )
}
