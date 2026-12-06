import { useEffect, useRef, useState } from 'react'
import { leerNota, notaConMejora, notaVisible } from '../lib/cuaderno-insumos'

export function EditorMejora({ nombre, actividad, estudiante, base, anterior, tope, onAplicar, onCerrar }: {
  nombre: string; actividad: string; estudiante: string; base: number; anterior?: number; tope: number
  onAplicar: (valor: number | null) => void; onCerrar: () => void
}) {
  const [texto, setTexto] = useState(anterior === undefined ? '' : notaVisible(anterior))
  const dialogo = useRef<HTMLDialogElement>(null)
  const adicional = leerNota(texto)
  const valida = adicional != null
  const resultado = valida ? notaConMejora(base, adicional, tope) : undefined
  const etiqueta = nombre === 'Mejora directa' ? 'Nota de la mejora' : 'Nota del refuerzo'

  useEffect(() => { dialogo.current?.showModal() }, [])

  return <dialog ref={dialogo} className="cuaderno-mejora-dialogo" aria-labelledby="titulo-mejora" onClose={onCerrar}>
    <form onSubmit={e => {
      e.preventDefault()
      if (!valida) return
      onAplicar(adicional)
      dialogo.current?.close()
    }}>
      <h3 id="titulo-mejora">{nombre}</h3>
      <p>{estudiante} · {actividad}</p>
      <div className="cuaderno-mejora-campos">
        <p>Nota original <strong>{notaVisible(base)}</strong></p>
        <label>{etiqueta}
          <input autoFocus inputMode="decimal" value={texto} onChange={e => setTexto(e.target.value)}
            aria-invalid={adicional === undefined} maxLength={5} />
        </label>
        <p>Nota que se aplicará <strong aria-live="polite">{resultado === undefined ? '—' : notaVisible(resultado)}</strong></p>
      </div>
      {adicional === undefined && <p role="alert">Ingresa una nota de 1,00 a 10,00.</p>}
      {tope < 1000 && <p>Tope de la mejora: {notaVisible(tope)}.</p>}
      <p>Después de aplicar la mejora, pulsa Guardar borrador en el cuaderno.</p>
      <div className="cuaderno-acciones">
        <button type="submit" className="grades-secondary-button grades-save" disabled={!valida}>Aplicar al borrador</button>
        {anterior !== undefined && <button type="button" className="grades-secondary-button" onClick={() => {
          onAplicar(null)
          dialogo.current?.close()
        }}>Quitar mejora</button>}
        <button type="button" className="grades-secondary-button" onClick={() => dialogo.current?.close()}>Cancelar</button>
      </div>
    </form>
  </dialog>
}
