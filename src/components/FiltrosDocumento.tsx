type Option = { id: string; nombre: string }

export function SelectorDocumento({ etiqueta, opciones, valor, cambiar }: {
  etiqueta: string; opciones: Option[]; valor: string; cambiar: (id: string) => void
}) {
  return <label>
    <span>{etiqueta}</span>
    <select className="grades-filter" aria-label={etiqueta} value={valor} onChange={e => cambiar(e.target.value)} disabled={!opciones.length}>
      {!valor && <option value="">Selecciona {etiqueta.toLowerCase()}</option>}
      {opciones.map(o => <option key={o.id} value={o.id}>{o.nombre}</option>)}
    </select>
  </label>
}

export function ErrorDeCarga({ mensaje, reintentar }: { mensaje: string; reintentar: () => void }) {
  return <div className="grades-message boletines-error" role="alert">
    {mensaje} <button type="button" className="grades-secondary-button" onClick={reintentar}>Reintentar</button>
  </div>
}

