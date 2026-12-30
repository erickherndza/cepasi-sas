// Datos ficticios de la demostración de la app del técnico. Nada de esto sale de la base ni se envía.
export type Estado = 'revisado' | 'alerta' | 'pendiente'

export type Equipo = {
  codigo: string; tipo: string; corto: string; marca: string; cliente: string; sede: string
  lugar: string; donde: string; estado: Estado; x: number; y: number
}

const base = { marca: 'Kidde · Lote L-2025-0871', cliente: 'Plásticos del Caribe', sede: 'Nave 2' }

// x, y: punto sobre el plano de 358 × 300.
export const EQUIPOS: Equipo[] = [
  { ...base, codigo: 'EXT-014', tipo: 'PQS ABC · 10 lb', corto: 'PQS 10 lb', lugar: 'Columna C-4, junto a la salida de emergencia', donde: 'Producción · columna C-4 · revisado 11:05 AM', estado: 'revisado', x: 322, y: 120 },
  { ...base, codigo: 'EXT-013', tipo: 'PQS ABC · 10 lb', corto: 'PQS 10 lb', lugar: 'Producción, máquina 2', donde: 'Producción · máquina 2 · revisado 8:52 AM', estado: 'revisado', x: 300, y: 40 },
  { ...base, codigo: 'EXT-042', tipo: 'PQS ABC · 20 lb', corto: 'PQS 20 lb', lugar: 'Área de producción', donde: 'Producción · manómetro fuera de rango', estado: 'alerta', x: 252, y: 170 },
  { ...base, codigo: 'EXT-021', tipo: 'CO₂ · 15 lb', corto: 'CO₂ 15 lb', lugar: 'Recepción, junto a la puerta', donde: 'Recepción · junto a la puerta', estado: 'pendiente', x: 104, y: 56 },
  { ...base, codigo: 'EXT-025', tipo: 'PQS ABC · 10 lb', corto: 'PQS 10 lb', lugar: 'Pasillo de oficinas', donde: 'Oficinas · pasillo', estado: 'pendiente', x: 104, y: 150 },
  { ...base, codigo: 'EXT-030', tipo: 'PQS ABC · 10 lb', corto: 'PQS 10 lb', lugar: 'Almacén de materia prima', donde: 'Almacén de materia prima', estado: 'pendiente', x: 318, y: 252 },
  { ...base, codigo: 'EXT-027', tipo: 'Clase K', corto: 'Clase K', lugar: 'Cocina del comedor', donde: 'Comedor · cocina', estado: 'pendiente', x: 40, y: 252 },
]

export const buscar = (codigo: string) => EQUIPOS.find((e) => e.codigo === codigo)

export const PUNTOS = [
  'Manómetro en la zona verde', 'Precinto y pasador en su lugar', 'Manguera y boquilla sin daños',
  'Cilindro sin golpes ni óxido', 'Señal visible y acceso libre', 'Etiqueta de servicio vigente',
]

export const FALLAS = ['Manómetro dañado', 'Precinto roto', 'Fuga', 'Fue usado o descargado', 'Golpe u óxido', 'Otro']
