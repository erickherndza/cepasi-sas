/** Envío por Resend. La llave vive solo en el servidor. */
export async function enviarCorreo({ para, asunto, texto }, buscar = fetch) {
  const { RESEND_API_KEY: llave, CORREO_REMITENTE: remitente } = process.env
  if (!llave || !remitente) throw new Error('Correo sin configurar')
  const respuesta = await buscar('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${llave}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: remitente, to: [para], subject: asunto, text: texto }),
    signal: AbortSignal.timeout(15_000),
  })
  if (!respuesta.ok) throw new Error(`Resend respondió ${respuesta.status}`)
  return respuesta.json()
}
