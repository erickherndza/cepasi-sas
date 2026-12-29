'use client'
import { useState } from 'react'
import { AMBAR, Espera, NARANJA, AZUL, GRIS, useApi } from '../../../componentes/panel'
import { Migas } from '../../../componentes/migas'

type Reglas = { eventos: string[]; correos_cepasi: string[]; al_enlace: boolean }
type Aviso = {
  id: string; tipo: string; urgente: boolean; asunto: string; detalle: string
  cliente: string | null; sedes: string[]; para_cepasi: string[]; para_cliente: string | null
}

const EVENTOS: [string, string][] = [
  ['uso', 'Uso o descarga (urgente)'], ['falla', 'Falla en un extintor (urgente)'],
  ['por_vencer', 'Mantenimiento por vencer (30 días o menos)'], ['vencido', 'Mantenimiento vencido'],
  ['inspeccion', 'Inspección mensual pendiente'], ['reporte', 'Reporte por confirmar (solo a Cepasi)'],
]
const PASO = 20

export default function Avisos() {
  const { datos, error, recargar } = useApi<{ reglas: Reglas; avisos: Aviso[] }>('/panel/avisos')
  const [buscar, setBuscar] = useState('')
  const [ver, setVer] = useState(PASO)
  const [abierto, setAbierto] = useState('')
  const texto = buscar.trim().toLowerCase()
  const lista = datos?.avisos.filter((a) => [a.asunto, a.detalle, a.cliente, ...a.sedes].join(' ').toLowerCase().includes(texto)) ?? []
  return (
    <>
      <Migas ruta={[['Avisos por correo']]} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Avisos por correo</h1>
          <p className="text-sm text-gray-600">Notificaciones para Cepasi y sus clientes</p>
        </div>
        <input type="search" value={buscar} onChange={(e) => { setBuscar(e.target.value); setVer(PASO) }}
          aria-label="Buscar avisos" placeholder="Buscar avisos…" className="w-full max-w-xs rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm" />
      </div>
      <p className={`rounded-lg px-4 py-2 text-sm ${AMBAR}`}>
        <strong>El envío todavía no está activo: no ha salido ningún correo.</strong> Esta es la lista de lo que saldría hoy con las reglas guardadas.
      </p>
      {!datos ? <Espera error={error} /> : (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
          <section aria-label="Avisos preparados">
            <h2 className="mb-3 text-lg font-semibold">Avisos preparados ({lista.length})</h2>
            {!lista.length && <p className="text-gray-600">{texto ? 'Ningún aviso coincide.' : 'No hay avisos con estas reglas.'}</p>}
            <ul className="space-y-3">
              {lista.slice(0, ver).map((a) => (
                <li key={a.id} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                  <div className="flex gap-3">
                    <span aria-hidden className={`grid size-10 shrink-0 place-items-center rounded-lg ${a.urgente ? 'bg-red-600 text-white' : 'bg-slate-100'}`}>✉</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <h3 className="font-semibold">{a.asunto}</h3>
                        <span className="flex gap-1 text-xs font-medium">
                          <span className={`rounded-full px-2 py-0.5 ${NARANJA}`}>Cepasi</span>
                          {a.para_cliente && <span className={`rounded-full px-2 py-0.5 ${AZUL}`}>Cliente</span>}
                          <span className={`rounded-full px-2 py-0.5 ${GRIS}`}>Sin enviar</span>
                        </span>
                      </div>
                      <p className="text-sm text-gray-600">
                        Cliente: {[a.cliente ?? 'sin identificar', ...a.sedes].join(' · ')}
                      </p>
                      <p className="break-words text-sm text-gray-600">
                        Para: {[...a.para_cepasi, a.para_cliente].filter(Boolean).join(', ') || 'falta el correo de Cepasi'}
                      </p>
                      <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">{a.detalle}</p>
                      <button type="button" aria-expanded={abierto === a.id} onClick={() => setAbierto(abierto === a.id ? '' : a.id)}
                        className="mt-2 text-sm text-blue-700 hover:underline">{abierto === a.id ? 'Ocultar correo' : 'Ver correo'}</button>
                      {abierto === a.id && (
                        <div className="mt-2 rounded-lg border border-gray-200 p-3 text-sm">
                          <p className="border-b border-gray-100 pb-2 font-semibold">Asunto: {a.asunto}</p>
                          <p className="pt-2 font-bold">Cepasi 🧯</p>
                          <p className="mt-2">{a.detalle}</p>
                          <p className="mt-2 text-gray-600">{[a.cliente, ...a.sedes].filter(Boolean).join(' · ')}</p>
                          <p className="mt-2 text-gray-600">Este aviso no sustituye llamar al 9-1-1 en una emergencia.</p>
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            {lista.length > ver && (
              <button type="button" onClick={() => setVer(ver + PASO)} className="mt-3 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-gray-100">
                Ver más ({lista.length - ver})
              </button>
            )}
          </section>
          <Configuracion reglas={datos.reglas} alGuardar={() => { setVer(PASO); recargar() }} />
        </div>
      )}
    </>
  )
}

function Configuracion({ reglas, alGuardar }: { reglas: Reglas; alGuardar: () => void }) {
  const inicial = () => ({ eventos: reglas.eventos, correos: reglas.correos_cepasi.join(', '), enlace: reglas.al_enlace })
  const [f, setF] = useState(inicial)
  const [mensaje, setMensaje] = useState('')
  const [enviando, setEnviando] = useState(false)
  const cambiar = (nuevo: Partial<typeof f>) => { setF({ ...f, ...nuevo }); setMensaje('') }

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    setEnviando(true)
    try {
      const r = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/panel/avisos/reglas`, {
        method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(15_000),
        body: JSON.stringify({ eventos: f.eventos, al_enlace: f.enlace, correos_cepasi: [...new Set(f.correos.split(/[,;\s]+/).filter(Boolean))] }),
      })
      if (!r.ok) return setMensaje(r.status === 400 ? 'Revise los correos: máximo 5, separados por coma.' : 'No se pudo guardar.')
      setMensaje('Configuración guardada.')
      alGuardar()
    } catch {
      setMensaje('No se pudo conectar con la API.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={guardar} className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold">Reglas de envío</h2>
      <p className="text-sm text-gray-600">Qué genera un aviso por correo</p>
      <fieldset className="mt-4 space-y-2 border-t border-gray-100 pt-4">
        <legend className="sr-only">Eventos que generan correo</legend>
        {EVENTOS.map(([tipo, nombre]) => (
          <label key={tipo} className="flex cursor-pointer items-center gap-3 text-sm">
            <input type="checkbox" role="switch" checked={f.eventos.includes(tipo)}
              onChange={(e) => cambiar({ eventos: e.target.checked ? [...f.eventos, tipo] : f.eventos.filter((x) => x !== tipo) })}
              className="peer sr-only" />
            <span aria-hidden className="relative h-5 w-9 shrink-0 rounded-full bg-gray-300 after:absolute after:left-0.5 after:top-0.5 after:size-4 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-green-600 peer-checked:after:translate-x-4 peer-focus-visible:ring-2 peer-focus-visible:ring-blue-600 peer-focus-visible:ring-offset-2" />
            {nombre}
          </label>
        ))}
      </fieldset>
      <div className="mt-4 space-y-3 border-t border-gray-100 pt-4 text-sm">
        <h3 className="font-semibold">Destinatarios</h3>
        <label className="block">Correos de Cepasi
          <input value={f.correos} onChange={(e) => cambiar({ correos: e.target.value })} placeholder="Separados por coma"
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-1.5" />
        </label>
        <label className="flex items-start gap-2">
          <input type="checkbox" checked={f.enlace} onChange={(e) => cambiar({ enlace: e.target.checked })} className="mt-1" />
          Enviar también a la persona de enlace del cliente
        </label>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button disabled={enviando} className="rounded-lg bg-[#6b2a70] px-4 py-2 text-sm font-semibold text-white hover:bg-[#54205a] disabled:opacity-60">
          {enviando ? 'Guardando…' : 'Guardar configuración'}
        </button>
        <button type="button" onClick={() => { setF(inicial()); setMensaje('') }} className="text-sm text-gray-600 hover:underline">Cancelar</button>
      </div>
      <p role="status" className="mt-2 text-sm">{mensaje}</p>
    </form>
  )
}
