'use client'
import Link from 'next/link'
import { Espera, hora, Tarjeta, useApi } from '../../../componentes/panel'
import { Migas } from '../../../componentes/migas'

type Reporte = { id: string; origen: string; mensaje: string; estado: string; creado_en: string; equipo_id: string | null; numero: string | null }
const ESTADO: Record<string, string> = { por_confirmar: 'Por confirmar', confirmado: 'Confirmado', descartado: 'Descartado' }

export default function Reportes() {
  const { datos, error } = useApi<Reporte[]>('/panel/reportes')
  return (
    <>
      <Migas ruta={[['Reportes por confirmar']]} />
      <h1 className="text-2xl font-bold">Reportes por confirmar</h1>
      <Tarjeta>
        {!datos ? <Espera error={error} /> : !datos.length ? <p className="text-gray-600">No hay reportes.</p> : (
          <ul className="divide-y divide-gray-100">
            {datos.map((r) => (
              <li key={r.id} className="py-3">
                <p className="font-medium">{r.mensaje}</p>
                <p className="text-sm text-gray-600">
                  {r.equipo_id ? <Link href={`/panel/equipos/${r.equipo_id}`} className="underline">{r.numero}</Link> : 'Sin equipo identificado'}
                  {' • '}{r.origen === 'qr' ? 'Por QR' : 'Por correo'} • {hora(r.creado_en)} • {ESTADO[r.estado]}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>
    </>
  )
}
