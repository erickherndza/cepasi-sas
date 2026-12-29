import pg from 'pg'

const LOCALES = ['localhost', '127.0.0.1']

/** TLS verificado siempre que la base no esté en esta máquina. */
export function opcionesConexion(url, ca, sinTls = process.env.BD_SIN_TLS) {
  const u = new URL(url)
  // sinTls nombra el servicio de la base en docker compose; nunca se define en producción.
  if (LOCALES.includes(u.hostname) || u.hostname === sinTls) return { connectionString: url }
  if (!ca) throw new Error('Falta DATABASE_CA_CERT para conectar a una base remota')
  u.searchParams.delete('sslmode')
  return { connectionString: u.toString(), ssl: { ca, rejectUnauthorized: true } }
}

export function crearPool(url = process.env.DATABASE_URL, ca = process.env.DATABASE_CA_CERT) {
  const pool = new pg.Pool({
    ...opcionesConexion(url, ca),
    max: 10,
    connectionTimeoutMillis: 5_000,
    query_timeout: 25_000,
  })
  // Sin esto, una conexión inactiva que se corta tumba el proceso.
  pool.on('error', (e) => console.error('Error en conexión inactiva:', e.message))
  return pool
}

/** La API no arranca con un rol que se salte el aislamiento. */
export async function exigirRolSinPrivilegios(pool) {
  const { rows } = await pool.query(
    `SELECT rolsuper OR rolbypassrls OR EXISTS (
       SELECT 1 FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace
         AND c.relkind IN ('r','p') AND pg_has_role(current_user, c.relowner, 'USAGE')
     ) AS privilegiado
     FROM pg_roles WHERE rolname = current_user`)
  if (rows[0].privilegiado) {
    throw new Error('La API debe conectarse con cepasi_app, no con un rol privilegiado')
  }
}

/** Ejecuta fn dentro de una transacción con la organización fijada. */
export async function conOrganizacion(pool, organizacionId, fn) {
  const cliente = await pool.connect()
  let roto
  const alFallar = (e) => { roto = e }
  cliente.on('error', alFallar)
  try {
    await cliente.query('BEGIN')
    await cliente.query("SELECT set_config('cepasi.organizacion', $1, true)", [organizacionId])
    const resultado = await fn(cliente)
    await cliente.query('COMMIT')
    return resultado
  } catch (e) {
    await cliente.query('ROLLBACK').catch((r) => { roto = r })
    throw e
  } finally {
    cliente.off('error', alFallar)
    cliente.release(roto)
  }
}
