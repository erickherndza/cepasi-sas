'use client'
import Link from 'next/link'
import { useState } from 'react'
import { Clases } from './clases'
import { DetalleExtintor } from './detalle'
import { AMBAR, AZUL, dia, type Equipo, fecha, GRIS, NARANJA, situacion, VERDE } from './panel'

const boton = 'rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-gray-100 disabled:text-gray-400'
// Una celda que empiece con = + - @ se ejecutaría como fórmula al abrirla en Excel.
const celda = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replaceAll('"', '""')}"`

function exportar(lista: Equipo[]) {
  const filas = [['Cliente', 'Sede', 'Código', 'Tipo', 'Marca', 'Ubicación', 'Última inspección', 'Próxima inspección', 'Próximo mantenimiento', 'Estado'],
    ...lista.map((e) => [e.empresa ?? '', e.planta ?? '', e.numero, e.articulo, e.datos.marca ?? '', e.ubicacion ?? '',
      e.ultima_revision ? fecha(dia(e.ultima_revision)) : '', fecha(e.proxima_inspeccion), fecha(e.proximo), situacion(e)[0]])]
  const url = URL.createObjectURL(new Blob(['\ufeff' + filas.map((f) => f.map(celda).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }))
  Object.assign(document.createElement('a'), { href: url, download: 'inventario-extintores.csv' }).click()
  URL.revokeObjectURL(url)
}

const etiquetas = (lista: Equipo[]) =>
  `/panel/etiquetas?e=${encodeURIComponent(lista.filter((e) => e.codigo).map((e) => `${e.codigo}:${e.numero}`).join(','))}`

function Filtro({ titulo, valor, cambiar, opciones }: { titulo: string; valor: string; cambiar: (v: string) => void; opciones: string[] }) {
  return (
    <label className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm">
      {titulo}:{' '}
      <select value={valor} onChange={(e) => cambiar(e.target.value)} className="bg-transparent font-medium">
        <option value="">Todos</option>
        {opciones.map((o) => <option key={o}>{o}</option>)}
      </select>
    </label>
  )
}

export function Inventario({ equipos, conCliente = false, busqueda = '', alCambiar }: { equipos: Equipo[]; conCliente?: boolean; busqueda?: string; alCambiar: () => void }) {
  const [abierto, setAbierto] = useState('')
  const [texto, setTexto] = useState(busqueda)
  const [cliente, setCliente] = useState('')
  const [sede, setSede] = useState('')
  const [tipo, setTipo] = useState('')
  const [estado, setEstado] = useState('')
  const [pagina, setPagina] = useState(1)
  const [porPagina, setPorPagina] = useState(10)
  const [marcados, setMarcados] = useState(new Set<string>())

  const nombreCliente = (e: Equipo) => e.empresa ?? 'Sin cliente'
  const nombreSede = (e: Equipo) => e.planta ?? 'Sin sede'
  const unicos = (por: (e: Equipo) => string) => [...new Set(equipos.map(por))].sort()
  const buscado = texto.trim().toLowerCase()
  const lista = equipos.filter((e) =>
    (!cliente || nombreCliente(e) === cliente) && (!sede || nombreSede(e) === sede) && (!tipo || e.articulo === tipo) && (!estado || situacion(e)[0] === estado) &&
    [e.numero, e.articulo, e.datos.marca, e.empresa, e.planta, e.ubicacion].join(' ').toLowerCase().includes(buscado))
    // Por cliente y sede; los que están en el almacén, al final.
    .sort((a, b) => Number(!a.planta) - Number(!b.planta) || nombreCliente(a).localeCompare(nombreCliente(b), 'es') ||
      nombreSede(a).localeCompare(nombreSede(b), 'es') || a.numero.localeCompare(b.numero))
  const paginas = Math.max(1, Math.ceil(lista.length / porPagina))
  const actual = Math.min(pagina, paginas)
  const visibles = lista.slice((actual - 1) * porPagina, actual * porPagina)
  const elegidos = marcados.size ? lista.filter((e) => marcados.has(e.id)) : lista
  const filtrar = (cambiar: (v: string) => void) => (v: string) => { cambiar(v); setPagina(1); setMarcados(new Set()) }
  const marcar = (ids: string[], si: boolean) => {
    const nuevo = new Set(marcados)
    ids.forEach((id) => (si ? nuevo.add(id) : nuevo.delete(id)))
    setMarcados(nuevo)
  }
  const operativos = equipos.filter((e) => e.estado === 'operativo' && !e.vencido && !e.inspeccion_pendiente).length
  const numeros = [...new Set([1, actual - 1, actual, actual + 1, paginas])].filter((n) => n >= 1 && n <= paginas)

  return (
    <div className="space-y-4">
      <ul className="flex flex-wrap gap-2 text-sm font-medium">
        <li className="rounded-lg border border-gray-200 px-3 py-1.5">Total: {equipos.length} extintores</li>
        {unicos((e) => e.datos.agente ?? e.articulo).map((a) => (
          <li key={a} className={`rounded-lg px-3 py-1.5 ${a.startsWith('PQS') ? AMBAR : a.startsWith('Agua') ? AZUL : a.startsWith('Espuma') ? 'bg-red-100 text-red-900' : GRIS}`}>
            {a}: {equipos.filter((e) => (e.datos.agente ?? e.articulo) === a).length}
          </li>
        ))}
        <li className={`rounded-lg px-3 py-1.5 ${VERDE}`}>✓ Operativos: {operativos}</li>
        <li className={`rounded-lg px-3 py-1.5 ${NARANJA}`}>▲ En revisión o alerta: {equipos.length - operativos}</li>
      </ul>

      <div className="flex flex-wrap items-center gap-2 border-t border-gray-200 pt-4">
        <input value={texto} onChange={(e) => filtrar(setTexto)(e.target.value)} aria-label="Buscar en el inventario"
          placeholder="Buscar por cliente, sede, código, tipo…" className="min-w-56 flex-1 rounded-lg border border-gray-300 px-3 py-1.5 text-sm" />
        {conCliente && <Filtro titulo="Cliente" valor={cliente} cambiar={filtrar((v) => { setCliente(v); setSede('') })} opciones={unicos(nombreCliente)} />}
        <Filtro titulo="Sede" valor={sede} cambiar={filtrar(setSede)}
          opciones={[...new Set(equipos.filter((e) => !cliente || nombreCliente(e) === cliente).map(nombreSede))].sort()} />
        <Filtro titulo="Tipo" valor={tipo} cambiar={filtrar(setTipo)} opciones={unicos((e) => e.articulo)} />
        <Filtro titulo="Estado" valor={estado} cambiar={filtrar(setEstado)} opciones={unicos((e) => situacion(e)[0])} />
        <button type="button" className={boton} disabled={!elegidos.length} onClick={() => exportar(elegidos)}>⤓ Exportar CSV</button>
        <Link className={boton} href={etiquetas(elegidos)}>▦ Imprimir QR</Link>
        <button type="button" disabled title="Pronto" className="rounded-lg bg-indigo-700 px-3 py-1.5 text-sm font-medium text-white opacity-40">＋ Agregar extintor</button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[72rem] text-left text-sm">
          <thead className="border-y border-gray-200">
            <tr>
              <th className="py-2 pr-3"><input type="checkbox" aria-label="Marcar esta página"
                checked={visibles.length > 0 && visibles.every((e) => marcados.has(e.id))}
                onChange={(ev) => marcar(visibles.map((e) => e.id), ev.target.checked)} /></th>
              {[...(conCliente ? ['Cliente'] : []), 'Sede', 'Código', 'Tipo', 'Marca', 'Ubicación específica', 'Próxima inspección', 'Próximo mantenimiento', 'Estado', 'Acciones']
                .map((t) => <th key={t} className={`py-2 pr-3 font-semibold ${t === 'Acciones' ? 'sticky right-0 bg-white pl-2' : ''}`}>{t}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {visibles.map((e) => {
              const [nombre, color] = situacion(e)
              return (
                <tr key={e.id} className="cursor-pointer hover:bg-slate-50"
                  onClick={(ev) => { if (!(ev.target as HTMLElement).closest('a,button,input')) setAbierto(e.id) }}>
                  <td className="py-2 pr-3"><input type="checkbox" aria-label={`Marcar ${e.numero}`} checked={marcados.has(e.id)} onChange={(ev) => marcar([e.id], ev.target.checked)} /></td>
                  {conCliente && <td className="whitespace-nowrap pr-3 font-medium">{nombreCliente(e)}</td>}
                  <td className="pr-3">{nombreSede(e)}</td>
                  <td className="whitespace-nowrap pr-3"><button type="button" onClick={() => setAbierto(e.id)} className="font-semibold text-indigo-700 underline">{e.numero}</button></td>
                  <td className="pr-3"><span className="flex items-center gap-2 whitespace-nowrap">{e.articulo}<Clases clases={e.datos.clases} /></span></td>
                  <td className="whitespace-nowrap pr-3">{e.datos.marca ?? '—'}</td>
                  <td className="pr-3">{e.ubicacion ?? '—'}</td>
                  <td className={`pr-3 ${e.inspeccion_pendiente ? 'font-semibold text-amber-700' : ''}`}>{fecha(e.proxima_inspeccion)}</td>
                  <td className="pr-3">{fecha(e.proximo)}</td>
                  <td className="pr-3"><span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${color}`}>{nombre}</span></td>
                  <td className="sticky right-0 whitespace-nowrap bg-white pl-2">
                    <button type="button" onClick={() => setAbierto(e.id)} title="Ver detalle" aria-label={`Detalle de ${e.numero}`} className="px-1.5 text-base">👁</button>
                    {e.codigo && <Link href={etiquetas([e])} title="Etiqueta QR" aria-label={`QR de ${e.numero}`} className="px-1.5 text-base">▦</Link>}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {!lista.length && <p className="text-sm text-gray-600">Ningún extintor coincide.</p>}
      {abierto && <DetalleExtintor id={abierto} alCerrar={() => setAbierto('')} alCambiar={alCambiar} />}

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <p className="text-gray-600">Mostrando {lista.length ? (actual - 1) * porPagina + 1 : 0} a {Math.min(actual * porPagina, lista.length)} de {lista.length} extintores{marcados.size > 0 && ` · ${marcados.size} marcado(s): exportar e imprimir usan solo esos`}</p>
        <nav aria-label="Páginas" className="flex items-center gap-1">
          <button type="button" className={boton} disabled={actual === 1} onClick={() => setPagina(actual - 1)}>‹ Anterior</button>
          {numeros.map((n, i) => (
            <span key={n} className="flex items-center gap-1">
              {i > 0 && n - numeros[i - 1] > 1 && '…'}
              <button type="button" aria-current={n === actual ? 'page' : undefined} onClick={() => setPagina(n)}
                className={`min-w-8 rounded-md px-2 py-1 ${n === actual ? 'bg-slate-200 font-bold' : 'hover:bg-slate-100'}`}>{n}</button>
            </span>
          ))}
          <button type="button" className={boton} disabled={actual === paginas} onClick={() => setPagina(actual + 1)}>Siguiente ›</button>
        </nav>
        <label>Mostrar:{' '}
          <select value={porPagina} onChange={(e) => { setPorPagina(Number(e.target.value)); setPagina(1) }} className="rounded-lg border border-gray-300 bg-white px-2 py-1">
            {[10, 25, 50, 100].map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
      </div>
    </div>
  )
}
