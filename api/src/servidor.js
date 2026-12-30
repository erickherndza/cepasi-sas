import { sesionLocal } from './acceso.js'
import { crearApp } from './app.js'
import { crearPool, exigirRolSinPrivilegios } from './bd.js'

const pool = crearPool()
await exigirRolSinPrivilegios(pool)

const origenes = (process.env.ORIGENES_PERMITIDOS ?? '').split(',').filter(Boolean)
const app = await crearApp({ pool, origenes, sesion: sesionLocal(process.env), organizacionCampo: process.env.ORGANIZACION_CAMPO })
await app.listen({ port: Number(process.env.PORT ?? 8080), host: '0.0.0.0' })
console.log(`API escuchando en ${app.server.address().port}`)

// Cierre ordenado: termina las peticiones en curso antes de salir.
for (const senal of ['SIGTERM', 'SIGINT']) {
  process.once(senal, async () => {
    await app.close()
    await pool.end()
    process.exit(0)
  })
}
