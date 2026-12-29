'use client'
import Link from 'next/link'
import { useState } from 'react'
import { Migas } from '../../../../componentes/migas'
import { AMBAR, Espera, GRIS, hora, NARANJA, Tarjeta, useApi, VERDE } from '../../../../componentes/panel'
import { adivinarColumnas, descargarCsv, leerArchivo } from '../../../../lib/archivo'

// Campo, nombre que se muestra y otros títulos con que suele venir en un archivo.
const CAMPOS: [string, string, string[]][] = [
  ['nombre', 'Nombre del cliente', ['nombre', 'cliente', 'empresa', 'razonsocial']],
  ['actividad', 'Actividad o sector', ['actividad', 'sector', 'giro']],
  ['rnc', 'RNC', ['rnc', 'cedula']],
  ['direccion', 'Dirección', ['direccion']],
  ['telefono', 'Teléfono', ['telefono', 'tel']],
  ['correo', 'Correo', ['correo', 'email']],
  ['sede', 'Sede o sucursal', ['sede', 'sucursal', 'planta']],
  ['contacto_nombre', 'Persona de enlace', ['personadeenlace', 'contacto', 'encargado']],
  ['contacto_cargo', 'Cargo del enlace', ['cargo', 'cargodelenlace', 'puesto']],
  ['contacto_telefono', 'Teléfono del enlace', ['telefonodelenlace', 'telefonocontacto', 'celular']],
  ['contacto_correo', 'Correo del enlace', ['correodelenlace', 'correocontacto']],
]
const boton = 'rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-gray-100'
const principal = 'rounded-lg bg-[#6b2a70] px-4 py-2 text-sm font-semibold text-white hover:bg-[#54205a] disabled:opacity-60'
const campo = 'mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm'
const api = process.env.NEXT_PUBLIC_API_URL

type Resultado = { fila: number; nombre: string; estado: string; detalle: string }
type Filas = Record<string, string>[]
const ESTADO: Record<string, [string, string]> = { nuevo: ['Nuevo', VERDE], sede: ['Sede nueva', AMBAR], repetido: ['Ya existe', GRIS], error: ['Con error', NARANJA] }

async function importar(clientes: Filas, simular: boolean): Promise<Resultado[] | string> {
  try {
    const r = await fetch(`${api}/panel/clientes/importar`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ clientes, simular }), signal: AbortSignal.timeout(30_000),
    })
    const datos = await r.json()
    return r.ok ? datos : r.status === 409 ? datos.error : 'No se pudo guardar.'
  } catch {
    return 'No se pudo conectar con la API.'
  }
}

function Tabla({ lista }: { lista: Resultado[] }) {
  return (
    <ul className="max-h-96 divide-y divide-gray-100 overflow-y-auto rounded-lg border border-gray-200 text-sm">
      {lista.map((r) => (
        <li key={r.fila} className="flex flex-wrap items-center gap-3 px-3 py-2">
          <span className="w-12 text-gray-500">{r.fila}</span>
          <span className="min-w-0 flex-1 break-words font-medium">{r.nombre || '(sin nombre)'}</span>
          <span className="text-gray-600">{r.detalle}</span>
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${ESTADO[r.estado][1]}`}>{ESTADO[r.estado][0]}</span>
        </li>
      ))}
    </ul>
  )
}

function Manual() {
  const [mensaje, setMensaje] = useState('')
  const [creado, setCreado] = useState(false)
  async function guardar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const formulario = e.currentTarget
    const r = await importar([Object.fromEntries(new FormData(formulario)) as Record<string, string>], false)
    if (typeof r === 'string') return setMensaje(r)
    const [fila] = r
    setCreado(fila.estado === 'nuevo' || fila.estado === 'sede')
    setMensaje(fila.estado === 'error' ? fila.detalle : fila.estado === 'repetido' ? 'Ese cliente ya existe: no se cambió nada.' : `Guardado: ${fila.detalle}.`)
    if (fila.estado === 'nuevo') formulario.reset()
  }
  return (
    <Tarjeta titulo="Registro manual">
      <form onSubmit={guardar} onChange={() => setMensaje('')} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          {CAMPOS.map(([clave, titulo]) => (
            <label key={clave} className="text-sm">{titulo}{clave === 'nombre' && ' *'}
              <input name={clave} required={clave === 'nombre'} type={clave.endsWith('correo') ? 'email' : clave.endsWith('telefono') ? 'tel' : 'text'} className={campo} />
            </label>
          ))}
        </div>
        <button className={principal}>Guardar cliente</button>
        <p role="status" className="text-sm font-medium">{mensaje} {creado && mensaje && <Link href="/panel/clientes" className="text-blue-700 underline">Ver clientes</Link>}</p>
      </form>
    </Tarjeta>
  )
}

const plantilla = () => descargarCsv('plantilla-clientes.csv', [CAMPOS.map((c) => c[1]),
  ['Cliente de ejemplo', 'Comercial', '', 'Calle Ejemplo 1', '809-555-0100', 'info@ejemplo.com', 'Principal', 'Persona de ejemplo', 'Encargada', '809-555-0101', 'persona@ejemplo.com']])

function Archivo() {
  const [tabla, setTabla] = useState<string[][]>()
  const [columnas, setColumnas] = useState<Record<string, number>>({})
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

  const clientes = (): Filas => tabla!.slice(1).map((f) => Object.fromEntries(
    CAMPOS.filter(([clave]) => columnas[clave] >= 0).map(([clave]) => [clave, f[columnas[clave]] ?? ''])))

  async function enviar(simular: boolean) {
    setOcupado(true)
    const r = await importar(clientes(), simular)
    setOcupado(false)
    if (typeof r === 'string') return setMensaje(r)
    setVista(r); setHecho(!simular)
    setMensaje(simular ? '' : 'Importación terminada.')
  }
  const cuenta = (estado: string) => vista?.filter((r) => r.estado === estado).length ?? 0

  return (
    <Tarjeta titulo="Desde un archivo: CSV o Excel">
      <div className="space-y-4">
        <p className="text-sm text-gray-600">Sirve el Excel que ya tengan: en el paso 2 se indica qué columna es cada dato. La primera fila deben ser los títulos.</p>
        <div className="flex flex-wrap items-center gap-3">
          <label className={`${boton} cursor-pointer focus-within:ring-2`}>1. Elegir archivo (.xlsx o .csv)
            <input type="file" accept=".xlsx,.csv,.txt" onChange={(e) => { leer(e.target.files?.[0]); e.target.value = '' }} className="sr-only" />
          </label>
          <button type="button" onClick={plantilla} className={boton}>⤓ Descargar plantilla</button>
        </div>
        {tabla && (
          <>
            <h3 className="font-semibold">2. Qué columna es cada dato ({tabla.length - 1} filas)</h3>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {CAMPOS.map(([clave, titulo]) => (
                <label key={clave} className="text-sm">{titulo}{clave === 'nombre' && ' *'}
                  <select value={columnas[clave]} disabled={hecho} onChange={(e) => { setColumnas({ ...columnas, [clave]: Number(e.target.value) }); setVista(undefined) }} className={campo}>
                    <option value={-1}>No está en el archivo</option>
                    {tabla[0].map((t, i) => <option key={i} value={i}>{t || `Columna ${i + 1}`} (ej. {tabla[1][i]?.slice(0, 25) || 'vacío'})</option>)}
                  </select>
                </label>
              ))}
            </div>
            <button type="button" disabled={!(columnas.nombre >= 0) || ocupado || hecho} onClick={() => enviar(true)} className={principal}>3. Revisar antes de importar</button>
          </>
        )}
        {vista && (
          <>
            <p className="text-sm font-medium">{cuenta('nuevo')} clientes nuevos · {cuenta('sede')} sedes nuevas · {cuenta('repetido')} ya existen · {cuenta('error')} con error</p>
            <Tabla lista={vista} />
            <div className="flex flex-wrap gap-3">
              {!hecho && <button type="button" disabled={ocupado || !(cuenta('nuevo') + cuenta('sede'))} onClick={() => enviar(false)} className={principal}>4. Confirmar importación</button>}
              <button type="button" onClick={limpiar} className={boton}>{hecho ? 'Importar otro archivo' : 'Cancelar'}</button>
              {hecho && <Link href="/panel/clientes" className={boton}>Ver clientes</Link>}
            </div>
            {!hecho && cuenta('error') > 0 && <p className="text-sm text-gray-600">Las filas con error no se importan.</p>}
          </>
        )}
        <p role="status" className="text-sm font-medium">{mensaje}</p>
      </div>
    </Tarjeta>
  )
}

function Conexion() {
  const { datos, error, recargar } = useApi<{ activa: string | null }>('/panel/integracion')
  const [clave, setClave] = useState('')
  const [confirmo, setConfirmo] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const direccion = `${typeof window === 'undefined' ? '' : new URL(api || '/', window.location.origin).href.replace(/\/$/, '')}/integracion/clientes`

  async function cambiar(revocar: boolean) {
    const r = await fetch(`${api}/panel/integracion`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ revocar }), signal: AbortSignal.timeout(15_000),
    }).catch(() => null)
    if (!r?.ok) return setMensaje('No se pudo completar.')
    setClave((await r.json()).clave ?? ''); setConfirmo(false); setMensaje(revocar ? 'Llave revocada.' : '')
    recargar()
  }

  return (
    <Tarjeta titulo="Conectar otro sistema por API">
      <div className="space-y-4 text-sm">
        <p className="text-gray-600">El sistema que usen envía sus clientes a Cepasi con una llave. Lo que ya existe no se cambia ni se duplica.</p>
        {!datos ? <Espera error={error} /> : <p>{datos.activa ? `Hay una llave activa, creada el ${hora(datos.activa)}.` : 'No hay ninguna llave activa.'}</p>}
        {datos?.activa && <label className="flex items-center gap-2"><input type="checkbox" checked={confirmo} onChange={(e) => setConfirmo(e.target.checked)} />Entiendo que la llave actual dejará de funcionar.</label>}
        <div className="flex gap-3">
          <button type="button" disabled={!datos || (!!datos.activa && !confirmo)} onClick={() => cambiar(false)} className={principal}>{datos?.activa ? 'Cambiar llave' : 'Crear llave'}</button>
          {datos?.activa && <button type="button" disabled={!confirmo} onClick={() => cambiar(true)} className={boton}>Revocar</button>}
        </div>
        {clave && (
          <label className="block rounded-lg bg-amber-100 p-3 text-amber-900">Cópiela ahora: no se vuelve a mostrar.
            <input readOnly value={clave} onFocus={(e) => e.target.select()} className={`${campo} font-mono`} />
          </label>
        )}
        <p role="status" className="font-medium">{mensaje}</p>
        <div>
          <p className="font-semibold">Cómo se envía</p>
          <pre className="mt-1 overflow-x-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100">{`curl -X POST ${direccion} \\
  -H "x-clave: SU_LLAVE" -H "content-type: application/json" \\
  -d '{"clientes":[{"nombre":"Cliente de ejemplo","sede":"Principal"}]}'`}</pre>
          <p className="mt-1 text-gray-600">Campos: {CAMPOS.map((c) => c[0]).join(', ')}. Máximo 500 por envío.</p>
        </div>
      </div>
    </Tarjeta>
  )
}

const FORMAS = [['manual', 'Registro manual'], ['archivo', 'CSV o Excel'], ['api', 'Conectar por API']]

export default function NuevoCliente() {
  const [forma, setForma] = useState('manual')
  return (
    <>
      <Migas ruta={[['Clientes', '/panel/clientes'], ['Nuevo cliente']]} />
      <h1 className="text-2xl font-bold">Nuevo cliente</h1>
      <div className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-xl bg-slate-200 p-1">
        {FORMAS.map(([clave, texto]) => (
          <button key={clave} type="button" aria-pressed={forma === clave} onClick={() => setForma(clave)}
            className={`whitespace-nowrap rounded-lg px-4 py-1.5 text-sm font-medium ${forma === clave ? 'bg-white shadow' : 'text-gray-700'}`}>{texto}</button>
        ))}
      </div>
      {forma === 'manual' ? <Manual /> : forma === 'archivo' ? <Archivo /> : <Conexion />}
    </>
  )
}
