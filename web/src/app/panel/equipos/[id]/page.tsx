'use client'
import { useParams } from 'next/navigation'
import { type Equipo, type Evento, Boton, Espera, ESTADOS, EVENTOS, fecha, hora, Tarjeta, useApi } from '../../../../componentes/panel'

export default function FichaEquipo() {
  const { id } = useParams<{ id: string }>()
  const { datos: e, error } = useApi<Equipo & { historial: Evento[] }>(`/panel/equipos/${encodeURIComponent(id)}`)
  if (!e) return <Espera error={error} />
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{e.numero}</h1>
          <p className="text-gray-600">{[e.articulo, e.empresa, e.planta].filter(Boolean).join(' • ')}</p>
        </div>
        {e.codigo && <Boton href={`/e/${e.codigo}`}>Ver ficha pública</Boton>}
      </div>
      <Tarjeta>
        <p><b>{ESTADOS[e.estado ?? ''] ?? 'Sin despachar'}</b> · Próximo mantenimiento: {fecha(e.proximo)}{e.vencido && ' (vencido)'}</p>
      </Tarjeta>
      <Tarjeta titulo="Historial">
        <ol className="divide-y divide-gray-100">
          {e.historial.map((v) => (
            <li key={v.id} className={`py-2 ${v.anulado ? 'text-gray-500 line-through' : ''}`}>
              <p className="font-medium">{EVENTOS[v.tipo]}{v.nota && `: ${v.nota}`}</p>
              <p className="text-sm text-gray-600">{[hora(v.ocurrido_en), v.tecnico, v.planta].filter(Boolean).join(' • ')}</p>
            </li>
          ))}
        </ol>
      </Tarjeta>
    </>
  )
}
