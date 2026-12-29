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
