/** Lee un CSV con comillas, separado por coma, punto y coma o tabulador. */
export function leerCsv(texto: string): string[][] {
  const limpio = texto.replace(/^\ufeff/, '')
  const primera = limpio.split('\n', 1)[0]
  const sep = [';', '\t', ','].sort((a, b) => primera.split(b).length - primera.split(a).length)[0]
  const filas: string[][] = []
  let fila: string[] = [], celda = '', comillas = false
  for (let i = 0; i < limpio.length; i++) {
    const c = limpio[i]
    if (comillas) {
      if (c !== '"') celda += c
      else if (limpio[i + 1] === '"') { celda += '"'; i++ } else comillas = false
    } else if (c === '"' && !celda) comillas = true
    else if (c === sep) { fila.push(celda); celda = '' }
    else if (c === '\n') { fila.push(celda.replace(/\r$/, '')); filas.push(fila); fila = []; celda = '' }
    else celda += c
  }
  if (celda || fila.length) filas.push([...fila, celda])
  return filas.filter((f) => f.some((v) => v.trim()))
}
