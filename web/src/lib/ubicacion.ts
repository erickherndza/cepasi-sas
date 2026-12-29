/** Saca las coordenadas de "18.47, -69.93" o de un enlace largo de Google Maps. */
export function leerUbicacion(texto: string): { latitud: number; longitud: number } | null {
  const n = String.raw`(-?\d{1,3}(?:\.\d+)?)`
  // El marcador (!3d!4d) es más exacto que el centro de la vista (@).
  const formas = [`!3d${n}!4d${n}`, String.raw`[?&](?:q|query|destination|ll)=${n}(?:,|%2C)\s*${n}`, `@${n},${n}`, String.raw`^\s*${n}\s*[,;]\s*${n}\s*$`]
  for (const forma of formas) {
    const m = texto.match(new RegExp(forma))
    if (!m) continue
    const latitud = Number(m[1]), longitud = Number(m[2])
    if (Math.abs(latitud) <= 90 && Math.abs(longitud) <= 180) return { latitud, longitud }
  }
  return null
}
