export type Contacto = {
  id: string; superior_id: string | null; nombre: string; cargo: string
  correo: string | null; telefono: string | null; enlace: boolean
}

export function Persona({ p }: { p: Contacto }) {
  return (
    <div className={`w-52 rounded-xl border bg-white p-3 text-left shadow-sm ${p.enlace ? 'border-b-4 border-orange-400 bg-orange-50' : 'border-gray-200'}`}>
      {p.enlace && <p className="mb-1 text-xs font-bold uppercase text-orange-700">Enlace con Cepasi</p>}
      <p className="text-xs font-medium text-gray-600">{p.cargo}</p>
      <p className="font-semibold">{p.nombre}</p>
      {p.telefono && <a href={`tel:${p.telefono}`} className="block text-sm underline">{p.telefono}</a>}
      {p.correo && <a href={`mailto:${p.correo}`} className="block truncate text-sm underline">{p.correo}</a>}
    </div>
  )
}

// En pantalla ancha baja de arriba hacia abajo; en el celular, como lista con sangría.
function Rama({ jefe, todos }: { jefe: Contacto; todos: Contacto[] }) {
  const equipo = todos.filter((p) => p.superior_id === jefe.id)
  return (
    <li className="flex flex-col items-start gap-3 lg:items-center">
      <Persona p={jefe} />
      {equipo.length > 0 && (
        <ul className="ml-4 space-y-3 border-l-2 border-gray-300 pl-4 lg:ml-0 lg:flex lg:items-start lg:gap-3 lg:space-y-0 lg:border-l-0 lg:border-t-2 lg:pl-0 lg:pt-3">
          {equipo.map((p) => <Rama key={p.id} jefe={p} todos={todos} />)}
        </ul>
      )}
    </li>
  )
}

export function Organigrama({ contactos }: { contactos: Contacto[] }) {
  if (!contactos.length) return <p className="text-gray-600">Sin contactos registrados.</p>
  return (
    <div className="overflow-x-auto pb-2">
      <ul className="mx-auto w-max space-y-3">
        {contactos.filter((p) => !p.superior_id).map((p) => <Rama key={p.id} jefe={p} todos={contactos} />)}
      </ul>
    </div>
  )
}
