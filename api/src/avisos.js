// Arma los correos que saldrían según las reglas y las alertas abiertas. No envía nada.

export const AVISABLES = ['uso', 'falla', 'por_vencer', 'vencido', 'inspeccion', 'reporte']
export const REGLAS_INICIALES = { eventos: ['uso', 'falla', 'por_vencer', 'vencido', 'reporte'], correos_cepasi: [], al_enlace: false }

// Uso, falla y reporte salen uno por uno; lo que va por fecha se junta por cliente.
const JUNTOS = {
  por_vencer: ['Mantenimiento próximo a vencer', 'Con el mantenimiento por vencer'],
  vencido: ['Mantenimiento vencido', 'Con el mantenimiento vencido'],
  inspeccion: ['Inspección mensual pendiente', 'Pendientes de la inspección del mes'],
}
const SUELTOS = {
  uso: ['Extintor utilizado', 'fue utilizado y necesita recarga'],
  falla: ['Falla en extintor', 'tiene una falla y necesita revisión'],
  reporte: ['Reporte por confirmar', 'tiene un reporte por confirmar'],
}

export function armarAvisos(alertas, reglas) {
  const grupos = new Map()
  for (const a of alertas) {
    if (!reglas.eventos.includes(a.tipo)) continue
    const llave = JUNTOS[a.tipo] ? `${a.tipo}-${a.empresa_id}` : a.id
    if (!grupos.has(llave)) grupos.set(llave, [])
    grupos.get(llave).push(a)
  }
  return [...grupos].map(([id, lista]) => {
    const [a] = lista
    const junto = JUNTOS[a.tipo]
    const [titulo, frase] = junto ?? SUELTOS[a.tipo]
    const numeros = lista.map((x) => x.numero).filter(Boolean).sort()
    const asunto = junto
      ? `${titulo}: ${lista.length} ${lista.length === 1 ? 'extintor' : 'extintores'}`
      : `${titulo}: ${a.numero ?? 'sin equipo identificado'}`
    const detalle = junto
      ? `${frase}: ${numeros.slice(0, 10).join(', ')}${numeros.length > 10 ? ` y ${numeros.length - 10} más` : ''}.`
      : `${a.numero ? `El extintor ${a.numero}` : 'Un equipo sin identificar'} ${frase}.${a.mensaje ? ` Mensaje: ${a.mensaje}` : ''}`
    // Un reporte sin confirmar se queda en Cepasi.
    const cliente = reglas.al_enlace && a.tipo !== 'reporte' && a.enlace_correo ? a.enlace_correo : null
    return {
      id, tipo: a.tipo, urgente: lista.some((x) => x.urgente), asunto, detalle,
      cliente: a.empresa ?? null, sedes: [...new Set(lista.map((x) => x.sede).filter(Boolean))],
      para_cepasi: reglas.correos_cepasi, para_cliente: cliente,
    }
  })
}
