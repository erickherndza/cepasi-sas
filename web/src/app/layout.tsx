import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = { title: 'Cepasi', description: 'Control de extintores' }

export default function Raiz({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-DO">
      <body>{children}</body>
    </html>
  )
}
