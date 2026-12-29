import { readSheet } from 'read-excel-file/browser'
import { leerCsv } from './csv'

/** Filas de un .xlsx o .csv como texto. Lanza un Error con el mensaje para mostrar. */
export async function leerArchivo(archivo: File, maximo = 500): Promise<string[][]> {
  let filas: string[][]
  if (/\.xlsx$/i.test(archivo.name)) {
    // Las celdas de fecha llegan como fecha y se pasan a AAAA-MM-DD.
    filas = (await readSheet(archivo).catch(() => { throw new Error('No se pudo leer el archivo.') }))
      .map((f) => f.map((v) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v ?? ''))))
  } else if (/\.(csv|txt)$/i.test(archivo.name)) {
    const bytes = await archivo.arrayBuffer()
    let texto: string
    // Excel en Windows suele guardar el CSV sin UTF-8.
    try { texto = new TextDecoder('utf-8', { fatal: true }).decode(bytes) } catch { texto = new TextDecoder('windows-1252').decode(bytes) }
    filas = leerCsv(texto)
  } else throw new Error('Use un archivo .xlsx o .csv. Si es .xls, ábralo en Excel y guárdelo como .xlsx.')
  if (filas.length < 2) throw new Error('El archivo no tiene filas debajo de los títulos.')
  if (filas.length > maximo + 1) throw new Error(`Máximo ${maximo} filas por archivo.`)
  return filas
}

const simple = (t: string) => t.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '')

/** Empareja cada campo con la columna cuyo título se le parece; -1 si ninguna. */
export function adivinarColumnas(titulos: string[], campos: [string, string, string[]][]) {
  const usadas = new Set<number>()
  return Object.fromEntries(campos.map(([clave, , alias]) => {
    const i = titulos.findIndex((t, n) => !usadas.has(n) && alias.includes(simple(t)))
    if (i >= 0) usadas.add(i)
    return [clave, i]
  }))
}

export function descargarCsv(nombre: string, filas: string[][]) {
  const texto = '\ufeff' + filas.map((f) => f.map((v) => `"${v.replaceAll('"', '""')}"`).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob([texto], { type: 'text/csv;charset=utf-8' }))
  Object.assign(document.createElement('a'), { href: url, download: nombre }).click()
  URL.revokeObjectURL(url)
}
