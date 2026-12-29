'use client'
import { type Alerta, Espera, ListaAlertas, Tarjeta, useApi } from '../../../componentes/panel'

export default function Alertas() {
  const { datos, error } = useApi<{ alertas_abiertas: Alerta[] }>('/panel/resumen')
  return (
    <>
      <h1 className="text-2xl font-bold">Alertas y vencidos</h1>
      <Tarjeta>{datos ? <ListaAlertas alertas={datos.alertas_abiertas} /> : <Espera error={error} />}</Tarjeta>
    </>
  )
}
