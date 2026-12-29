import type { Metadata } from 'next'
import { MarcoPanel } from '../../componentes/marco'

export const metadata: Metadata = { title: 'Panel de Cepasi', robots: { index: false, follow: false } }

export default function Capa({ children }: { children: React.ReactNode }) {
  return <MarcoPanel>{children}</MarcoPanel>
}
