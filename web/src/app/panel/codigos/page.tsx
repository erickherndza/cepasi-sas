'use client'
import Link from 'next/link'
import QRCode from 'qrcode'
import { useEffect, useState } from 'react'
import { DetalleExtintor } from '../../../componentes/detalle'
import { Migas } from '../../../componentes/migas'
import { type Equipo, Espera, GRIS, hora, situacion, useApi, VERDE } from '../../../componentes/panel'

type Tarjeta = { id: string; equipo_id: string; codigo: string; activa: boolean; nota: string | null; emitida_en: string }
type Fila = Tarjeta & { equipo: Equipo }

const boton = 'rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-gray-100'
const principal = 'rounded-lg bg-[#6b2a70] px-4 py-2 text-sm font-semibold text-white hover:bg-[#54205a] disabled:opacity-60'
const campo = 'mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm'
const caja = 'rounded-xl border border-gray-200 bg-white p-4 shadow-sm'
const PASO = 10

const sedeDe = (e: Equipo) => (e.planta ? `${e.empresa} · ${e.planta}` : 'Sin sede asignada')
const enlace = (codigo: string) => `${window.location.origin}/e/${codigo}`
const etiquetas = (filas: Fila[]) => `/panel/etiquetas?e=${encodeURIComponent(filas.map((f) => `${f.codigo}:${f.equipo.numero}`).join(','))}`

/** El QR contiene solo el enlace con el código. */
function useQr(codigo: string) {
  const [imagen, setImagen] = useState('')
  useEffect(() => { QRCode.toDataURL(enlace(codigo), { margin: 1, width: 600 }).then(setImagen) }, [codigo])
  return imagen
}

async function enviar(ruta: string, cuerpo: object): Promise<{ codigo?: string; error?: string }> {
  try {
    const r = await fetch(`${process.env.NEXT_PUBLIC_API_URL}${ruta}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(15_000),
    })
    const datos = await r.json()
    return r.ok ? datos : { error: r.status === 409 ? datos.error : 'No se pudo guardar.' }
  } catch {
    return { error: 'No se pudo conectar con la API.' }
  }
}

/** Alta de una tarjeta: código nuevo o uno ya impreso. */
function Nueva({ equipos, activas, modo, setModo, alGuardar }: {
  equipos: Equipo[]; activas: Map<string, string>; modo: 'generar' | 'cargar'; setModo: (m: 'generar' | 'cargar') => void; alGuardar: () => void
}) {
  const [equipo, setEquipo] = useState('')
  const [codigo, setCodigo] = useState('')
  const [nota, setNota] = useState('')
  const [reemplazar, setReemplazar] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [id, setId] = useState(() => crypto.randomUUID())
  const [lector, setLector] = useState(false)
  useEffect(() => setLector('BarcodeDetector' in window), [])
  const elegido = equipos.find((e) => e.id === equipo)
  const sedes = [...new Set(equipos.map(sedeDe))].sort()

  const limpiar = () => { setEquipo(''); setCodigo(''); setNota(''); setReemplazar(false); setId(crypto.randomUUID()) }
  // Acepta el código solo o el enlace completo.
  const leer = (texto: string) => texto.trim().replace(/^.*\/e\//, '').toUpperCase()

  async function leerImagen(archivo?: File) {
    if (!archivo) return
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const detector = new (window as any).BarcodeDetector({ formats: ['qr_code'] })
      const [hallado] = await detector.detect(await createImageBitmap(archivo))
      if (!hallado) return setMensaje('No se encontró un QR en la imagen.')
      setCodigo(leer(hallado.rawValue)); setMensaje('Código leído de la imagen.')
    } catch {
      setMensaje('No se pudo leer la imagen. Escriba el código.')
    }
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    setEnviando(true)
    const r = await enviar('/panel/tarjetas', { id, equipo_id: equipo, nota, ...(modo === 'cargar' && { codigo: leer(codigo) }) })
    setEnviando(false)
    if (r.error) return setMensaje(r.error)
    setMensaje(`Guardado: ${r.codigo} quedó en ${elegido?.numero}.`)
    limpiar(); alGuardar()
  }

  return (
    <form id="nueva" onSubmit={guardar} className={`${caja} space-y-3`}>
      <h2 className="text-lg font-semibold">Nueva tarjeta QR</h2>
      <div className="flex gap-1 rounded-xl bg-slate-200 p-1 text-sm font-medium">
        {([['generar', 'Generar código'], ['cargar', 'Cargar uno impreso']] as const).map(([m, texto]) => (
          <button key={m} type="button" aria-pressed={modo === m} onClick={() => { setModo(m); setMensaje('') }}
            className={`flex-1 rounded-lg px-3 py-1.5 ${modo === m ? 'bg-white shadow' : 'text-gray-700'}`}>{texto}</button>
        ))}
      </div>
      <label className="block text-sm">Equipo
        <select value={equipo} onChange={(e) => { setEquipo(e.target.value); setReemplazar(false); setMensaje(''); setId(crypto.randomUUID()) }} required className={campo}>
          <option value="">Seleccionar equipo…</option>
          {sedes.map((s) => (
            <optgroup key={s} label={s}>
              {equipos.filter((e) => sedeDe(e) === s).map((e) => (
                <option key={e.id} value={e.id}>{e.numero} · {e.articulo}{activas.has(e.id) ? '' : ' · sin tarjeta'}</option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      {elegido && <p className="text-sm text-gray-600">Sección: {sedeDe(elegido)}{elegido.ubicacion && ` · ${elegido.ubicacion}`}</p>}
      {modo === 'cargar' && (
        <>
          <label className="block text-sm">Código de la tarjeta o enlace
            <input value={codigo} onChange={(e) => setCodigo(e.target.value)} required placeholder="Ej. 7KX92MQ4" className={campo} />
          </label>
          {lector && (
            <label className="block rounded-lg border border-dashed border-gray-300 p-3 text-sm">O lea el código desde una foto
              <input type="file" accept="image/*" onChange={(e) => leerImagen(e.target.files?.[0])} className="mt-1 block w-full text-sm" />
            </label>
          )}
        </>
      )}
      <label className="block text-sm">Notas (solo para la oficina)
        <textarea value={nota} onChange={(e) => setNota(e.target.value)} maxLength={500} rows={2} className={campo} />
      </label>
      {activas.has(equipo) && (
        <label className="flex items-start gap-2 rounded-lg bg-amber-100 p-3 text-sm text-amber-900">
          <input type="checkbox" checked={reemplazar} onChange={(e) => setReemplazar(e.target.checked)} required className="mt-1" />
          Este equipo ya tiene la tarjeta {activas.get(equipo)}. Al guardar dejará de funcionar y habrá que pegar la nueva.
        </label>
      )}
      <div className="flex gap-3">
        <button disabled={enviando} className={principal}>{enviando ? 'Guardando…' : 'Guardar y registrar'}</button>
        <button type="button" onClick={() => { limpiar(); setMensaje('') }} className={boton}>Cancelar</button>
      </div>
      <p role="status" className="text-sm">{mensaje}</p>
    </form>
  )
}

function Editar({ fila, alCerrar, alGuardar, alAbrir }: { fila: Fila; alCerrar: () => void; alGuardar: () => void; alAbrir: () => void }) {
  const [activa, setActiva] = useState(fila.activa)
  const [nota, setNota] = useState(fila.nota ?? '')
  const [mensaje, setMensaje] = useState('')
  const imagen = useQr(fila.codigo)

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    const r = await enviar(`/panel/tarjetas/${fila.id}`, { activa, nota })
    setMensaje(r.error ?? 'Cambios guardados.')
    if (!r.error) alGuardar()
  }

  return (
    <form id="editar" onSubmit={guardar} className={`${caja} space-y-3`}>
      <h2 className="text-lg font-semibold">Editar tarjeta {fila.codigo}</h2>
      <div className="flex gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {imagen && <img src={imagen} alt={`QR ${fila.codigo}`} className="size-24 rounded border border-gray-200" />}
        <div className="min-w-0 text-sm">
          <p className="font-semibold">{fila.equipo.numero} · {fila.equipo.articulo}</p>
          <p>{sedeDe(fila.equipo)}</p>
          <p className="text-gray-600">{fila.equipo.ubicacion ?? 'Sin ubicación específica'}</p>
          <p className="text-gray-600">Emitida: {hora(fila.emitida_en)}</p>
          <button type="button" onClick={alAbrir} className="text-blue-700 hover:underline">Abrir ficha del extintor</button>
        </div>
      </div>
      <label className="block text-sm">Enlace que contiene el QR
        <input readOnly value={enlace(fila.codigo)} className={`${campo} bg-slate-50`} />
      </label>
      <label className="block text-sm">Estado de la tarjeta
        <select value={activa ? 'si' : 'no'} onChange={(e) => { setActiva(e.target.value === 'si'); setMensaje('') }} className={campo}>
          <option value="si">Activa</option><option value="no">Desactivada (el QR deja de abrir)</option>
        </select>
      </label>
      <label className="block text-sm">Notas
        <textarea value={nota} onChange={(e) => { setNota(e.target.value); setMensaje('') }} maxLength={500} rows={2} className={campo} />
      </label>
      <div className="flex gap-3">
        <button className={principal}>Guardar cambios</button>
        <button type="button" onClick={alCerrar} className={boton}>Cerrar</button>
      </div>
      <p role="status" className="text-sm">{mensaje}</p>
    </form>
  )
}

function Codigo({ fila, elegida, alEditar }: { fila: Fila; elegida: boolean; alEditar: () => void }) {
  const imagen = useQr(fila.codigo)
  const [nombre, color] = situacion(fila.equipo)
  return (
    <li className={`flex gap-3 rounded-lg border p-3 ${elegida ? 'border-[#6b2a70] bg-purple-50' : 'border-gray-200'}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {imagen ? <img src={imagen} alt={`QR ${fila.codigo}`} className="size-20" /> : <span className="size-20" />}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap justify-between gap-2">
          <p className="font-semibold">{fila.equipo.numero} <span className="font-normal text-gray-600">· {fila.codigo}</span></p>
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${fila.activa ? color : GRIS}`}>{fila.activa ? nombre : 'Desactivada'}</span>
        </div>
        <p className="text-sm text-gray-600">{fila.equipo.articulo} · {fila.equipo.ubicacion ?? 'sin ubicación específica'}</p>
        {fila.nota && <p className="break-words text-sm text-gray-600">Nota: {fila.nota}</p>}
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" onClick={alEditar} className={boton}>✎ Editar</button>
          {fila.activa && <>
            <a href={imagen} download={`${fila.equipo.numero}-${fila.codigo}.png`} className={boton}>⤓ Descargar</a>
            <Link href={etiquetas([fila])} className={boton}>⎙ Imprimir etiqueta</Link>
          </>}
        </div>
      </div>
    </li>
  )
}

function Seccion({ nombre, filas, abierta, alternar, elegida, alEditar }: {
  nombre: string; filas: Fila[]; abierta: boolean; alternar: () => void; elegida: string; alEditar: (id: string) => void
}) {
  const [ver, setVer] = useState(PASO)
  const activas = filas.filter((f) => f.activa)
  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-100 px-3 py-2">
        <button type="button" aria-expanded={abierta} onClick={alternar} className="flex-1 text-left font-semibold">{abierta ? '▾' : '▸'} {nombre}</button>
        <span className="text-sm text-gray-600">{filas.length} {filas.length === 1 ? 'código' : 'códigos'}</span>
        {activas.length > 0 && <Link href={etiquetas(activas)} className={boton}>⎙ Etiquetas de la sección</Link>}
      </div>
      {abierta && (
        <>
          <ul className="space-y-2">{filas.slice(0, ver).map((f) => <Codigo key={f.id} fila={f} elegida={elegida === f.id} alEditar={() => alEditar(f.id)} />)}</ul>
          {filas.length > ver && <button type="button" onClick={() => setVer(ver + PASO)} className={boton}>Ver más ({filas.length - ver})</button>}
        </>
      )}
    </section>
  )
}

export default function Codigos() {
  const { datos, error, recargar } = useApi<{ equipos: Equipo[]; tarjetas: Tarjeta[] }>('/panel/tarjetas')
  const [modo, setModo] = useState<'generar' | 'cargar'>('generar')
  const [texto, setTexto] = useState('')
  const [sede, setSede] = useState('')
  const [estado, setEstado] = useState('Activas')
  const [abiertas, setAbiertas] = useState<Record<string, boolean>>({})
  const [elegida, setElegida] = useState('')
  const [ficha, setFicha] = useState('')
  const [local, setLocal] = useState(false)
  useEffect(() => setLocal(['localhost', '127.0.0.1'].includes(window.location.hostname)), [])

  const porId = new Map(datos?.equipos.map((e) => [e.id, e]))
  const todas: Fila[] = (datos?.tarjetas ?? []).flatMap((t) => (porId.has(t.equipo_id) ? [{ ...t, equipo: porId.get(t.equipo_id)! }] : []))
    .sort((a, b) => a.equipo.numero.localeCompare(b.equipo.numero) || Number(b.activa) - Number(a.activa))
  const activas = new Map(todas.filter((f) => f.activa).map((f) => [f.equipo_id, f.codigo]))
  const buscado = texto.trim().toLowerCase()
  const lista = todas.filter((f) => (!sede || sedeDe(f.equipo) === sede) && (!estado || f.activa === (estado === 'Activas')) &&
    [f.codigo, f.equipo.numero, f.equipo.articulo, f.equipo.ubicacion, sedeDe(f.equipo), f.nota].join(' ').toLowerCase().includes(buscado))
  const secciones = [...new Set(lista.map((f) => sedeDe(f.equipo)))].sort()
  const editada = todas.find((f) => f.id === elegida)
  const sinTarjeta = datos ? datos.equipos.length - activas.size : 0

  const irA = (id: string) => requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }))
  const nueva = (m: 'generar' | 'cargar') => { setModo(m); irA('nueva') }

  return (
    <>
      {ficha && <DetalleExtintor id={ficha} alCerrar={() => setFicha('')} alCambiar={recargar} />}
      <Migas ruta={[['Códigos QR']]} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Códigos QR</h1>
          <p className="text-sm text-gray-600">{datos ? `${activas.size} tarjetas activas · ${sinTarjeta} equipos sin tarjeta` : 'Tarjetas de cada equipo'}</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => nueva('cargar')} className={boton}>＋ Cargar código</button>
          <button type="button" onClick={() => nueva('generar')} className={principal}>＋ Generar QR</button>
        </div>
      </div>
      {local && <p className="rounded-lg bg-orange-100 p-3 text-sm text-orange-900">
        Solo de prueba: estos QR apuntan a esta computadora. No imprima tarjetas definitivas hasta tener el dominio.
      </p>}
      {!datos ? <Espera error={error} /> : (
        <div className="grid items-start gap-5 xl:grid-cols-[24rem_minmax(0,1fr)]">
          <div className="space-y-5">
            <Nueva equipos={datos.equipos} activas={activas} modo={modo} setModo={setModo} alGuardar={recargar} />
            {editada && <Editar key={editada.id} fila={editada} alCerrar={() => setElegida('')} alGuardar={recargar} alAbrir={() => setFicha(editada.equipo_id)} />}
          </div>
          <section aria-label="Códigos por sección" className={`${caja} space-y-3`}>
            <h2 className="text-lg font-semibold">Códigos por sección ({lista.length})</h2>
            <div className="flex flex-wrap gap-2">
              <input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Buscar código"
                placeholder="Buscar por código, equipo o sección…" className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-1.5 text-sm" />
              <select aria-label="Filtrar por sección" value={sede} onChange={(e) => setSede(e.target.value)} className={boton}>
                <option value="">Todas las secciones</option>
                {[...new Set(todas.map((f) => sedeDe(f.equipo)))].sort().map((s) => <option key={s}>{s}</option>)}
              </select>
              <select aria-label="Filtrar por estado" value={estado} onChange={(e) => setEstado(e.target.value)} className={boton}>
                <option>Activas</option><option>Desactivadas</option><option value="">Todas</option>
              </select>
            </div>
            {!lista.length && <p className="text-sm text-gray-600">Ningún código coincide.</p>}
            {secciones.map((s, i) => (
              <Seccion key={s} nombre={s} filas={lista.filter((f) => sedeDe(f.equipo) === s)}
                abierta={abiertas[s] ?? (i === 0 || !!buscado)} alternar={() => setAbiertas({ ...abiertas, [s]: !(abiertas[s] ?? i === 0) })}
                elegida={elegida} alEditar={(id) => { setElegida(id); irA('editar') }} />
            ))}
          </section>
        </div>
      )}
    </>
  )
}
