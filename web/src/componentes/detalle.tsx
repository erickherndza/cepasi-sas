'use client'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { type Equipo, type Evento, dia, Espera, EVENTOS, fecha, hora, situacion, useApi } from './panel'

type Otro = { id: string; numero: string; articulo?: string }
type Reporte = { id: string; origen: string; mensaje: string; contacto: string | null; estado: string; creado_en: string; ocurrido_en: string | null }
type Detalle = Equipo & { reportes: Reporte[]; historial: Evento[]; tecnicos: { id: string; nombre: string }[]; dejado: Otro | null; sustituye: Otro | null; libres: Otro[] }
type Enviar = (cuerpo: object, accion?: 'eventos' | 'retiro' | 'devolucion') => Promise<boolean>

const campo = 'w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm'
const MOTIVOS = ['Amago de incendio', 'Cortocircuito', 'Fuga o derrame inflamable', 'Simulacro o práctica', 'Descarga accidental', 'Otro']

export const Dato = ({ titulo, children }: { titulo: string; children: React.ReactNode }) =>
  <div className="rounded-lg border border-gray-200 bg-slate-50 p-3"><dt className="text-xs text-gray-600">{titulo}</dt><dd className="font-semibold">{children}</dd></div>

function Opciones({ nombre, valor, cambiar, opciones }: { nombre: string; valor: string; cambiar: (v: string) => void; opciones: [string, string][] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {opciones.map(([v, t]) => (
        <label key={v} className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm ${valor === v ? 'border-blue-600 bg-blue-50' : 'border-gray-300 bg-white'}`}>
          <input type="radio" name={nombre} value={v} checked={valor === v} onChange={() => cambiar(v)} required />{t}
        </label>
      ))}
    </div>
  )
}

function Inspeccion({ e, enviar }: { e: Detalle; enviar: Enviar }) {
  const hoy = dia(new Date())
  const [ok, setOk] = useState(false)
  const [cuando, setCuando] = useState(hoy)
  const [tecnico, setTecnico] = useState('')
  const [nota, setNota] = useState('')
  const [id, setId] = useState(() => crypto.randomUUID())
  const mal = e.inspeccion_pendiente || e.vencido
  const mes = new Date(`${cuando || hoy}T12:00:00`).toLocaleDateString('es-DO', { month: 'long', year: 'numeric' })

  return (
    <section className="space-y-3">
      <h3 className="text-lg font-semibold">Mantenimiento mensual</h3>
      <form className={`space-y-3 rounded-xl border border-l-4 p-4 ${mal ? 'border-red-200 border-l-red-600 bg-red-50' : 'border-blue-200 border-l-blue-600 bg-blue-50'}`}
        onSubmit={async (ev) => {
          ev.preventDefault()
          // Hoy lleva la hora actual; un día anterior, el mediodía.
          const ocurrido_en = cuando === hoy ? new Date().toISOString() : `${cuando}T12:00:00-04:00`
          if (await enviar({ id, tipo: 'inspeccion', ocurrido_en, usuario_id: tecnico, nota })) { setOk(false); setNota(''); setId(crypto.randomUUID()) }
        }}>
        <div className="flex flex-wrap justify-between gap-2">
          <h4 className={`font-semibold ${mal ? 'text-red-800' : ''}`}>Control de mantenimiento mensual</h4>
          <p className="text-sm">Estado de mantenimiento: <b className={mal ? 'text-red-700' : 'text-green-700'}>
            {e.vencido ? 'Vencido' : e.inspeccion_pendiente ? 'Pendiente' : e.estado === 'operativo' ? 'Al día' : 'No aplica'}</b></p>
        </div>
        {e.estado !== 'operativo' ? <p className="text-sm">Solo se revisa un equipo instalado y operativo.</p> : (
          <>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={ok} onChange={(ev) => setOk(ev.target.checked)} required /> Marcar mantenimiento mensual OK ({mes})</label>
            <div className="grid items-end gap-3 sm:grid-cols-[auto_1fr_2fr_auto]">
              <label className="text-sm">Fecha<input type="date" value={cuando} max={hoy} onChange={(ev) => setCuando(ev.target.value)} required className={campo} /></label>
              <label className="text-sm">Técnico
                <select value={tecnico} onChange={(ev) => setTecnico(ev.target.value)} required className={campo}>
                  <option value="">Elegir…</option>
                  {e.tecnicos.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
                </select>
              </label>
              <label className="text-sm">Observaciones de rutina<input value={nota} onChange={(ev) => setNota(ev.target.value)} maxLength={1000} className={campo} /></label>
              <button className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-gray-100">Guardar inspección mensual OK</button>
            </div>
          </>
        )}
        <p className="text-sm text-gray-600">Último OK: {e.ultima_revision ? fecha(dia(e.ultima_revision)) : 'sin registro'}</p>
      </form>
    </section>
  )
}

function Atencion({ e, enviar, urgente }: { e: Detalle; enviar: Enviar; urgente: boolean }) {
  const hoy = dia(new Date())
  const [tipo, setTipo] = useState(e.estado === 'utilizado' ? 'recarga' : 'mantenimiento')
  const [cuando, setCuando] = useState(hoy)
  const [tecnico, setTecnico] = useState('')
  const [nota, setNota] = useState('')
  const [confirmo, setConfirmo] = useState(false)
  const [id, setId] = useState(() => crypto.randomUUID())
  return (
    <form className={`space-y-3 rounded-xl border border-l-4 p-4 ${urgente ? 'border-red-200 border-l-red-600 bg-red-50' : 'border-amber-200 border-l-amber-500 bg-amber-50'}`}
      onSubmit={async (ev) => {
        ev.preventDefault()
        const ocurrido_en = cuando === hoy ? new Date().toISOString() : `${cuando}T12:00:00-04:00`
        if (await enviar({ id, tipo, ocurrido_en, usuario_id: tecnico, nota })) { setConfirmo(false); setNota(''); setId(crypto.randomUUID()) }
      }}>
      <h3 className={`font-semibold ${urgente ? 'text-red-800' : 'text-amber-900'}`}>Recarga o mantenimiento</h3>
      <div className="grid gap-3 sm:grid-cols-[auto_auto_1fr_2fr]">
        <label className="text-sm">Trabajo
          <select value={tipo} onChange={(ev) => setTipo(ev.target.value)} className={campo}>
            <option value="mantenimiento">Mantenimiento</option><option value="recarga">Recarga</option>
          </select>
        </label>
        <label className="text-sm">Fecha<input type="date" value={cuando} max={hoy} onChange={(ev) => setCuando(ev.target.value)} required className={campo} /></label>
        <label className="text-sm">Técnico
          <select value={tecnico} onChange={(ev) => setTecnico(ev.target.value)} required className={campo}>
            <option value="">Elegir…</option>
            {e.tecnicos.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
          </select>
        </label>
        <label className="text-sm">Observaciones<input value={nota} onChange={(ev) => setNota(ev.target.value)} maxLength={1000} className={campo} /></label>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={confirmo} onChange={(ev) => setConfirmo(ev.target.checked)} required />
        Confirmo que el trabajo se hizo. Queda en el historial y no se borra.</label>
      <button className={`rounded-lg px-3 py-1.5 text-sm font-semibold text-white ${urgente ? 'bg-red-700 hover:bg-red-800' : 'bg-amber-700 hover:bg-amber-800'}`}>
        {urgente ? '⚠ Registrar trabajo urgente' : 'Registrar trabajo'}</button>
    </form>
  )
}

/** Cuando no se puede reparar en el sitio: se lleva al almacén y puede quedar otro en su lugar. */
function Reemplazo({ e, enviar }: { e: Detalle; enviar: Enviar }) {
  const [tipo, setTipo] = useState('prestamo')
  const [otro, setOtro] = useState('')
  const [tecnico, setTecnico] = useState('')
  const [nota, setNota] = useState('')
  const [baja, setBaja] = useState(false)
  const [confirmo, setConfirmo] = useState(false)
  const [id, setId] = useState(() => crypto.randomUUID())
  const instalado = ['operativo', 'utilizado', 'con_falla'].includes(e.estado ?? '')
  const quien = (
    <label className="text-sm">Técnico
      <select value={tecnico} onChange={(ev) => setTecnico(ev.target.value)} required className={campo}>
        <option value="">Elegir…</option>
        {e.tecnicos.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
      </select>
    </label>
  )

  if (e.estado === 'en_servicio' && e.dejado) {
    return (
      <form className="space-y-3 rounded-xl border border-l-4 border-blue-200 border-l-blue-600 bg-blue-50 p-4" onSubmit={async (ev) => {
        ev.preventDefault()
        if (await enviar({ id, ocurrido_en: new Date().toISOString(), usuario_id: tecnico }, 'devolucion')) setId(crypto.randomUUID())
      }}>
        <h3 className="font-semibold">Préstamo abierto: {e.dejado.numero} quedó en su lugar</h3>
        {quien}
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" required />Confirmo que este equipo volvió a su sitio y el prestado regresó al almacén.</label>
        <button className="rounded-lg bg-blue-700 px-3 py-1.5 text-sm font-semibold text-white">Devolver el original</button>
      </form>
    )
  }
  return (
    <>
      {e.sustituye && <p className="rounded-lg bg-blue-50 p-3 text-sm">Este equipo está <b>en préstamo</b> en lugar de {e.sustituye.numero}. La devolución se registra desde ese equipo.</p>}
      {instalado && (
        <details className="rounded-xl border border-gray-200 p-4">
          <summary className="cursor-pointer text-lg font-semibold">Préstamo o sustitución (se lleva al almacén)</summary>
          <form className="mt-3 space-y-3" onSubmit={async (ev) => {
            ev.preventDefault()
            const con = tipo !== 'ninguno'
            await enviar({ id, ocurrido_en: new Date().toISOString(), usuario_id: tecnico, nota,
              ...(con && { reemplazo: tipo, reemplazo_id: otro }), ...(tipo === 'sustitucion' && { baja }) }, 'retiro')
          }}>
            <Opciones nombre="reemplazo" valor={tipo} cambiar={setTipo}
              opciones={[['prestamo', 'Dejar en préstamo'], ['sustitucion', 'Sustituir'], ['ninguno', 'Retirar sin dejar otro']]} />
            <div className="grid gap-3 sm:grid-cols-2">
              {tipo !== 'ninguno' && (
                <label className="text-sm">Equipo que queda en su lugar
                  <select value={otro} onChange={(ev) => setOtro(ev.target.value)} required className={campo}>
                    <option value="">{e.libres.length ? 'Elegir…' : 'No hay equipos libres en el almacén'}</option>
                    {e.libres.map((l) => <option key={l.id} value={l.id}>{l.numero} · {l.articulo}</option>)}
                  </select>
                </label>
              )}
              {quien}
            </div>
            <label className="block text-sm">Motivo<textarea value={nota} onChange={(ev) => setNota(ev.target.value)} required maxLength={1000} rows={2} className={campo} /></label>
            {tipo === 'sustitucion' && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={baja} onChange={(ev) => setBaja(ev.target.checked)} />Dar de baja el original. Es definitivo.</label>}
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={confirmo} onChange={(ev) => setConfirmo(ev.target.checked)} required />Confirmo el retiro. Queda en el historial y no se borra.</label>
            <button className="rounded-lg bg-[#6b2a70] px-3 py-1.5 text-sm font-semibold text-white">Registrar retiro</button>
          </form>
        </details>
      )}
    </>
  )
}

const RESUELTO: Record<string, string> = { por_confirmar: 'Por confirmar', confirmado: 'Confirmado', descartado: 'Descartado' }

/** Todo lo que se reportó o pasó con este equipo. Nada se borra. */
function Incidentes({ e, resolver }: { e: Detalle; resolver: (id: string, estado: 'confirmado' | 'descartado') => void }) {
  const lista = [
    ...e.reportes.map((r) => ({ id: r.id, cuando: r.ocurrido_en ?? r.creado_en, recibido: r.ocurrido_en ? r.creado_en : null, texto: r.mensaje, pendiente: r.estado === 'por_confirmar',
      quien: `Reportado ${r.origen === 'qr' ? 'por QR' : 'por correo'}${r.contacto ? ` por ${r.contacto}` : ' sin nombre'}`, estado: RESUELTO[r.estado] })),
    ...e.historial.filter((v) => v.tipo === 'uso' || v.tipo === 'falla').map((v) => ({ id: v.id, cuando: v.ocurrido_en, recibido: null, pendiente: false,
      texto: [EVENTOS[v.tipo], v.datos.motivo, v.nota].filter(Boolean).join(': '), quien: `Registrado por ${v.tecnico}`, estado: v.anulado ? 'Anulado' : 'Registrado' })),
  ].sort((a, b) => Date.parse(b.cuando) - Date.parse(a.cuando))
  return (
    <section className="space-y-3">
      <h3 className="text-lg font-semibold">Incidentes ({lista.length})</h3>
      {!lista.length && <p className="text-sm text-gray-600">Sin incidentes.</p>}
      <ul className="space-y-2">
        {lista.map((i) => (
          <li key={i.id} className={`rounded-lg border p-3 text-sm ${i.pendiente ? 'border-amber-300 bg-amber-50' : 'border-gray-200'}`}>
            <p className="break-words font-semibold">{i.texto}</p>
            <p className="break-words text-gray-600">Fecha del incidente: {hora(i.cuando)}{i.recibido && ` · Reportado: ${hora(i.recibido)}`} · {i.quien} · {i.estado}</p>
            {i.pendiente && (
              <div className="mt-2 flex gap-2">
                <button type="button" onClick={() => resolver(i.id, 'confirmado')} className="rounded-lg bg-[#6b2a70] px-3 py-1 font-medium text-white">Confirmar</button>
                <button type="button" onClick={() => resolver(i.id, 'descartado')} className="rounded-lg border border-gray-300 bg-white px-3 py-1 font-medium hover:bg-gray-100">Descartar</button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Una avería encontrada sin que se haya usado el equipo. */
function Falla({ e, enviar }: { e: Detalle; enviar: Enviar }) {
  const [tecnico, setTecnico] = useState('')
  const [nota, setNota] = useState('')
  const [confirmo, setConfirmo] = useState(false)
  const [id] = useState(() => crypto.randomUUID())
  if (e.estado !== 'operativo') return null
  return (
    <details className="rounded-xl border border-gray-200 p-4">
      <summary className="cursor-pointer text-lg font-semibold">Registrar avería o falla</summary>
      <form className="mt-3 space-y-3" onSubmit={async (ev) => {
        ev.preventDefault()
        await enviar({ id, tipo: 'falla', ocurrido_en: new Date().toISOString(), usuario_id: tecnico, nota })
      }}>
        <label className="block text-sm">Qué falla tiene<textarea value={nota} onChange={(ev) => setNota(ev.target.value)} required maxLength={1000} rows={2} className={campo} /></label>
        <label className="block text-sm">Registrado por
          <select value={tecnico} onChange={(ev) => setTecnico(ev.target.value)} required className={campo}>
            <option value="">Elegir…</option>
            {e.tecnicos.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={confirmo} onChange={(ev) => setConfirmo(ev.target.checked)} required />Confirmo la falla: el equipo pasa a NO OPERATIVO.</label>
        <button className="rounded-lg bg-red-700 px-3 py-1.5 text-sm font-semibold text-white">Registrar falla</button>
      </form>
    </details>
  )
}

/** Lo que hay que avisar arriba de la ficha; vacío si está en orden. */
function alerta(e: Detalle): [string, string] | null {
  const pendientes = e.reportes.filter((r) => r.estado === 'por_confirmar').length
  if (pendientes) return ['Incidente reportado', `${pendientes === 1 ? 'HAY UN INCIDENTE REPORTADO' : `HAY ${pendientes} INCIDENTES REPORTADOS`} por confirmar. Revise el equipo y confirme o descarte.`]
  if (e.estado === 'utilizado') return ['Utilizado', 'EQUIPO UTILIZADO. No está operativo: requiere recarga o reemplazo inmediato.']
  if (e.estado === 'con_falla') return ['Con falla', 'EQUIPO CON FALLA. No está operativo: requiere revisión inmediata.']
  if (e.vencido && e.estado !== 'de_baja') return ['Vencido', `EQUIPO VENCIDO. El mantenimiento debió hacerse el ${fecha(e.proximo)}.`]
  return null
}

function Uso({ e, enviar }: { e: Detalle; enviar: Enviar }) {
  const [cuando, setCuando] = useState('')
  const [tecnico, setTecnico] = useState('')
  const [motivo, setMotivo] = useState('')
  const [efectivo, setEfectivo] = useState('')
  const [desperfecto, setDesperfecto] = useState('')
  const [detalle, setDetalle] = useState('')
  const [confirmo, setConfirmo] = useState(false)
  const [id] = useState(() => crypto.randomUUID())

  if (e.estado !== 'operativo' && e.estado !== 'con_falla') return <p className="rounded-lg bg-slate-100 p-3 text-sm">No se puede registrar un uso con el equipo en este estado.</p>
  return (
    <form className="space-y-3 rounded-xl border border-gray-200 bg-slate-50 p-4" onSubmit={async (ev) => {
      ev.preventDefault()
      await enviar({ id, tipo: 'uso', ocurrido_en: new Date(cuando).toISOString(), usuario_id: tecnico, nota: desperfecto === 'si' ? detalle : '',
        datos: { motivo, efectivo, desperfecto: desperfecto === 'si' } })
    }}>
      <h3 className="font-semibold">Registrar evento de uso</h3>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-sm">Fecha y hora del uso<input type="datetime-local" value={cuando} onChange={(ev) => setCuando(ev.target.value)} required className={campo} /></label>
        <label className="text-sm">Motivo o causa
          <select value={motivo} onChange={(ev) => setMotivo(ev.target.value)} required className={campo}>
            <option value="">Elegir…</option>
            {MOTIVOS.map((m) => <option key={m}>{m}</option>)}
          </select>
        </label>
        <label className="text-sm">Registrado por
          <select value={tecnico} onChange={(ev) => setTecnico(ev.target.value)} required className={campo}>
            <option value="">Elegir…</option>
            {e.tecnicos.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
          </select>
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <fieldset><legend className="mb-1 text-sm">¿Fue efectivo?</legend><Opciones nombre="efectivo" valor={efectivo} cambiar={setEfectivo} opciones={[['si', 'Sí'], ['no', 'No'], ['parcial', 'Parcial']]} /></fieldset>
        <fieldset><legend className="mb-1 text-sm">¿Tuvo algún desperfecto?</legend><Opciones nombre="desperfecto" valor={desperfecto} cambiar={setDesperfecto} opciones={[['si', 'Sí'], ['no', 'No']]} /></fieldset>
      </div>
      {desperfecto === 'si' && <label className="block text-sm">Fallas o anomalías (válvula, manómetro, manguera…)
        <textarea value={detalle} onChange={(ev) => setDetalle(ev.target.value)} required maxLength={1000} className={campo} /></label>}
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={confirmo} onChange={(ev) => setConfirmo(ev.target.checked)} required />
        Confirmo el uso: el equipo pasa a NO OPERATIVO hasta su recarga. No se borra; un error se anula.</label>
      <button className="rounded-lg bg-red-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-red-800">⚠ Registrar uso y marcar para recarga</button>
    </form>
  )
}

export const AGENTES: Record<string, string> = {
  'PQS ABC': 'PQS ABC (polvo químico seco)', 'PQS BC': 'PQS BC (polvo químico seco)', 'CO₂': 'CO₂ (dióxido de carbono)',
  Agua: 'Agua presurizada', 'Espuma AFFF': 'Espuma AFFF', 'Acetato de potasio': 'Químico húmedo (acetato de potasio)',
  'Polvo clase D': 'Polvo seco especial (clase D)', 'Agente limpio': 'Agente limpio',
}

export function tipoDeEquipo(e: { articulo: string; datos: Record<string, unknown> }) {
  const montaje = e.datos.montaje === 'móvil' ? 'sobre ruedas' : e.datos.montaje === 'aéreo' ? 'aéreo automático' : 'portátil'
  return e.datos.tamano ? `Extintor ${montaje} de ${e.datos.tamano}` : e.articulo
}

export function FichaExtintor({ id, alCambiar, alCerrar }: { id: string; alCambiar?: () => void; alCerrar?: () => void }) {
  const { datos: e, error, recargar } = useApi<Detalle>(`/panel/equipos/${encodeURIComponent(id)}`)
  const [aviso, setAviso] = useState<[boolean, string]>()

  const enviar: Enviar = async (cuerpo, accion = 'eventos') => {
    setAviso([true, 'Guardando…'])
    const r = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/panel/equipos/${id}/${accion}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(15_000),
    }).catch(() => null)
    if (!r?.ok) {
      const motivo = r ? (await r.json().catch(() => ({}))).error : 'No hay conexión con la API.'
      setAviso([false, `No se guardó. ${motivo ?? ''}`])
      return false
    }
    setAviso([true, 'Registro guardado en el historial.'])
    recargar(); alCambiar?.()
    window.dispatchEvent(new Event('cepasi:cambio'))
    return true
  }

  async function resolver(reporte: string, estado: 'confirmado' | 'descartado') {
    const r = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/panel/reportes/${reporte}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ estado }), signal: AbortSignal.timeout(15_000),
    }).catch(() => null)
    setAviso(r?.ok ? [true, `Incidente ${estado}. Si el equipo se usó o está averiado, regístrelo abajo.`] : [false, 'No se guardó.'])
    recargar(); alCambiar?.()
    window.dispatchEvent(new Event('cepasi:cambio'))
  }

  const [estado, color] = e ? situacion(e) : ['', '']
  const aviso_ = e ? alerta(e) : null
  const urgente = e && (e.estado === 'utilizado' || e.estado === 'con_falla' || (e.vencido && e.estado !== 'de_baja'))
  const porVencer = estado === 'Por vencer' || estado === 'En servicio'
  const instalado = e && [...e.historial].reverse().find((v) => v.tipo === 'instalacion' && !v.anulado)
  return (
    <>
      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 bg-white px-5 py-3">
        <h2 className="text-lg font-bold">
          {e ? `Detalle de extintor: ${e.numero} (${[e.articulo, e.datos.marca].filter(Boolean).join(' · ')})` : 'Detalle de extintor'}{' '}
          {e && <span className={`rounded-full px-3 py-1 text-sm ${aviso_ ? 'bg-red-600 text-white' : color}`}>{aviso_ ? `⚠ Alerta: ${aviso_[0]}` : estado}</span>}
        </h2>
        {alCerrar && <button type="button" onClick={alCerrar} className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium hover:bg-gray-100">✕ Cerrar</button>}
      </div>
      {!e ? <div className="p-5"><Espera error={error} /></div> : (
        <div className="space-y-5 p-5">
          {aviso && <p role="status" className={`rounded-lg p-3 text-sm font-medium ${aviso[0] ? 'bg-green-100 text-green-900' : 'bg-red-100 text-red-900'}`}>{aviso[1]}</p>}
          {aviso_ && <p className="rounded-xl border border-red-200 border-l-4 border-l-red-600 bg-red-50 p-4 font-semibold text-red-800">⚠ {aviso_[1]}</p>}
          <section className="space-y-3">
            <h3 className="text-lg font-semibold">Información del equipo</h3>
            <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Dato titulo="Número de equipo">{e.numero}</Dato>
              <Dato titulo="Tipo de producto">{AGENTES[e.datos.agente ?? ''] ?? '—'}</Dato>
              <Dato titulo="Tipo de equipo">{tipoDeEquipo(e)}</Dato>
              <Dato titulo="Marca / modelo">{[e.datos.marca, e.articulo].filter(Boolean).join(' · ')}</Dato>
            </dl>
            <dl className="grid gap-3 lg:grid-cols-3">
              <Dato titulo="Fecha de instalación">{instalado ? fecha(dia(instalado.ocurrido_en)) : '—'}{' '}
                {e.codigo && <Link href={`/e/${e.codigo}`} className="text-blue-700 underline">(ficha de instalación)</Link>}</Dato>
              <Dato titulo="Sede">{[e.empresa, e.planta, e.ubicacion].filter(Boolean).join(' · ') || '—'}</Dato>
              <Dato titulo="Última inspección | Próxima inspección">{e.ultima_revision ? fecha(dia(e.ultima_revision)) : '—'} |{' '}
                <span className={e.inspeccion_pendiente ? 'text-red-700' : ''}>{fecha(e.proxima_inspeccion)}{e.inspeccion_pendiente && ' (pendiente)'}</span>
                <span className={`block text-xs font-normal ${e.vencido ? 'text-red-700' : 'text-gray-600'}`}>Mantenimiento anual: {fecha(e.proximo)}{e.vencido && ' (vencido)'}</span></Dato>
            </dl>
          </section>
          <Incidentes e={e} resolver={resolver} />
          {(urgente || porVencer) && <Atencion e={e} enviar={enviar} urgente={!!urgente} />}
          <Inspeccion e={e} enviar={enviar} />
          {!urgente && !porVencer && e.estado === 'operativo' && (
            <details className="rounded-xl border border-gray-200 p-4">
              <summary className="cursor-pointer text-lg font-semibold">Registrar recarga o mantenimiento</summary>
              <div className="mt-3"><Atencion e={e} enviar={enviar} urgente={false} /></div>
            </details>
          )}
          <Falla e={e} enviar={enviar} />
          <Reemplazo e={e} enviar={enviar} />
          <section className="space-y-3">
            <h3 className="text-lg font-semibold">Registro de evento de uso (descarga)</h3>
            <div className="rounded-xl border border-amber-300 border-l-4 border-l-red-600 bg-amber-50 p-4 text-sm">
              <p className="font-bold text-red-700">⚠ DESPUÉS DE CUALQUIER DESCARGA, AUNQUE SEA PARCIAL</p>
              <p><b>Importante:</b> el extintor pasa de inmediato a <b>NO OPERATIVO</b> y debe retirarse para recarga. Los desechables se reemplazan.</p>
            </div>
            <Uso e={e} enviar={enviar} />
          </section>
          <details>
            <summary className="cursor-pointer text-lg font-semibold">Historial ({e.historial.length})</summary>
            <ul className="mt-2 divide-y divide-gray-100 text-sm">
              {e.historial.map((v) => (
                <li key={v.id} className={`py-1.5 ${v.anulado ? 'text-gray-500 line-through' : ''}`}>
                  <b>{EVENTOS[v.tipo]}</b>{' · '}{hora(v.ocurrido_en)} · {v.tecnico}{v.datos.motivo && ` · ${v.datos.motivo}`}{v.nota && ` · ${v.nota}`}
                </li>
              ))}
            </ul>
          </details>
          {alCerrar && <div className="flex justify-end"><button type="button" onClick={alCerrar} className="rounded-lg border border-gray-300 px-4 py-1.5 text-sm font-medium hover:bg-gray-100">Cancelar</button></div>}
        </div>
      )}
    </>
  )
}

export function DetalleExtintor({ id, alCerrar, alCambiar }: { id: string; alCerrar: () => void; alCambiar: () => void }) {
  const ventana = useRef<HTMLDialogElement>(null)
  useEffect(() => { ventana.current?.showModal() }, [])
  return (
    <dialog ref={ventana} onClose={alCerrar} aria-label="Detalle del extintor"
      className="m-auto max-h-[92vh] w-[min(64rem,95vw)] rounded-xl p-0 text-left text-base whitespace-normal text-gray-900 shadow-2xl backdrop:bg-black/40">
      <FichaExtintor id={id} alCambiar={alCambiar} alCerrar={() => ventana.current?.close()} />
    </dialog>
  )
}
