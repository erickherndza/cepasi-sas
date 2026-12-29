import type { Metadata } from 'next'

// Las fichas no deben aparecer en buscadores.
export const metadata: Metadata = { robots: { index: false, follow: false } }

export default function Capa({ children }: { children: React.ReactNode }) {
  return children
}
