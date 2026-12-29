'use client'
import { useRef, useState } from 'react'
import { DetalleExtintor } from '../../../componentes/detalle'
import { Migas } from '../../../componentes/migas'
import { type Equipo, Espera, situacion, useApi } from '../../../componentes/panel'
import { type Sede, Ubicacion } from '../../../componentes/ubicacion'

type SedeConPlanos = Sede & { empresa: string; planos: { id: string; nombre: string; ruta: string }[] }

const boton = 'rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-gray-100 disabled:text-gray-400 disabled:hover:bg-white'
// El color del punto según lo que se muestra como estado.
const PUNTO: Record<string, string> = {
  Operativo: 'bg-green-600', 'Por vencer': 'bg-amber-400', 'Inspección pendiente': 'bg-amber-400',
  Vencido: 'bg-red-600', Utilizado: 'bg-red-600', 'Con falla': 'bg-red-600', 'En servicio': 'bg-blue-600',
}
const punto = (e: Equipo) => PUNTO[situacion(e)[0]] ?? 'bg-gray-500'
const LEYENDA = [['bg-green-600', 'Al día'], ['bg-amber-400', 'Por vencer o sin inspeccionar'],
  ['bg-red-600', 'Vencido, usado o con falla'], ['bg-blue-600', 'En servicio (taller)'], ['bg-gray-500', 'Sin instalar o de baja']]

const Pronto = ({ children }: { children: React.ReactNode }) =>
  <button type="button" disabled title="Pronto" className={boton}>{children}</button>

export default function Planos() {
  const { datos: sedes, error, recargar } = useApi<SedeConPlanos[]>('/panel/sedes')
  const [elegida, setElegida] = useState('')
  // Se abre en la primera sede que tenga plano.
  const sede = sedes?.find((s) => s.id === elegida) ?? sedes?.find((s) => s.planos.length) ?? sedes?.[0]
  return (
    <>
      <Migas ruta={[['Planos y ubicaciones']]} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Planos y ubicaciones</h1>
          <p className="text-sm text-gray-600">Planos de cada sede y ubicación de sus equipos</p>
        </div>
        <div className="flex flex-wrap gap-2"><Pronto>＋ Ubicar equipo</Pronto><Pronto>＋ Subir plano</Pronto></div>
      </div>
      {!sedes ? <Espera error={error} /> : !sede ? <p className="text-gray-600">No hay sedes registradas.</p> : (
        <>
          <label className="block max-w-xl text-sm font-medium">Cliente y sede
            <select value={sede.id} onChange={(e) => setElegida(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2">
              {sedes.map((s) => <option key={s.id} value={s.id}>{s.empresa} · {s.nombre}{s.planos.length ? ' (con plano)' : ''}</option>)}
            </select>
          </label>
          <Vista key={sede.id} sede={sede} alGuardar={recargar} />
        </>
      )}
    </>
  )
}

function Vista({ sede, alGuardar }: { sede: SedeConPlanos; alGuardar: () => void }) {
  const { datos: equipos, error, recargar } = useApi<Equipo[]>(`/panel/sedes/${sede.id}/equipos`)
  const [planoId, setPlanoId] = useState(sede.planos[0]?.id)
  const [zoom, setZoom] = useState(1)
  const [texto, setTexto] = useState('')
  const [estado, setEstado] = useState('')
  const [marcado, setMarcado] = useState('')
  const [abierto, setAbierto] = useState('')
  const visor = useRef<HTMLDivElement>(null)
  const plano = sede.planos.find((p) => p.id === planoId)

  const buscado = texto.trim().toLowerCase()
  const lista = (equipos ?? []).filter((e) => (!estado || situacion(e)[0] === estado) &&
    [e.numero, e.articulo, e.datos.marca, e.ubicacion].join(' ').toLowerCase().includes(buscado))
  const ubicados = lista.filter((e) => e.plano_id === planoId && e.pos_x !== null && e.pos_y !== null)

  const marcar = (e: Equipo) => {
    setMarcado(e.id)
    if (e.plano_id && e.plano_id !== planoId) setPlanoId(e.plano_id)
    // Espera a que se dibuje el punto para traerlo a la vista.
    requestAnimationFrame(() => document.getElementById(`punto-${e.id}`)?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }))
  }

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
      {abierto && <DetalleExtintor id={abierto} alCerrar={() => setAbierto('')} alCambiar={recargar} />}
      <div className="space-y-5">
        <section aria-label="Plano" className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <h2 className="mb-3 text-lg font-semibold">{plano ? `Plano: ${plano.nombre}` : 'Sin plano cargado'}</h2>
          {!plano ? <p className="rounded-lg bg-slate-50 p-4 text-sm text-gray-600">Esta sede todavía no tiene plano.</p> : (
            <div ref={visor} className="flex flex-col gap-3 bg-white [&:fullscreen]:p-4">
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" className={boton} aria-label="Acercar" disabled={zoom >= 4} onClick={() => setZoom(zoom + 0.5)}>＋</button>
                <button type="button" className={boton} aria-label="Alejar" disabled={zoom <= 1} onClick={() => setZoom(zoom - 0.5)}>－</button>
                <span className="w-12 text-sm text-gray-600">{zoom * 100}%</span>
                <button type="button" className={boton} onClick={() => (document.fullscreenElement ? document.exitFullscreen() : visor.current?.requestFullscreen())}>⛶ Pantalla completa</button>
                {sede.planos.length > 1 && (
                  <select aria-label="Plano de la sede" value={planoId} onChange={(e) => setPlanoId(e.target.value)} className={boton}>
                    {sede.planos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                  </select>
                )}
              </div>
              <div className="max-h-[70vh] min-h-0 overflow-auto rounded-lg border border-gray-200">
                <div className="relative min-w-[40rem]" style={{ width: `${zoom * 100}%` }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={plano.ruta} alt={`Plano: ${plano.nombre}`} className="block w-full" />
                  {ubicados.map((e) => (
                    <button key={e.id} id={`punto-${e.id}`} type="button" onClick={() => setMarcado(e.id)}
                      aria-label={`${e.numero}, ${situacion(e)[0]}`} title={`${e.numero} · ${e.articulo} · ${situacion(e)[0]}`}
                      style={{ left: `${e.pos_x}%`, top: `${e.pos_y}%` }}
                      className={`absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow ${punto(e)} ${marcado === e.id ? 'z-10 scale-150 ring-2 ring-[#3f0f40]' : ''}`}>
                      {(marcado === e.id || zoom >= 2.5) && <span className="absolute left-full top-1/2 ml-1 -translate-y-1/2 whitespace-nowrap rounded bg-white/90 px-1 text-[10px] font-semibold">{e.numero}</span>}
                    </button>
                  ))}
                </div>
              </div>
              <dl aria-label="Cajetín del plano" className="ml-auto grid w-full max-w-xl grid-cols-3 border-l border-t border-black text-xs">
                {[['Cliente', sede.empresa], ['Sede', sede.nombre], ['Plano', plano.nombre]].map(([titulo, valor]) => (
                  <div key={titulo} className="border-b border-r border-black px-2 py-1"><dt className="text-gray-600">{titulo}</dt><dd className="text-sm font-semibold uppercase">{valor}</dd></div>
                ))}
              </dl>
            </div>
          )}
          <ul aria-label="Leyenda del plano" className="mt-3 flex flex-wrap gap-4 text-sm text-gray-600">
            {LEYENDA.map(([color, nombre]) => <li key={nombre} className="flex items-center gap-1.5"><span aria-hidden className={`size-3 rounded-full ${color}`} />{nombre}</li>)}
          </ul>
        </section>
        <section aria-label="Ubicación de la sede" className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <h2 className="mb-3 text-lg font-semibold">Cómo llegar a la sede</h2>
          <Ubicacion sede={sede} alGuardar={alGuardar} />
        </section>
      </div>

      <section aria-label="Equipos de la sede" className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <h2 className="text-lg font-semibold">Equipos registrados ({equipos ? lista.length : '…'})</h2>
        <div className="mt-3 space-y-2">
          <input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Buscar equipo o ubicación"
            placeholder="Buscar equipo o ubicación…" className="w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm" />
          <select aria-label="Filtrar por estado" value={estado} onChange={(e) => setEstado(e.target.value)} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm">
            <option value="">Todos los estados</option>
            {[...new Set((equipos ?? []).map((e) => situacion(e)[0]))].sort().map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        {!equipos ? <Espera error={error} /> : !lista.length ? <p className="mt-3 text-sm text-gray-600">No hay equipos.</p> : (
          <ul className="mt-3 max-h-[70vh] space-y-2 overflow-y-auto">
            {lista.map((e) => {
              const [nombre, color] = situacion(e)
              return (
                <li key={e.id} className={`rounded-lg border p-3 ${marcado === e.id ? 'border-[#3f0f40] bg-slate-50' : 'border-gray-200'}`}>
                  <button type="button" onClick={() => marcar(e)} aria-pressed={marcado === e.id} className="block w-full text-left">
                    <span className="flex items-center gap-2 font-semibold"><span aria-hidden className={`size-2.5 rounded-full ${punto(e)}`} />{e.numero}</span>
                    <span className="block text-sm text-gray-600">{e.articulo}</span>
                    <span className="block text-sm text-gray-600">{e.ubicacion ?? 'Sin ubicación específica'}{!e.plano_id && sede.planos.length > 0 && ' · no está en el plano'}</span>
                  </button>
                  <span className="mt-2 flex items-center justify-between gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${color}`}>{nombre}</span>
                    <button type="button" onClick={() => setAbierto(e.id)} className="text-sm text-blue-700 hover:underline">Abrir ficha</button>
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
