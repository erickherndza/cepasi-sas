import { createRemoteJWKSet, jwtVerify } from 'jose'

const LLAVES = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'

/** Verifica el ID token de Firebase. Devuelve sus datos o lanza un error. */
export function crearVerificador(proyecto, llaves = createRemoteJWKSet(new URL(LLAVES))) {
  if (!proyecto) throw new Error('Falta FIREBASE_PROJECT_ID')
  return async (token) => {
    const { payload } = await jwtVerify(token, llaves, {
      algorithms: ['RS256'],
      issuer: `https://securetoken.google.com/${proyecto}`,
      audience: proyecto,
    })
    if (!payload.sub) throw new Error('Token sin usuario')
    return payload
  }
}

/**
 * Sesión de prueba para ver el panel en local, mientras no exista el acceso real.
 * Se niega a arrancar en producción o contra una base que no sea la local.
 */
export function sesionLocal(env) {
  const organizacionId = env.SESION_LOCAL
  if (!organizacionId) return undefined
  const equipo = new URL(env.DATABASE_URL).hostname
  if (env.NODE_ENV === 'production' || !['localhost', '127.0.0.1', env.BD_SIN_TLS].includes(equipo)) {
    throw new Error('SESION_LOCAL solo se permite en desarrollo local')
  }
  // Exigir el nombre local evita que otra web llegue aquí apuntando su dominio a 127.0.0.1.
  return async (peticion) =>
    ['localhost', '127.0.0.1'].includes(peticion.hostname.split(':')[0]) ? { organizacionId } : null
}
