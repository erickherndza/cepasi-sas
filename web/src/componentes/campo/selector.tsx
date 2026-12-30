export function SelectorSede({ sede, sedes, elegir }: { sede: string; sedes: string[]; elegir: (s: string) => void }) {
  return (
    <label className="flex flex-col gap-1.5 text-xs font-bold uppercase tracking-wider text-[#5E5463]">Sede que visitas
      <select value={sede} onChange={(e) => elegir(e.target.value)} className="h-14 rounded-[14px] border-[1.5px] border-[#CFC3D2] bg-white px-3 text-base font-semibold normal-case tracking-normal text-[#1D1420]">
        {sedes.map((s) => <option key={s}>{s}</option>)}
      </select>
    </label>
  )
}
