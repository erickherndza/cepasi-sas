'use client'
import Link from 'next/link'
import { Espera, hora, Tarjeta, useApi } from '../../../componentes/panel'
import { Migas } from '../../../componentes/migas'

type Reporte = { id: string; origen: string; mensaje: string; estado: string; creado_en: string; equipo_id: string | null; numero: string | null; contacto: string | null; ocurrido_en: string | null }
const ESTADO: Record<string, string> = { por_confirmar: 'Por confirmar', confirmado: 'Confirmado', descartado: 'Descartado' }

export default function Reportes() {
  const { datos, error, recargar } = useApi<Reporte[]>('/panel/reportes')
  async function resolver(id: string, estado: 'confirmado' | 'descartado') {
    await fetch(`${process.env.NEXT_PUBLIC_API_URL}/panel/reportes/${id}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ estado }), signal: AbortSignal.timeout(15_000),
    }).catch(() => null)
    recargar()
    window.dispatchEvent(new Event('cepasi:cambio'))
  }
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
                  {r.contacto && ` • ${r.contacto}`}{' • '}{r.origen === 'qr' ? 'Por QR' : 'Por correo'} • {r.ocurrido_en && `Pasó: ${hora(r.ocurrido_en)} • `}Reportado: {hora(r.creado_en)} • {ESTADO[r.estado]}
                </p>
                {r.estado === 'por_confirmar' && (
                  <div className="mt-2 flex gap-2">
                    <button type="button" onClick={() => resolver(r.id, 'confirmado')} className="rounded-lg bg-[#6b2a70] px-3 py-1 text-sm font-medium text-white">Confirmar</button>
                    <button type="button" onClick={() => resolver(r.id, 'descartado')} className="rounded-lg border border-gray-300 px-3 py-1 text-sm font-medium hover:bg-gray-100">Descartar</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>
    </>
  )
}
