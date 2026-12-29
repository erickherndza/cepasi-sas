import { getApps, initializeApp } from 'firebase/app'
import { getAuth, signInWithCustomToken } from 'firebase/auth'

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
}

/** La API valida ficha y PIN y entrega el token con el que se abre la sesión. */
export function entrarConToken(token: string) {
  const app = getApps()[0] ?? initializeApp(config)
  return signInWithCustomToken(getAuth(app), token)
}
