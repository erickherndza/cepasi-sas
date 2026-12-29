'use client'
import { useSearchParams } from 'next/navigation'
import QRCode from 'qrcode'
import { Suspense, useEffect, useState } from 'react'
import { Migas } from '../../../componentes/migas'

type Etiqueta = { codigo: string; numero: string; imagen: string }

function Hoja() {
  const pedido = useSearchParams().get('e') ?? ''
  const [lista, setLista] = useState<Etiqueta[]>([])
  const [local, setLocal] = useState(false)

  useEffect(() => {
    setLocal(/^(localhost|127\.0\.0\.1)$|\.trycloudflare\.com$/.test(window.location.hostname))
    const validas = pedido.split(',').map((p) => p.split(':')).filter(([c, n]) => /^[A-Z0-9]{8,16}$/.test(c) && n)
    // El QR contiene solo el enlace con el código.
    Promise.all(validas.map(async ([codigo, numero]) => ({ codigo, numero,
      imagen: await QRCode.toDataURL(`${window.location.origin}/e/${codigo}`, { margin: 1, width: 300 }) })))
      .then(setLista)
  }, [pedido])

  return (
    <>
      <Migas ruta={[['Inventario', '/panel/equipos'], ['Etiquetas QR']]} />
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <h1 className="text-2xl font-bold">Etiquetas QR ({lista.length})</h1>
        <button type="button" onClick={() => window.print()} className="rounded-lg bg-indigo-700 px-3 py-1.5 text-sm font-medium text-white">Imprimir</button>
      </div>
      {local && <p className="rounded-lg bg-orange-100 p-3 text-sm text-orange-900 print:hidden">
        Solo de prueba: estos QR apuntan a una dirección temporal. No imprima tarjetas definitivas hasta tener el dominio.
      </p>}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5 print:grid-cols-3">
        {lista.map((e) => (
          <li key={e.codigo} className="break-inside-avoid rounded-lg border border-gray-300 bg-white p-3 text-center">
            <p className="text-sm font-bold">Cepasi 🧯</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={e.imagen} alt={`QR de ${e.numero}`} className="mx-auto w-full max-w-40" />
            <p className="font-bold">{e.numero}</p>
            <p className="text-xs text-gray-600">{e.codigo}</p>
          </li>
        ))}
      </ul>
    </>
  )
}

export default function Etiquetas() {
  return <Suspense fallback={<p>Preparando…</p>}><Hoja /></Suspense>
}
