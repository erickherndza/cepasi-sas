// Símbolos de clase de fuego (NFPA 10): la forma y el color identifican la clase.
export const CLASES: Record<string, { color: string; forma: string; material: string }> = {
  A: { color: 'bg-green-700 text-white', forma: 'polygon(50% 0, 100% 100%, 0 100%)', material: 'sólidos combustibles' },
  B: { color: 'bg-red-600 text-white', forma: 'none', material: 'líquidos y gases inflamables' },
  C: { color: 'bg-blue-600 text-white', forma: 'circle(50%)', material: 'equipos eléctricos energizados' },
  D: { color: 'bg-yellow-400 text-black', forma: 'polygon(50% 0,63% 33%,100% 36%,71% 60%,81% 100%,50% 77%,19% 100%,29% 60%,0 36%,37% 33%)', material: 'metales combustibles' },
  K: { color: 'bg-black text-white', forma: 'polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%)', material: 'aceites y grasas de cocina' },
}

export function Clases({ clases = [] }: { clases?: string[] }) {
  return (
    <span className="inline-flex gap-1">
      {clases.filter((c) => CLASES[c]).map((c) => (
        <span key={c} role="img" aria-label={`Clase ${c}: ${CLASES[c].material}`} title={`Clase ${c}: ${CLASES[c].material}`}
          style={{ clipPath: CLASES[c].forma }}
          className={`grid size-6 place-items-center text-xs font-bold ${c === 'A' ? 'items-end' : ''} ${CLASES[c].color}`}>{c}</span>
      ))}
    </span>
  )
}
