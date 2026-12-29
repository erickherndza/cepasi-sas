'use client'
import Link from 'next/link'
import { useState } from 'react'
import { Migas } from '../../../../componentes/migas'
import { Espera, GRIS, NARANJA, Tarjeta, useApi, VERDE } from '../../../../componentes/panel'
import { adivinarColumnas, descargarCsv, leerArchivo } from '../../../../lib/archivo'

const CAMPOS: [string, string, string[]][] = [
  ['numero', 'Número del equipo', ['numero', 'numerodelequipo', 'codigo', 'no', 'num']],
  ['articulo', 'Tipo de extintor', ['tipo', 'tipodeextintor', 'articulo', 'modelo']],
  ['cliente', 'Cliente', ['cliente', 'empresa']],
  ['sede', 'Sede', ['sede', 'sucursal', 'planta']],
  ['ubicacion', 'Ubicación específica', ['ubicacion', 'ubicacionespecifica', 'area']],
  ['instalado', 'Fecha de instalación', ['fechadeinstalacion', 'instalacion', 'instalado']],
  ['mantenimiento', 'Último mantenimiento', ['ultimomantenimiento', 'mantenimiento', 'ultimarecarga', 'recarga']],
  ['lote', 'Lote o serie', ['lote', 'serie', 'loteoserie']],
]
const boton = 'rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-gray-100'
const principal = 'rounded-lg bg-[#6b2a70] px-4 py-2 text-sm font-semibold text-white hover:bg-[#54205a] disabled:opacity-60'
const campo = 'mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm'

type Catalogo = { articulos: string[]; clientes: { nombre: string; sedes: string[] }[]; tecnicos: { id: string; nombre: string }[] }
type Resultado = { fila: number; numero: string; estado: string; detalle: string }
type Filas = Record<string, string>[]
const ESTADO: Record<string, [string, string]> = { nuevo: ['Nuevo', VERDE], repetido: ['Ya existe', GRIS], error: ['Con error', NARANJA] }

async function enviar(equipos: Filas, tecnico: string, simular: boolean, autoNumero: boolean): Promise<Resultado[] | string> {
  try {
    const r = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/panel/equipos/importar`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ equipos, tecnico, simular, auto_numero: autoNumero }), signal: AbortSignal.timeout(60_000),
    })
    const datos = await r.json()
    return r.ok ? datos : [400, 409].includes(r.status) && datos.error ? datos.error : 'No se pudo guardar.'
  } catch {
    return 'No se pudo conectar con la API.'
  }
}

function Tecnico({ catalogo, valor, cambiar }: { catalogo: Catalogo; valor: string; cambiar: (v: string) => void }) {
  return (
    <label className="block max-w-sm text-sm">Registrado por *
      <select required value={valor} onChange={(e) => cambiar(e.target.value)} className={campo}>
        <option value="">Elegir técnico…</option>
        {catalogo.tecnicos.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
      </select>
    </label>
  )
}

function Uno({ catalogo }: { catalogo: Catalogo }) {
  const [tecnico, setTecnico] = useState('')
  const [cliente, setCliente] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const sedes = catalogo.clientes.find((c) => c.nombre === cliente)?.sedes ?? []
  const hoy = new Date().toLocaleDateString('en-CA')

  async function guardar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const formulario = e.currentTarget
    setOcupado(true)
    const r = await enviar([Object.fromEntries(new FormData(formulario)) as Record<string, string>], tecnico, false, true)
    setOcupado(false)
    if (typeof r === 'string') return setMensaje(r)
    const [fila] = r
    setMensaje(fila.estado === 'nuevo' ? `Guardado ${fila.numero}. ${fila.detalle}. Ya tiene código QR.` : fila.detalle)
    if (fila.estado === 'nuevo') { formulario.reset(); setCliente('') }
  }

  return (
    <Tarjeta titulo="Agregar un extintor">
      <form onSubmit={guardar} onChange={() => setMensaje('')} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">Número del equipo
            <input name="numero" placeholder="Vacío: se asigna el siguiente" className={campo} />
          </label>
          <label className="text-sm">Tipo de extintor *
            <select name="articulo" required className={campo}>
              <option value="">Elegir…</option>
              {catalogo.articulos.map((a) => <option key={a}>{a}</option>)}
            </select>
          </label>
          <label className="text-sm">Cliente
            <select name="cliente" value={cliente} onChange={(e) => setCliente(e.target.value)} className={campo}>
              <option value="">Ninguno: queda en el almacén</option>
              {catalogo.clientes.map((c) => <option key={c.nombre}>{c.nombre}</option>)}
            </select>
          </label>
          <label className="text-sm">Lote o serie<input name="lote" className={campo} /></label>
          {cliente && (
            <>
              <label className="text-sm">Sede *
                <select key={cliente} name="sede" required className={campo}>
                  <option value="">{sedes.length ? 'Elegir…' : 'Este cliente no tiene sedes'}</option>
                  {sedes.map((s) => <option key={s}>{s}</option>)}
                </select>
              </label>
              <label className="text-sm">Ubicación específica<input name="ubicacion" placeholder="Ej. Pasillo A" className={campo} /></label>
              <label className="text-sm">Fecha de instalación *<input name="instalado" type="date" required max={hoy} className={campo} /></label>
              <label className="text-sm">Último mantenimiento (si tuvo)<input name="mantenimiento" type="date" max={hoy} className={campo} /></label>
            </>
          )}
        </div>
        <Tecnico catalogo={catalogo} valor={tecnico} cambiar={setTecnico} />
        <button disabled={ocupado} className={principal}>Guardar extintor</button>
        <p role="status" className="text-sm font-medium">{mensaje} {mensaje.startsWith('Guardado') && <Link href="/panel/equipos" className="text-blue-700 underline">Ver inventario</Link>}</p>
      </form>
    </Tarjeta>
  )
}

function Archivo({ catalogo }: { catalogo: Catalogo }) {
  const [tabla, setTabla] = useState<string[][]>()
  const [columnas, setColumnas] = useState<Record<string, number>>({})
  const [tecnico, setTecnico] = useState('')
  const [autoNumero, setAutoNumero] = useState(false)
  const [vista, setVista] = useState<Resultado[]>()
  const [hecho, setHecho] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const [ocupado, setOcupado] = useState(false)

  const limpiar = () => { setTabla(undefined); setVista(undefined); setHecho(false); setMensaje('') }
  async function leer(archivo?: File) {
    limpiar()
    if (!archivo) return
    try {
      const filas = await leerArchivo(archivo)
      setTabla(filas)
      setColumnas(adivinarColumnas(filas[0], CAMPOS))
    } catch (e) {
      setMensaje((e as Error).message)
    }
  }
  async function importar(simular: boolean) {
    setOcupado(true)
    const equipos = tabla!.slice(1).map((f) => Object.fromEntries(
      CAMPOS.filter(([clave]) => columnas[clave] >= 0).map(([clave]) => [clave, f[columnas[clave]] ?? ''])))
    const r = await enviar(equipos, tecnico, simular, autoNumero)
    setOcupado(false)
    if (typeof r === 'string') return setMensaje(r)
    setVista(r); setHecho(!simular)
    setMensaje(simular ? '' : 'Importación terminada. Cada equipo nuevo ya tiene código QR.')
  }
  const cuenta = (estado: string) => vista?.filter((r) => r.estado === estado).length ?? 0
  const plantilla = () => descargarCsv('plantilla-extintores.csv', [CAMPOS.map((c) => c[1]),
    ['EXT-01001', catalogo.articulos[0] ?? '', catalogo.clientes[0]?.nombre ?? '', catalogo.clientes[0]?.sedes[0] ?? '', 'Pasillo A', '15/03/2026', '', '']])

  return (
    <Tarjeta titulo="Importar el listado: CSV o Excel">
      <div className="space-y-4">
        <p className="text-sm text-gray-600">La primera fila deben ser los títulos. El cliente y la sede deben estar registrados, y las fechas van como día/mes/año.</p>
        <div className="flex flex-wrap items-center gap-3">
          <label className={`${boton} cursor-pointer focus-within:ring-2`}>1. Elegir archivo (.xlsx o .csv)
            <input type="file" accept=".xlsx,.csv,.txt" onChange={(e) => { leer(e.target.files?.[0]); e.target.value = '' }} className="sr-only" />
          </label>
          <button type="button" onClick={plantilla} className={boton}>⤓ Descargar plantilla</button>
        </div>
        <details className="text-sm"><summary className="cursor-pointer font-medium">Tipos de extintor del catálogo</summary>
          <p className="mt-1 text-gray-600">{catalogo.articulos.join(' · ')}</p>
        </details>
        {tabla && (
          <>
            <h3 className="font-semibold">2. Qué columna es cada dato ({tabla.length - 1} filas)</h3>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {CAMPOS.map(([clave, titulo]) => (
                <label key={clave} className="text-sm">{titulo}{clave === 'articulo' && ' *'}
                  <select value={columnas[clave]} disabled={hecho} onChange={(e) => { setColumnas({ ...columnas, [clave]: Number(e.target.value) }); setVista(undefined) }} className={campo}>
                    <option value={-1}>No está en el archivo</option>
                    {tabla[0].map((t, i) => <option key={i} value={i}>{t || `Columna ${i + 1}`} (ej. {tabla[1][i]?.slice(0, 25) || 'vacío'})</option>)}
                  </select>
                </label>
              ))}
            </div>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={autoNumero} disabled={hecho} onChange={(e) => { setAutoNumero(e.target.checked); setVista(undefined) }} className="mt-1" />
              <span>Asignar número a las filas que no lo traen. Si sube ese mismo archivo otra vez, esas filas se duplican.</span>
            </label>
            <Tecnico catalogo={catalogo} valor={tecnico} cambiar={(v) => { setTecnico(v); setMensaje('') }} />
            <button type="button" disabled={!(columnas.articulo >= 0) || !tecnico || ocupado || hecho} onClick={() => importar(true)} className={principal}>3. Revisar antes de importar</button>
          </>
        )}
        {vista && (
          <>
            <p className="text-sm font-medium">{cuenta('nuevo')} nuevos · {cuenta('repetido')} ya existen · {cuenta('error')} con error</p>
            <ul className="max-h-96 divide-y divide-gray-100 overflow-y-auto rounded-lg border border-gray-200 text-sm">
              {vista.map((r) => (
                <li key={r.fila} className="flex flex-wrap items-center gap-3 px-3 py-2">
                  <span className="w-10 text-gray-500">{r.fila}</span>
                  <span className="w-28 font-medium">{r.numero || '(sin número)'}</span>
                  <span className="min-w-0 flex-1 break-words text-gray-600">{r.detalle}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${ESTADO[r.estado][1]}`}>{ESTADO[r.estado][0]}</span>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-3">
              {!hecho && <button type="button" disabled={ocupado || !cuenta('nuevo')} onClick={() => importar(false)} className={principal}>4. Confirmar importación</button>}
              <button type="button" onClick={limpiar} className={boton}>{hecho ? 'Importar otro archivo' : 'Cancelar'}</button>
              {hecho && <Link href="/panel/equipos" className={boton}>Ver inventario</Link>}
            </div>
            {!hecho && <p className="text-sm text-gray-600">Solo se guardan las filas «Nuevo». Lo importado queda en el historial y no se borra.</p>}
          </>
        )}
        <p role="status" className="text-sm font-medium">{mensaje}</p>
      </div>
    </Tarjeta>
  )
}

export default function NuevoEquipo() {
  const { datos, error } = useApi<Catalogo>('/panel/catalogo')
  const [forma, setForma] = useState('uno')
  return (
    <>
      <Migas ruta={[['Inventario', '/panel/equipos'], ['Agregar extintor']]} />
      <h1 className="text-2xl font-bold">Agregar extintor</h1>
      <div className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-xl bg-slate-200 p-1">
        {[['uno', 'Uno a uno'], ['archivo', 'Importar CSV o Excel']].map(([clave, texto]) => (
          <button key={clave} type="button" aria-pressed={forma === clave} onClick={() => setForma(clave)}
            className={`whitespace-nowrap rounded-lg px-4 py-1.5 text-sm font-medium ${forma === clave ? 'bg-white shadow' : 'text-gray-700'}`}>{texto}</button>
        ))}
      </div>
      {!datos ? <Espera error={error} /> : forma === 'uno' ? <Uno catalogo={datos} /> : <Archivo catalogo={datos} />}
    </>
  )
}
