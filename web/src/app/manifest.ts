import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return { name: 'Cepasi Técnico', short_name: 'Cepasi', start_url: '/', display: 'standalone', lang: 'es-DO' }
}
