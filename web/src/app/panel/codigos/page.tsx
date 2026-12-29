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
const PASO = 3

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

const AREA = (e: Equipo) => `${sedeDe(e)}${e.ubicacion ? ` - ${e.ubicacion}` : ''}`
const nombreEquipo = (e: Equipo) => `${e.numero} (${e.articulo}${e.datos.marca ? ` - ${e.datos.marca}` : ''})`
const tarjetaCaja = 'rounded-xl border border-gray-200 bg-white p-5 shadow-sm'

/** Un campo con su nombre montado sobre el borde, como en el diseño. */
function Campo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return <label className="block text-sm font-medium">{titulo}{children}</label>
}

/** Sección y equipo: elegir una sección acorta la lista de equipos. */
function Elegir({ equipos, equipo, area, setArea, setEquipo, titulos, sinTarjeta }: {
  equipos: Equipo[]; equipo: string; area: string; setArea: (a: string) => void; setEquipo: (id: string) => void
  titulos: [string, string]; sinTarjeta?: Set<string>
}) {
  const lista = equipos.filter((e) => !area || AREA(e) === area)
  return (
    <>
      <Campo titulo={titulos[0]}>
        <select value={equipo} onChange={(e) => setEquipo(e.target.value)} required className={campo}>
          <option value="">Seleccionar equipo…</option>
          {lista.map((e) => <option key={e.id} value={e.id}>{nombreEquipo(e)}{sinTarjeta?.has(e.id) ? ' · sin tarjeta' : ''}</option>)}
        </select>
      </Campo>
      <Campo titulo={titulos[1]}>
        <select value={area} onChange={(e) => setArea(e.target.value)} className={campo}>
          <option value="">Todas las secciones</option>
          {[...new Set(equipos.map(AREA))].sort().map((a) => <option key={a}>{a}</option>)}
        </select>
      </Campo>
    </>
  )
}

/** Alta de una tarjeta. Sin código escrito se genera uno; con código se registra una ya impresa. */
function Nueva({ equipos, activas, inicial, alGuardar }: {
  equipos: Equipo[]; activas: Map<string, string>; inicial: string; alGuardar: () => void
}) {
  const areaDe = (id: string) => { const e = equipos.find((x) => x.id === id); return e ? AREA(e) : '' }
  const [equipo, setEquipo] = useState(inicial)
  const [area, setArea] = useState(() => areaDe(inicial))
  const [codigo, setCodigo] = useState('')
  const [nota, setNota] = useState('')
  const [reemplazar, setReemplazar] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [encima, setEncima] = useState(false)
  const [id, setId] = useState(() => crypto.randomUUID())
  const sinTarjeta = new Set(equipos.filter((e) => !activas.has(e.id)).map((e) => e.id))

  const elegir = (nuevo: string) => { setEquipo(nuevo); if (nuevo) setArea(areaDe(nuevo)); setReemplazar(false); setMensaje(''); setId(crypto.randomUUID()) }
  const limpiar = () => { setEquipo(''); setArea(''); setCodigo(''); setNota(''); setReemplazar(false); setId(crypto.randomUUID()) }
  // Acepta el código solo o el enlace completo.
  const leer = (texto: string) => texto.trim().replace(/^.*\/e\//, '').toUpperCase()

  async function leerImagen(archivo?: File) {
    if (!archivo) return
    if (!('BarcodeDetector' in window)) return setMensaje('Este navegador no lee QR de una imagen. Escriba el código.')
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
    const r = await enviar('/panel/tarjetas', { id, equipo_id: equipo, nota, ...(codigo.trim() && { codigo: leer(codigo) }) })
    setEnviando(false)
    if (r.error) return setMensaje(r.error)
    setMensaje(`Guardado: ${r.codigo} quedó registrado.`)
    limpiar(); alGuardar()
  }

  return (
    <form id="nueva" onSubmit={guardar} className={`${tarjetaCaja} space-y-3`}>
      <h3 className="text-lg font-semibold"><span aria-hidden className="text-[#6b2a70]">⤒ </span>Cargar nuevo código QR</h3>
      <Elegir equipos={equipos} equipo={equipo} area={area} setEquipo={elegir} setArea={(a) => { setArea(a); setEquipo(''); setReemplazar(false) }}
        titulos={['Asociar a equipo o ubicación', 'Sección / área']} sinTarjeta={sinTarjeta} />
      <Campo titulo="Identificador / código">
        <input id="codigo-nuevo" value={codigo} onChange={(e) => setCodigo(e.target.value)} placeholder="Se genera al guardar. Escríbalo si la tarjeta ya está impresa" className={campo} />
      </Campo>
      <div onDragOver={(e) => { e.preventDefault(); setEncima(true) }} onDragLeave={() => setEncima(false)}
        onDrop={(e) => { e.preventDefault(); setEncima(false); leerImagen(e.dataTransfer.files[0]) }}
        className={`flex items-center gap-3 rounded-lg border-2 border-dashed p-3 text-sm ${encima ? 'border-[#6b2a70] bg-purple-50' : 'border-gray-300'}`}>
        <span aria-hidden className="text-4xl text-gray-400">▦</span>
        <div>
          <p>Cargar o arrastrar imagen de código QR (JPG, PNG) o tomarle una foto</p>
          <label className={`${boton} mt-2 inline-block cursor-pointer focus-within:ring-2`}>🗀 Seleccionar archivo
            <input type="file" accept="image/*" onChange={(e) => { leerImagen(e.target.files?.[0]); e.target.value = '' }} className="sr-only" />
          </label>
        </div>
      </div>
      <textarea value={nota} onChange={(e) => setNota(e.target.value)} maxLength={500} rows={2} aria-label="Notas" placeholder="Notas / información adicional" className={campo} />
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

function Editar({ fila, todas, equipos, elegir, alGuardar, alAbrir, alReemplazar }: {
  fila: Fila; todas: Fila[]; equipos: Equipo[]; elegir: (id: string) => void; alGuardar: () => void; alAbrir: () => void; alReemplazar: () => void
}) {
  const [activa, setActiva] = useState(fila.activa)
  const [nota, setNota] = useState(fila.nota ?? '')
  const [mensaje, setMensaje] = useState('')
  const [area, setArea] = useState(AREA(fila.equipo))
  const imagen = useQr(fila.codigo)
  // Elegir otro equipo abre su tarjeta: el código no se pasa de un equipo a otro.
  const conTarjeta = equipos.filter((e) => todas.some((t) => t.equipo_id === e.id))
  const abrirDe = (equipo: string) => { const t = todas.find((x) => x.equipo_id === equipo); if (t) elegir(t.id) }
  const cambiarArea = (a: string) => { setArea(a); const primero = conTarjeta.find((e) => !a || AREA(e) === a); if (primero && a) abrirDe(primero.id) }

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    const r = await enviar(`/panel/tarjetas/${fila.id}`, { activa, nota })
    setMensaje(r.error ?? 'Cambios guardados.')
    if (!r.error) alGuardar()
  }

  return (
    <form id="editar" onSubmit={guardar} className={`${tarjetaCaja} space-y-3`}>
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-lg font-semibold"><span aria-hidden className="text-[#6b2a70]">✎ </span>Editar código QR (formulario)</h3>
        <span className={`whitespace-nowrap rounded-full px-3 py-0.5 text-xs font-medium ${VERDE}`}>En edición</span>
      </div>
      <p className="text-sm text-gray-600">Editar código QR seleccionado: <b className="text-gray-900">QR-{fila.equipo.numero} · {fila.codigo}</b></p>
      <Elegir equipos={conTarjeta} equipo={fila.equipo_id} area={area} setEquipo={abrirDe} setArea={cambiarArea}
        titulos={['Equipo asociado', 'Sección / ubicación']} />
      <div className="flex gap-3">
        <div className="min-w-0 flex-1 space-y-3">
          <Campo titulo="URL / contenido QR">
            <input readOnly value={enlace(fila.codigo)} className={`${campo} bg-slate-50`} />
          </Campo>
          <Campo titulo="Estado">
            <select value={activa ? 'si' : 'no'} onChange={(e) => { setActiva(e.target.value === 'si'); setMensaje('') }} className={campo}>
              <option value="si">Activo</option><option value="no">Desactivado (el QR deja de abrir)</option>
            </select>
          </Campo>
        </div>
        <div className="relative self-center rounded-lg border border-gray-200 p-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {imagen ? <img src={imagen} alt={`QR ${fila.codigo}`} className="size-28" /> : <span className="block size-28" />}
          <button type="button" onClick={alReemplazar} title="Reemplazar tarjeta" aria-label="Reemplazar tarjeta"
            className="absolute -bottom-2 -right-2 grid size-8 place-items-center rounded-full border border-gray-300 bg-white shadow hover:bg-gray-100">✎</button>
        </div>
      </div>
      <textarea value={nota} onChange={(e) => { setNota(e.target.value); setMensaje('') }} maxLength={500} rows={2} aria-label="Notas de la tarjeta" placeholder="Notas / información adicional" className={campo} />
      <p className="text-sm text-gray-600">Emitida: {hora(fila.emitida_en)} · <button type="button" onClick={alAbrir} className="text-blue-700 hover:underline">Abrir ficha del extintor</button></p>
      <div className="flex gap-3">
        <button className={principal}>Guardar cambios</button>
        <button type="button" onClick={() => { setActiva(fila.activa); setNota(fila.nota ?? ''); setMensaje('') }} className={boton}>Cancelar</button>
      </div>
      <p role="status" className="text-sm">{mensaje}</p>
    </form>
  )
}

const estadoDe = (f: Fila): [string, string] => (f.activa ? situacion(f.equipo) : ['Desactivada', GRIS])

function Codigo({ fila, elegida, alEditar }: { fila: Fila; elegida: boolean; alEditar: () => void }) {
  const imagen = useQr(fila.codigo)
  const [nombre, color] = estadoDe(fila)
  const accion = `${boton} whitespace-nowrap`
  return (
    <li className={`flex gap-4 rounded-xl border p-4 ${elegida ? 'border-2 border-[#6b2a70] bg-purple-50' : 'border-gray-200 bg-white'}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {imagen ? <img src={imagen} alt={`QR ${fila.codigo}`} className="size-24" /> : <span className="size-24" />}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <p className="text-lg font-semibold">QR-{fila.equipo.numero}</p>
          <span className={`rounded-full px-3 py-0.5 text-sm font-medium ${color}`}>{nombre}</span>
        </div>
        <p className="text-sm">{nombreEquipo(fila.equipo)}</p>
        <p className="break-words text-sm text-gray-600">{fila.equipo.ubicacion ?? 'Sin ubicación específica'} · {fila.codigo}{fila.nota && ` · ${fila.nota}`}</p>
        <div className="mt-2 flex flex-wrap justify-end gap-2">
          <button type="button" onClick={alEditar} className={accion}>✎ Editar</button>
          {fila.activa && <>
            <a href={imagen} download={`QR-${fila.equipo.numero}.png`} className={accion}>⤓ Descargar</a>
            <Link href={etiquetas([fila])} className={accion}>⎙ Imprimir</Link>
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
    <section className="space-y-3">
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-gray-200 bg-slate-50 px-4 py-2.5">
        <button type="button" aria-expanded={abierta} onClick={alternar} className="flex-1 text-left font-semibold">{abierta ? '⌄' : '›'} Sección: {nombre}</button>
        {activas.length > 0 && <Link href={etiquetas(activas)} className="text-sm text-blue-700 hover:underline">Imprimir sección</Link>}
        <span className="text-sm text-gray-600">{filas.length} {filas.length === 1 ? 'código' : 'códigos'}</span>
      </div>
      {abierta && (
        <>
          <ul className="space-y-3">{filas.slice(0, ver).map((f) => <Codigo key={f.id} fila={f} elegida={elegida === f.id} alEditar={() => alEditar(f.id)} />)}</ul>
          {filas.length > ver && <button type="button" onClick={() => setVer(ver + 10)} className={boton}>Ver más ({filas.length - ver})</button>}
        </>
      )}
    </section>
  )
}

export default function Codigos() {
  const { datos, error, recargar } = useApi<{ equipos: Equipo[]; tarjetas: Tarjeta[] }>('/panel/tarjetas')
  const resumen = useApi<{ tecnicos: unknown[] }>('/panel/resumen')
  const [texto, setTexto] = useState('')
  const [sede, setSede] = useState('')
  const [estado, setEstado] = useState('')
  const [cerradas, setCerradas] = useState<Record<string, boolean>>({})
  const [elegida, setElegida] = useState('')
  const [ficha, setFicha] = useState('')
  // Cambiar la llave vuelve a montar el formulario de alta con ese equipo.
  const [alta, setAlta] = useState({ llave: 0, equipo: '' })
  const [local, setLocal] = useState(false)
  const [favorita, setFavorita] = useState(false)
  useEffect(() => {
    setLocal(/^(localhost|127\.0\.0\.1)$|\.trycloudflare\.com$/.test(window.location.hostname))
    setFavorita(localStorage.getItem('favorita:/panel/codigos') === 'si')
  }, [])

  const porId = new Map(datos?.equipos.map((e) => [e.id, e]))
  const todas: Fila[] = (datos?.tarjetas ?? []).flatMap((t) => (porId.has(t.equipo_id) ? [{ ...t, equipo: porId.get(t.equipo_id)! }] : []))
    .sort((a, b) => a.equipo.numero.localeCompare(b.equipo.numero) || Number(b.activa) - Number(a.activa))
  const activas = new Map(todas.filter((f) => f.activa).map((f) => [f.equipo_id, f.codigo]))
  const buscado = texto.trim().toLowerCase()
  const lista = todas.filter((f) => (!sede || sedeDe(f.equipo) === sede) && (!estado || estadoDe(f)[0] === estado) &&
    [`qr-${f.equipo.numero}`, f.codigo, f.equipo.articulo, AREA(f.equipo), f.nota].join(' ').toLowerCase().includes(buscado))
  const secciones = [...new Set(lista.map((f) => sedeDe(f.equipo)))].sort()
  const editada = todas.find((f) => f.id === elegida) ?? todas[0]
  const sinTarjeta = datos ? datos.equipos.length - activas.size : 0
  const miembros = resumen.datos?.tecnicos.length

  const irA = (id: string) => requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }))
  const nueva = (equipo: string, foco?: string) => {
    setAlta({ llave: alta.llave + 1, equipo })
    requestAnimationFrame(() => { irA('nueva'); if (foco) document.getElementById(foco)?.focus({ preventScroll: true }) })
  }
  const marcarFavorita = () => { setFavorita(!favorita); localStorage.setItem('favorita:/panel/codigos', favorita ? '' : 'si'); window.dispatchEvent(new Event('cepasi:favorita')) }

  return (
    <>
      {ficha && <DetalleExtintor id={ficha} alCerrar={() => setFicha('')} alCambiar={recargar} />}
      <Migas ruta={[['Códigos QR']]} />
      <header className="-mx-4 !-mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 bg-white px-4 py-4 md:-mx-6 md:px-6">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold"># códigos-qr
            <button type="button" aria-pressed={favorita} aria-label="Marcar como favorita" onClick={marcarFavorita}
              className={`text-xl ${favorita ? 'text-amber-500' : 'text-gray-500'}`}>{favorita ? '★' : '☆'}</button>
          </h1>
          <p className="text-sm text-gray-600">
            {miembros !== undefined && <>👥 {miembros} {miembros === 1 ? 'técnico' : 'técnicos'} | </>}
            Gestión, carga, generación y edición de códigos QR para equipos de seguridad y ubicaciones
          </p>
          {datos && <p className="text-sm text-gray-600">{activas.size} tarjetas activas · {sinTarjeta} equipos sin tarjeta</p>}
        </div>
        <div className="flex gap-3">
          <button type="button" onClick={() => nueva('', 'codigo-nuevo')} className={principal}>＋ Cargar código QR</button>
          <button type="button" onClick={() => nueva('')} className={principal}>＋ Generar QR</button>
        </div>
      </header>
      {local && <p className="rounded-lg bg-orange-100 p-3 text-sm text-orange-900">
        Solo de prueba: estos QR apuntan a una dirección temporal. No imprima tarjetas definitivas hasta tener el dominio.
      </p>}
      {!datos ? <Espera error={error} /> : (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div className="space-y-4">
            <h2 className="text-xl font-bold">Formularios de gestión de códigos QR</h2>
            <Nueva key={alta.llave} equipos={datos.equipos} activas={activas} inicial={alta.equipo} alGuardar={recargar} />
            {editada && <Editar key={editada.id} fila={editada} todas={todas} equipos={datos.equipos} elegir={setElegida} alGuardar={recargar}
              alAbrir={() => setFicha(editada.equipo_id)} alReemplazar={() => nueva(editada.equipo_id)} />}
          </div>
          <section aria-label="Códigos por sección" className="space-y-4">
            <h2 className="text-xl font-bold">Códigos QR por secciones</h2>
            <div className={`${tarjetaCaja} space-y-3`}>
              <div className="flex flex-wrap gap-2">
                <input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Buscar código"
                  placeholder="Buscar por código, equipo o sección…" className="min-w-48 flex-1 rounded-lg border border-gray-300 px-3 py-1.5 text-sm" />
                <select aria-label="Filtrar por sección" value={sede} onChange={(e) => setSede(e.target.value)} className={`${boton} max-w-48`}>
                  <option value="">Sección: todas</option>
                  {[...new Set(todas.map((f) => sedeDe(f.equipo)))].sort().map((s) => <option key={s}>{s}</option>)}
                </select>
                <select aria-label="Filtrar por estado" value={estado} onChange={(e) => setEstado(e.target.value)} className={boton}>
                  <option value="">Estado: todos</option>
                  {[...new Set(todas.map((f) => estadoDe(f)[0]))].sort().map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
              {!lista.length && <p className="text-sm text-gray-600">Ningún código coincide.</p>}
              <div className="space-y-3 xl:max-h-[75rem] xl:overflow-y-auto">
                {secciones.map((s) => (
                  <Seccion key={s} nombre={s} filas={lista.filter((f) => sedeDe(f.equipo) === s)}
                    abierta={!cerradas[s]} alternar={() => setCerradas({ ...cerradas, [s]: !cerradas[s] })}
                    elegida={editada?.id ?? ''} alEditar={(id) => { setElegida(id); irA('editar') }} />
                ))}
              </div>
            </div>
          </section>
        </div>
      )}
    </>
  )
}
