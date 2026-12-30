import Link from 'next/link'

// Las secciones que ya tienen pantalla.
const SECCIONES: [string, string][] = [
  ['Panel general', '/panel'], ['Alertas y vencidos', '/panel/alertas'], ['Avisos por correo', '/panel/avisos'], ['Clientes', '/panel/clientes'],
  ['Inventario', '/panel/equipos'], ['Planos y ubicaciones', '/panel/planos'], ['Códigos QR', '/panel/codigos'], ['Técnicos y PIN', '/panel/tecnicos'], ['Reportes por confirmar', '/panel/reportes'],
]

/** Dónde está uno y por dónde volver. `ruta` va después de Inicio; el último paso es la pantalla actual. */
export function Migas({ ruta = [] }: { ruta?: [string, string?][] }) {
  const pasos: [string, string?][] = [['Inicio', '/panel'], ...ruta]
  return (
    <div className="-mx-4 -mt-4 flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 bg-white px-4 py-2.5 md:-mx-6 md:-mt-6 md:px-6 print:hidden">
      <nav aria-label="Ruta de navegación">
        <ol className="flex flex-wrap items-center gap-x-2 text-sm">
          {pasos.map(([texto, href], i) => (
            <li key={texto} className="flex items-center gap-x-2">
              {i > 0 && <span aria-hidden className="text-gray-400">›</span>}
              {i === pasos.length - 1 || !href
                ? <span aria-current={i === pasos.length - 1 ? 'page' : undefined} className="font-semibold">{texto}</span>
                : <Link href={href} className="text-blue-700 hover:underline">{texto}</Link>}
            </li>
          ))}
        </ol>
      </nav>
      <details className="relative text-sm" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false }}>
        <summary className="cursor-pointer list-none rounded-lg border border-gray-300 px-3 py-1 font-medium hover:bg-gray-100">Ir a ▾</summary>
        <ul className="absolute right-0 z-20 mt-1 w-56 rounded-lg border border-gray-200 bg-white py-1 shadow-lg">
          {SECCIONES.map(([texto, href]) => (
            <li key={href}><Link href={href} onClick={(e) => { e.currentTarget.closest('details')!.open = false }} className="block px-3 py-1.5 hover:bg-slate-100">{texto}</Link></li>
          ))}
        </ul>
      </details>
    </div>
  )
}
