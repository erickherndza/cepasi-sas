import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import { Sincronizar } from '@/componentes/campo/sincronizar'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Cepasi Campo', robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: 'Cepasi Campo', statusBarStyle: 'black-translucent' },
  icons: { apple: '/icono-192.png' },
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#3B0F3F' }

export default function Capa({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${inter.className} fixed inset-0 bg-[#3B0F3F] text-[#1D1420]`}>
      <div className="mx-auto flex h-full max-w-[430px] flex-col bg-[#F6F3F7]">
        <p className="flex-none bg-[#FFF7E6] px-3 py-1 text-center text-[11px] font-semibold text-[#4A2E00]">Versión de prueba · datos ficticios · todavía sin PIN</p>
        <Sincronizar />
        {children}
      </div>
    </div>
  )
}
