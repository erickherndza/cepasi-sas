import type { MetadataRoute } from 'next'

// La app instalable es la del técnico.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Cepasi Campo', short_name: 'Cepasi', start_url: '/tecnico', display: 'standalone', lang: 'es-DO',
    background_color: '#F6F3F7', theme_color: '#3B0F3F',
    shortcuts: [{ name: 'Escanear', url: '/tecnico/escanear', icons: [{ src: '/icono-192.png', sizes: '192x192', type: 'image/png' }] }],
    icons: [
      { src: '/icono-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icono-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: '/icono-512.png', sizes: '512x512', type: 'image/png' },
    ],
  }
}
