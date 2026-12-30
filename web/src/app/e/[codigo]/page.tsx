'use client'
import { useParams, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { equipoDeTarjeta } from '../../../componentes/campo/almacen'
import { CLASES, Clases } from '../../../componentes/clases'
import { AGENTES, Dato, DetalleExtintor, tipoDeEquipo } from '../../../componentes/detalle'
import { Marco, type Menu } from '../../../componentes/marco'
import { ESTADOS, fecha, Tarjeta } from '../../../componentes/panel'

type Ficha = {
  numero: string; categoria: string; articulo: string; datos: Record<string, string> & { clases?: string[] }
  estado: string | null; vencido: boolean
  ultimo_mantenimiento: string | null; proximo_mantenimiento: string | null; ultima_revision: string | null; instalado: string | null
}

// Solo secciones de este equipo: quien escanea no tiene sesión.
const menu = (codigo: string): Menu => [
  ['Este extintor', [['estado', `/e/${codigo}#estado`], ['datos-del-equipo', `/e/${codigo}#datos`],
    ['mantenimiento', `/e/${codigo}#mantenimiento`], ['clases-de-fuego', `/e/${codigo}#clases`]]],
  ['Ayuda', [['reportar-un-problema', `/e/${codigo}#reportar`]]],
]

/** Un mes después, sin pasarse de mes (31 de enero da 28 de febrero), igual que la base. */
function unMesDespues(f: string) {
  const [a, m, d] = f.split('-').map(Number)
  const ultimo = new Date(Date.UTC(a, m + 1, 0)).getUTCDate()
  return new Date(Date.UTC(a, m, Math.min(d, ultimo))).toISOString().slice(0, 10)
}

/** La misma ficha del panel, sin formularios ni datos del cliente. */
function Contenido({ f }: { f: Ficha }) {
  const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Santo_Domingo' })
  const proxima = f.ultima_revision ? unMesDespues(f.ultima_revision) : null
  const pendiente = f.estado === 'operativo' && !f.vencido && (!proxima || proxima < hoy)
  const alerta = f.estado === 'utilizado' ? 'EQUIPO UTILIZADO. No está operativo.'
    : f.estado === 'con_falla' ? 'EQUIPO CON FALLA. No está operativo.'
    : f.vencido ? `EQUIPO VENCIDO. El mantenimiento debió hacerse el ${fecha(f.proximo_mantenimiento)}.` : ''
  const bien = f.estado === 'operativo' && !alerta && !pendiente
  return (
    <article className="rounded-xl border border-gray-200 bg-white shadow-sm">
      <div id="estado" className="border-b border-gray-200 px-5 py-3">
        <h1 className="text-lg font-bold">
          Detalle de extintor: {f.numero} ({[f.articulo, f.datos.marca].filter(Boolean).join(' · ')}){' '}
          <span className={`rounded-full px-3 py-1 text-sm ${alerta ? 'bg-red-600 text-white' : bien ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-900'}`}>
            {alerta ? '⚠ Alerta' : pendiente ? 'Inspección pendiente' : ESTADOS[f.estado ?? ''] ?? 'Sin despachar'}
          </span>
        </h1>
      </div>
      <div className="space-y-5 p-5">
        {alerta && <p className="rounded-xl border border-red-200 border-l-4 border-l-red-600 bg-red-50 p-4 font-semibold text-red-800">⚠ {alerta}</p>}
        <section id="datos" className="space-y-3">
          <h2 className="text-lg font-semibold">Información del equipo</h2>
          <dl className="grid gap-3 sm:grid-cols-2">
            <Dato titulo="Número de equipo">{f.numero}</Dato>
            <Dato titulo="Categoría">{f.categoria}</Dato>
            <Dato titulo="Fecha de instalación">{fecha(f.instalado)}</Dato>
            <Dato titulo="Último mantenimiento o recarga">{fecha(f.ultimo_mantenimiento)}</Dato>
            <Dato titulo="Tipo de producto">{AGENTES[f.datos.agente] ?? '—'}</Dato>
            <Dato titulo="Tipo de equipo">{tipoDeEquipo(f)}</Dato>
            <Dato titulo="Marca / modelo">{[f.datos.marca, f.articulo].filter(Boolean).join(' · ')}</Dato>
          </dl>
        </section>
        <section id="mantenimiento" className="space-y-3">
          <h2 className="text-lg font-semibold">Mantenimiento mensual</h2>
          <div className={`rounded-xl border border-l-4 p-4 ${pendiente || f.vencido ? 'border-red-200 border-l-red-600 bg-red-50' : 'border-blue-200 border-l-blue-600 bg-blue-50'}`}>
            <p className="text-sm">Estado de mantenimiento: <b>{f.vencido ? 'Vencido' : pendiente ? 'Pendiente' : f.estado === 'operativo' ? 'Al día' : 'No aplica'}</b></p>
            <dl className="mt-3 grid gap-3 sm:grid-cols-3">
              <Dato titulo="Última inspección">{fecha(f.ultima_revision)}</Dato>
              <Dato titulo="Próxima inspección">{fecha(proxima)}</Dato>
              <Dato titulo="Mantenimiento anual">{fecha(f.proximo_mantenimiento)}</Dato>
            </dl>
          </div>
        </section>
        <section id="clases" className="space-y-3">
          <h2 className="text-lg font-semibold">Sirve para fuego clase</h2>
          <ul className="space-y-2">
            {(f.datos.clases ?? []).map((c) => (
              <li key={c} className="flex items-center gap-3"><Clases clases={[c]} /><span className="text-sm first-letter:uppercase">{CLASES[c]?.material}</span></li>
            ))}
          </ul>
        </section>
        <div className="rounded-xl border border-amber-300 border-l-4 border-l-red-600 bg-amber-50 p-4 text-sm">
          <p className="font-bold text-red-700">⚠ DESPUÉS DE CUALQUIER DESCARGA, AUNQUE SEA PARCIAL</p>
          <p>El extintor queda <b>NO OPERATIVO</b> y debe retirarse para recarga. Los desechables se reemplazan.</p>
        </div>
      </div>
    </article>
  )
}

const campo = 'mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm'
const INCIDENTES = [['uso', 'Se usó'], ['averia', 'Está averiado'], ['falta', 'No está en su sitio'], ['otro', 'Otro']]

/** La hora del teléfono en el formato del campo de fecha y hora. */
const ahora = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16)

/** Aviso sin sesión: no cambia el estado; Cepasi lo confirma. */
function Reportar({ codigo, alEnviar }: { codigo: string; alEnviar: () => void }) {
  const [tipo, setTipo] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [cuando, setCuando] = useState('')
  useEffect(() => setCuando(ahora()), [])
  const [contacto, setContacto] = useState('')
  const [aviso, setAviso] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [id, setId] = useState(() => crypto.randomUUID())

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    setEnviando(true)
    const r = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/ficha/${encodeURIComponent(codigo)}/reporte`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({ id, tipo, mensaje, contacto, ocurrido_en: new Date(cuando).toISOString() }),
    }).catch(() => null)
    setEnviando(false)
    if (r?.status === 409) return setAviso('NO se registró: este equipo ya tiene varios reportes pendientes. Llame a Cepasi.')
    if (!r?.ok) return setAviso(r?.status === 429 ? 'Demasiados envíos. Espere un minuto.' : 'No se envió. Revise la señal e intente de nuevo.')
    setAviso('Reporte enviado. Cepasi lo revisará.')
    alEnviar()
    setTipo(''); setMensaje(''); setContacto(''); setCuando(ahora()); setId(crypto.randomUUID())
  }

  return (
    <form id="reportar" onSubmit={enviar} className="space-y-3 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold">Reportar un incidente</h2>
      <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">Reportar aquí no sustituye llamar al <a href="tel:911" className="font-bold underline">9-1-1</a> en una emergencia.</p>
      <fieldset className="flex flex-wrap gap-2">
        <legend className="mb-1 text-sm">¿Qué pasó?</legend>
        {INCIDENTES.map(([v, t]) => (
          <label key={v} className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${tipo === v ? 'border-[#6b2a70] bg-purple-50' : 'border-gray-300'}`}>
            <input type="radio" name="tipo" value={v} checked={tipo === v} onChange={() => { setTipo(v); setAviso('') }} required />{t}
          </label>
        ))}
      </fieldset>
      <label className="block text-sm">Fecha y hora en que pasó
        <input type="datetime-local" value={cuando} max={ahora()} onChange={(e) => setCuando(e.target.value)} required className={campo} /></label>
      <label className="block text-sm">Detalle<textarea value={mensaje} onChange={(e) => setMensaje(e.target.value)} required={tipo === 'otro'} maxLength={1000} rows={3} className={campo} /></label>
      <label className="block text-sm">Su nombre o teléfono (opcional)<input value={contacto} onChange={(e) => setContacto(e.target.value)} maxLength={200} className={campo} /></label>
      <button disabled={enviando} className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{enviando ? 'Enviando…' : 'Enviar reporte'}</button>
      <p role="status" className="text-sm font-medium">{aviso}</p>
    </form>
  )
}

/** Solo aparece a quien tiene sesión: validar trabajos, registrar uso, préstamo o sustitución. */
function Tecnico({ codigo, version, alCambiar }: { codigo: string; version: number; alCambiar: () => void }) {
  const [equipo, setEquipo] = useState('')
  const [pendientes, setPendientes] = useState(0)
  const [abierto, setAbierto] = useState(false)
  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/panel/codigo/${encodeURIComponent(codigo)}`)
      .then((r) => (r.ok ? r.json() : null)).then((d) => { setEquipo(d?.equipo_id ?? ''); setPendientes(d?.pendientes ?? 0) }).catch(() => {})
  }, [codigo, version])
  if (!equipo) return null
  return (
    <div className="rounded-xl border-2 border-[#6b2a70] bg-purple-50 p-4">
      {abierto && <DetalleExtintor id={equipo} alCerrar={() => setAbierto(false)} alCambiar={alCambiar} />}
      <p className="font-semibold">Técnico de Cepasi</p>
      {pendientes > 0 && <p role="alert" className="my-2 rounded-lg bg-red-600 p-3 font-semibold text-white">⚠ {pendientes === 1 ? '1 incidente reportado' : `${pendientes} incidentes reportados`} por confirmar</p>}
      <p className="text-sm text-gray-700">Validar inspección o mantenimiento, registrar uso o falla, y dejar un equipo en préstamo o sustitución.</p>
      <button type="button" onClick={() => setAbierto(true)} className="mt-2 rounded-lg bg-[#6b2a70] px-4 py-2 text-sm font-semibold text-white">✓ Validar y registrar trabajo</button>
    </div>
  )
}

export default function FichaPublica() {
  const { codigo } = useParams<{ codigo: string }>()
  const [ficha, setFicha] = useState<Ficha>()
  const [error, setError] = useState('')
  const [cambios, setCambios] = useState(0)
  const router = useRouter()

  // El técnico que abre el enlace de la tarjeta pasa a su pantalla de trabajo. Si algo falla, se queda en la ficha.
  useEffect(() => {
    equipoDeTarjeta(codigo).then((id) => { if (id) router.replace(`/tecnico/equipo?id=${id}`) }).catch(() => {})
  }, [codigo, router])

  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/ficha/${encodeURIComponent(codigo)}`, { signal: AbortSignal.timeout(15_000) })
      .then(async (r) => {
        if (r.status === 404) return setError('Este código no corresponde a ningún equipo activo.')
        if (!r.ok) throw new Error()
        setFicha(await r.json())
      })
      .catch(() => setError('No se pudo consultar. Revise la señal e intente de nuevo.'))
  }, [codigo, cambios])

  return (
    <Marco menu={menu(codigo)} etiqueta="Ficha del extintor" derecha="Ficha pública"
      centro={<p className="truncate text-sm text-white/80">Control de extintores</p>}>
      <div className="mx-auto max-w-4xl space-y-5">
        {ficha ? <>
          <Tecnico codigo={codigo} version={cambios} alCambiar={() => setCambios((n) => n + 1)} />
          <Contenido f={ficha} />
          <Reportar codigo={codigo} alEnviar={() => setCambios((n) => n + 1)} />
        </> : <Tarjeta><p>{error || 'Consultando…'}</p></Tarjeta>}
      </div>
    </Marco>
  )
}
