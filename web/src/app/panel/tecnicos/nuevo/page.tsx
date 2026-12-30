'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Migas } from '../../../../componentes/migas'
import { useApi } from '../../../../componentes/panel'

const campo = 'mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-normal'
const etiqueta = 'block text-sm font-semibold'
const tarjeta = 'rounded-xl border border-gray-200 bg-white p-5 shadow-sm'
const principal = 'rounded-lg bg-[#6b2a70] px-4 py-2 text-sm font-semibold text-white hover:bg-[#54205a] disabled:opacity-60'
const secundario = 'rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-gray-100'

// La app del técnico hace siempre estas cosas: se muestran, pero no se pueden apagar.
const PERMISOS = ['Permitir descarga de viajes antes de salir (offline)', 'Permitir registro de eventos de uso y falla sin señal',
  'Forzar sincronización automática al recuperar señal', 'Acceso a historial de equipos y planos locales']

const pinAlAzar = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 10_000).padStart(4, '0')

/** Recorta al centro en cuadrado y reduce a 400 px, para que pese unas decenas de KB. */
async function reducir(archivo: File) {
  const imagen = await createImageBitmap(archivo)
  const lado = Math.min(imagen.width, imagen.height)
  const lienzo = document.createElement('canvas')
  lienzo.width = lienzo.height = 400
  const c = lienzo.getContext('2d')!
  c.fillStyle = '#fff'
  c.fillRect(0, 0, 400, 400)
  c.drawImage(imagen, (imagen.width - lado) / 2, (imagen.height - lado) / 2, lado, lado, 0, 0, 400, 400)
  return lienzo.toDataURL('image/jpeg', 0.8)
}

export default function NuevoTecnico() {
  const router = useRouter()
  const { datos } = useApi<{ ficha: string }[]>('/panel/tecnicos')
  const [ficha, setFicha] = useState<string>()
  const [pin, setPin] = useState('')
  const [ver, setVer] = useState(false)
  const [foto, setFoto] = useState('')
  const elegirFoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0]
    e.target.value = ''
    if (!archivo) return
    setError('')
    try { setFoto(await reducir(archivo)) } catch { setError('No se pudo leer la foto. Usa un archivo .jpg o .png.') }
  }
  const [activo, setActivo] = useState(true)
  const [zonas, setZonas] = useState<string[]>([])
  const [zona, setZona] = useState('')
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  // La siguiente a la más alta con la forma T-000.
  const siguiente = datos ? `T-${String(Math.max(0, ...datos.map((t) => Number(/^T-(\d+)$/.exec(t.ficha)?.[1] ?? 0))) + 1).padStart(3, '0')}` : ''

  const agregarZona = () => {
    const z = zona.trim()
    if (z && !zonas.includes(z) && zonas.length < 10) setZonas([...zonas, z])
    setZona('')
  }

  async function guardar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    setOcupado(true)
    setError('')
    const r = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/panel/tecnicos`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({ ...f, ficha: ficha ?? siguiente, pin, activo, foto: foto || undefined, zonas: zona.trim() ? [...zonas, zona.trim()] : zonas, celular: f.celular || undefined }),
    }).catch(() => null)
    if (r?.ok) return router.push('/panel/tecnicos')
    setOcupado(false)
    setError(r?.status === 409 ? 'Ya hay un técnico con esa ficha.' : r?.status === 400 ? 'Revisa la ficha (letras, números y guion) y el PIN de 4 cifras.' : 'No se pudo guardar. Intenta de nuevo.')
  }

  const texto = (name: string, titulo: string, placeholder = '', tipo = 'text', maxLength = 100) => (
    <label className={etiqueta}>{titulo}<input name={name} type={tipo} maxLength={maxLength} placeholder={placeholder} autoComplete="off" className={campo} /></label>
  )

  return (
    <>
      <Migas ruta={[['Técnicos y PIN', '/panel/tecnicos'], ['Nuevo Técnico']]} />
      <form onSubmit={guardar} className="space-y-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold"># estado-técnicos-campo / Agregar Nuevo Técnico
              <span className="rounded-full bg-green-100 px-3 py-0.5 text-xs font-semibold text-green-800">PWA Habilitada</span></h1>
            <p className="text-gray-600">Registra un nuevo técnico de terreno, configura su ficha de acceso y habilita su perfil para la PWA de inspección de extintores.</p>
          </div>
          <div className="flex shrink-0 gap-2">
            <Link href="/panel/tecnicos" className={secundario}>← Volver a la lista</Link>
            <button disabled={ocupado} className={principal}>Guardar Técnico</button>
          </div>
        </div>
        {error && <p role="alert" className="font-semibold text-red-700">{error}</p>}

        <div className="grid items-start gap-5 xl:grid-cols-2">
          <section className={tarjeta}>
            <h2 className="mb-4 text-lg font-semibold">Foto y Datos Personales</h2>
            <div className="flex flex-col gap-5 sm:flex-row">
              <div className="flex flex-col items-center gap-2 text-center">
                <label htmlFor="foto" className="grid size-28 cursor-pointer place-items-center overflow-hidden rounded-full bg-gray-200 text-3xl hover:ring-2 hover:ring-[#6b2a70]">
                  {foto ? <img src={foto} alt="Foto elegida" className="size-full object-cover" /> : <span aria-hidden>📷</span>}
                  <span className="sr-only">Cargar foto</span>
                </label>
                <span className="text-xs text-gray-500">Subir foto (.jpg, .png)</span>
                <label htmlFor="foto" className={`${secundario} cursor-pointer`}>⤒ {foto ? 'Cambiar Imagen' : 'Cargar Imagen'}</label>
                <input id="foto" type="file" accept="image/jpeg,image/png" onChange={elegirFoto} className="sr-only" />
                {foto && <button type="button" onClick={() => setFoto('')} className="text-xs font-semibold text-blue-700 underline">Quitar foto</button>}
              </div>
              <div className="grid flex-1 gap-4 sm:grid-cols-2">
                <label className={etiqueta}>Nombre Completo<input name="nombre" required maxLength={200} placeholder="Ej: Roberto Carlos Valenzuela" autoComplete="off" className={campo} /></label>
                {texto('cedula', 'Cédula / Identificación', '000-0000000-0', 'text', 30)}
                {texto('correo', 'Correo Electrónico', 'tecnico@ejemplo.com', 'email', 254)}
                {texto('telefono', 'Teléfono / Móvil', '809-555-0100', 'tel', 40)}
              </div>
            </div>
          </section>

          <section className={tarjeta}>
            <h2 className="mb-4 text-lg font-semibold">Acceso a la PWA (Ficha y PIN)</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={etiqueta}>Ficha del Técnico (ID)
                <input value={ficha ?? siguiente} onChange={(e) => setFicha(e.target.value.toUpperCase())} required pattern="[A-Za-z0-9\-]{1,20}" autoComplete="off" className={`${campo} bg-gray-50`} />
                <span className="mt-1 block text-xs font-normal text-gray-500">Autogenerado / editable</span></label>
              <div>
                <label htmlFor="pin" className={etiqueta}>PIN de Acceso (4 dígitos)</label>
                <div className="flex items-center gap-2">
                  <input id="pin" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} required inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="off"
                    className={`${campo} ${ver ? '' : '[-webkit-text-security:disc]'}`} />
                  <button type="button" onClick={() => setVer(!ver)} className={`${secundario} mt-1.5 whitespace-nowrap`}>👁 {ver ? 'Ocultar' : 'Ver PIN'}</button>
                </div>
                <p className="mt-1 text-xs text-gray-500">Entra con señal la primera vez; después la app funciona sin señal. <button type="button" onClick={() => { setPin(pinAlAzar()); setVer(true) }} className="font-semibold text-blue-700 underline">Generar uno al azar</button></p>
              </div>
              <label className={etiqueta}>Celular asignado
                <select name="celular" defaultValue="cepasi" className={campo}><option value="cepasi">Celular Cepasi (Corporativo)</option><option value="propio">Celular Propio del Técnico</option></select></label>
              {texto('imei', 'Número de serie / IMEI', 'IMEI: 3582910...', 'text', 40)}
            </div>
          </section>
        </div>

        <section className={tarjeta}>
          <h2 className="mb-4 text-lg font-semibold">Operación y Asignación de Terreno</h2>
          <div className="grid gap-4 lg:grid-cols-3">
            {texto('base', 'Sede / Base', 'Planta Central · Santo Domingo')}
            {texto('licencia', 'Licencia de conducir', 'Categoría 2 · vence 12/08/2028')}
            {texto('vehiculo', 'Vehículo / Placa asignada', 'Móvil 04 · L000000')}
            <div>
              <label htmlFor="zona" className={etiqueta}>Rutas / Zonas principales</label>
              <div className={`${campo} flex flex-wrap items-center gap-2`}>
                {zonas.map((z) => (
                  <span key={z} className="flex items-center gap-1 rounded-md bg-gray-100 px-2 py-0.5">{z}
                    <button type="button" aria-label={`Quitar ${z}`} onClick={() => setZonas(zonas.filter((x) => x !== z))}>×</button></span>
                ))}
                <input id="zona" value={zona} onChange={(e) => setZona(e.target.value)} onBlur={agregarZona} maxLength={60} placeholder="Escribe y pulsa Enter"
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); agregarZona() } }} className="min-w-32 flex-1 outline-none" />
              </div>
            </div>
            <div>
              <p className={etiqueta}>Estado Inicial</p>
              <button type="button" role="switch" aria-checked={activo} onClick={() => setActivo(!activo)} className="mt-3 flex items-center gap-3 text-sm">
                <span aria-hidden className={`flex h-7 w-12 rounded-full p-1 ${activo ? 'justify-end bg-[#6b2a70]' : 'justify-start bg-gray-300'}`}><span className="size-5 rounded-full bg-white" /></span>
                {activo ? 'Activo (Habilitado para PWA)' : 'Inactivo (no puede entrar)'}
              </button>
            </div>
          </div>
        </section>

        <section className={`${tarjeta} xl:w-1/2`}>
          <h2 className="mb-4 text-lg font-semibold">Permisos y Sincronización de Datos</h2>
          <ul className="space-y-2 text-sm">
            {PERMISOS.map((p) => <li key={p}><label className="flex items-center gap-3"><input type="checkbox" checked disabled className="size-4 accent-[#6b2a70]" />{p}</label></li>)}
          </ul>
          <p className="mt-3 text-xs text-gray-500">Están siempre activos para todos los técnicos.</p>
        </section>

        <div className="sticky bottom-0 -mx-4 flex flex-wrap justify-end gap-2 border-t border-gray-200 bg-white px-4 py-3 md:-mx-6 md:px-6">
          <Link href="/panel/tecnicos" className={secundario}>Cancelar</Link>
          <button disabled={ocupado} className={principal}>Guardar y Crear Técnico (Generar Ficha)</button>
        </div>
      </form>
    </>
  )
}
