// Sin señal: guarda las páginas de la app del técnico y sus archivos. Los datos no pasan por aquí (van a IndexedDB).
const CACHE = 'cepasi-campo-v1'
const PAGINAS = ['', '/inicio', '/escanear', '/equipo', '/inspeccion', '/falla', '/plano', '/alertas', '/envios'].map((p) => `/tecnico${p}`)

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const cache = await caches.open(CACHE)
  const archivos = new Set(['/manifest.webmanifest', '/icono-192.png'])
  for (const pagina of PAGINAS) {
    const r = await fetch(pagina)
    if (!r.ok) throw new Error(`No se pudo guardar ${pagina}`)
    const html = await r.clone().text()
    for (const [a] of html.matchAll(/\/_next\/static\/[\w\-./~%]+/g)) archivos.add(a)
    await cache.put(pagina, r)
  }
  await Promise.all([...archivos].map((a) => cache.add(a).catch(() => {})))
  await self.skipWaiting()
})()))

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const nombre of await caches.keys()) if (nombre !== CACHE) await caches.delete(nombre)
  await self.clients.claim()
})()))

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return
  const pagina = e.request.mode === 'navigate'
  const archivo = /^\/(_next\/static|demo)\/|^\/(manifest\.webmanifest|icono-)/.test(url.pathname)
  if (!pagina && !archivo) return
  // La red manda; la copia guardada solo responde cuando no hay señal.
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok && !r.redirected) { const copia = r.clone(); caches.open(CACHE).then((c) => c.put(pagina ? url.pathname : e.request, copia)) }
    return r
  }).catch(async () => (await caches.match(pagina ? url.pathname : e.request)) ?? Response.error()))
})
