'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

// Nombre y destino. Sin destino se muestra apagado.
export type Menu = [string, [string, string?, number?][]][]

const PANEL: Menu = [
  ['📌 General', [['panel-general', '/panel'], ['alertas-y-vencidos', '/panel/alertas'], ['avisos-por-correo', '/panel/avisos']]],
  ['🛠️ Técnicos y PWA', [['técnicos-y-pin', '/panel/tecnicos'], ['estado-técnicos-campo'], ['descargas-de-viaje'], ['cola-de-envío']]],
  ['🧯 Administración', [['clientes', '/panel/clientes'], ['inventario-extintores', '/panel/equipos'], ['planos-y-ubicaciones', '/panel/planos'], ['códigos-qr', '/panel/codigos']]],
  ['📝 Reportes y eventos', [['motor-de-eventos'], ['reportes-por-confirmar', '/panel/reportes'], ['buzón-de-clientes']]],
  ['🚀 Fase 2', [['rutas-y-bitácoras'], ['ventas-y-catálogo']]],
]

/** Cabecera, menú lateral y pie que comparten el panel y la ficha pública. */
export function Marco({ menu, etiqueta, derecha, centro, arriba, abajo, estado, children }: {
  menu: Menu; etiqueta: string; derecha: React.ReactNode; centro: React.ReactNode; children: React.ReactNode
  arriba?: React.ReactNode; abajo?: React.ReactNode; estado?: React.ReactNode
}) {
  const actual = usePathname()
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-gray-900">
      <header className="flex print:hidden items-center gap-4 bg-[#350d36] px-4 py-2 text-white">
        <div className="shrink-0 md:w-52">
          <Link href="/panel" className="text-lg font-bold">Cepasi 🧯</Link>
          {estado}
        </div>
        <div className="min-w-0 flex-1">{centro}</div>
        <div className="shrink-0 text-right text-xs leading-tight">{derecha}</div>
      </header>
      <div className="flex flex-1 flex-col md:flex-row">
        <nav aria-label={etiqueta} className="print:hidden flex shrink-0 overflow-x-auto whitespace-nowrap bg-[#3f0f40] px-2 py-2 text-sm text-white/90 md:block md:w-60 md:whitespace-normal md:py-3">
          {arriba}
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
          {abajo}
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
  const [cifras, setCifras] = useState<{ alertas: number; reportes: number; urgentes: number; tecnicos: { nombre: string; ultimo_envio: string | null }[] }>()
  const [conectado, setConectado] = useState(true)
  const [favorita, setFavorita] = useState(false)
  useEffect(() => {
    const leer = () => setFavorita(localStorage.getItem('favorita:/panel/codigos') === 'si')
    leer()
    window.addEventListener('cepasi:favorita', leer)
    return () => window.removeEventListener('cepasi:favorita', leer)
  }, [])
  // Si falla, el menú queda sin números; la pantalla ya informa el error.
  const [cambios, setCambios] = useState(0)
  useEffect(() => {
    const contar = () => setCambios((n) => n + 1)
    window.addEventListener('cepasi:cambio', contar)
    window.addEventListener('focus', contar)
    return () => { window.removeEventListener('cepasi:cambio', contar); window.removeEventListener('focus', contar) }
  }, [])
  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/panel/resumen`)
      .then((r) => { setConectado(r.ok); return r.ok ? r.json() : undefined }).then(setCifras).catch(() => setConectado(false))
  }, [actual, cambios])
  const avisos: Record<string, number | undefined> = { '/panel/alertas': cifras?.alertas, '/panel/reportes': cifras?.reportes }
  const menu: Menu = PANEL.map(([grupo, enlaces]) => [grupo, enlaces.map(([nombre, href]) => [nombre, href, avisos[href ?? '']])])
  const icono = 'grid size-8 shrink-0 place-items-center rounded-md hover:bg-white/10 disabled:text-white/40 disabled:hover:bg-transparent'
  const acceso = 'flex items-center gap-2 rounded-md px-3 py-1 hover:bg-white/10'
  return (
    <Marco menu={menu} etiqueta="Panel"
      estado={<p className="flex items-center gap-1.5 text-xs text-white/80"><span aria-hidden className={`size-2 rounded-full ${conectado ? 'bg-green-400' : 'bg-red-400'}`} />{conectado ? 'En línea' : 'Sin conexión'}</p>}
      arriba={
        <div className="hidden border-b border-white/15 pb-3 md:mb-3 md:block">
          <Link href="/panel" className={acceso}><span aria-hidden>☰</span> Hilos de actividad</Link>
          <Link href="/panel/alertas" className={acceso}><span aria-hidden>🔔</span> Alertas críticas{cifras && ` (${cifras.urgentes})`}</Link>
          <Link href="/panel" className={acceso}><span aria-hidden>▤</span> Panel de Cepasi</Link>
          <Link href="/panel/planos" className={acceso}><span aria-hidden>🗀</span> Archivos y planos</Link>
          {favorita && <Link href="/panel/codigos" className={acceso}><span aria-hidden>★</span> códigos-qr</Link>}
        </div>
      }
      abajo={!!cifras?.tecnicos.length && (
        <div className="hidden md:block">
          <p className="px-2 pb-1 text-xs font-bold uppercase text-white/60">▾ Técnicos</p>
          <ul>
            {cifras.tecnicos.map((t) => (
              <li key={t.nombre} className="px-3 py-1">
                {t.nombre}
                <span className="block text-xs text-white/60">{t.ultimo_envio
                  ? `Último registro: ${new Date(t.ultimo_envio).toLocaleDateString('es-DO', { timeZone: 'America/Santo_Domingo' })}` : 'Sin registros'}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      derecha={<span className="flex items-center gap-1">
        <button type="button" disabled title="Ayuda: pronto" aria-label="Ayuda" className={`${icono} hidden sm:grid`}>?</button>
        <button type="button" disabled title="Configuración: pronto" aria-label="Configuración" className={`${icono} hidden sm:grid`}>⚙</button>
        <Link href="/panel/alertas" aria-label="Alertas" title="Alertas" className={`${icono} relative`}>🔔
          {!!cifras?.urgentes && <span className="absolute -right-1 -top-1 rounded-full bg-orange-500 px-1 text-[10px] font-bold leading-4">{cifras.urgentes}</span>}
        </Link>
        <span aria-hidden className="ml-2 grid size-8 place-items-center rounded-md bg-white/20 font-bold">SP</span>
        <span className="hidden text-left sm:block">Sesión local<br />de prueba</span>
      </span>}
      centro={
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Atrás" title="Atrás" onClick={() => ir.back()} className={`${icono} hidden sm:grid`}>←</button>
          <button type="button" aria-label="Adelante" title="Adelante" onClick={() => ir.forward()} className={`${icono} hidden sm:grid`}>→</button>
          <button type="button" aria-label="Recargar" title="Recargar" onClick={() => window.location.reload()} className={`${icono} hidden sm:grid`}>⟳</button>
          <form role="search" className="min-w-0 flex-1" onSubmit={(e) => {
            e.preventDefault()
            ir.push(`/panel/equipos?q=${encodeURIComponent(String(new FormData(e.currentTarget).get('q')))}`)
          }}>
            <input name="q" aria-label="Buscar extintor" placeholder="Buscar en Cepasi (extintores, plantas, clientes…)"
              className="w-full max-w-2xl rounded-md bg-white/15 px-3 py-1.5 text-sm placeholder:text-white/70" />
          </form>
        </div>
      }>{children}</Marco>
  )
}
