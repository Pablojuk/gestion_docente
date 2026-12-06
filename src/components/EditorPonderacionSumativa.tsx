import { useEffect, useRef, useState } from 'react'
import { pesoFormativa, pesoProyectoPredeterminado, pesoSumativa } from '../lib/cuaderno-insumos'
import { supabase } from '../lib/supabase'

export function EditorPonderacionSumativa({ idPeriodo, nombrePeriodo, actual, onGuardar, onCerrar, onRecargar }: {
  idPeriodo: string; nombrePeriodo: string; actual: number | null
  onGuardar: (valor: number) => void; onCerrar: () => void; onRecargar: () => void
}) {
  const dialogo = useRef<HTMLDialogElement>(null)
  const [proyecto, setProyecto] = useState(String(actual ?? pesoProyectoPredeterminado))
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<'guardado' | 'periodo' | null>(null)
  const valor = Number(proyecto)
  const valido = /^\d{1,2}$/.test(proyecto) && valor > 0 && valor < pesoSumativa

  useEffect(() => { dialogo.current?.showModal() }, [])

  async function guardar() {
    if (!supabase || !valido || guardando || valor === actual || error === 'periodo') return
    setGuardando(true)
    setError(null)
    try {
      const { data, error: fallo } = await supabase.rpc('guardar_ponderacion_sumativa', {
        p_periodo: idPeriodo, p_porcentaje_proyecto: valor, p_anterior: actual,
      })
      if (fallo || typeof data !== 'number') {
        setError(fallo?.code === '40001' ? 'periodo' : 'guardado')
        return
      }
      onGuardar(data)
      dialogo.current?.close()
    } catch {
      setError('guardado')
    } finally {
      setGuardando(false)
    }
  }

  return <dialog ref={dialogo} className="grades-ponderacion-dialogo" aria-labelledby="titulo-ponderacion"
    onCancel={event => { if (guardando) event.preventDefault() }} onClose={onCerrar}>
    <form onSubmit={event => { event.preventDefault(); void guardar() }}>
      <h3 id="titulo-ponderacion">Ponderación sumativa · {nombrePeriodo}</h3>
      <p>Aplica a las asignaturas cuantitativas de 5.º a 10.º de EGB y de 1.º a 3.º de BGU. La evaluación formativa vale {pesoFormativa} %.</p>
      {actual === null && <p>Actualmente se promedian todos los insumos sumativos. Al guardar, se aplicará un peso a cada componente.</p>}
      <div className="grades-ponderacion-campos">
        <label htmlFor="porcentaje-proyecto">Proyecto interdisciplinar (%)</label>
        <input id="porcentaje-proyecto" inputMode="numeric" autoFocus maxLength={2} value={proyecto}
          aria-invalid={!valido} aria-describedby="nota-ponderacion" disabled={guardando}
          onChange={event => setProyecto(event.target.value)} />
        <span>Evaluaciones sumativas</span>
        <strong aria-live="polite">{valido ? `${pesoSumativa - valor} %` : '—'}</strong>
      </div>
      <p id="nota-ponderacion">{valido ? 'Al guardar, se recalcularán los promedios de los tres trimestres de este período.'
        : 'Ingresa un porcentaje entero entre 1 y 29. Ambos componentes deben sumar 30 %.'}</p>
      {error && <p className="grades-feedback error" role="alert">{error === 'periodo'
        ? 'La configuración del período cambió. Recarga los períodos para ver el valor vigente.'
        : 'No se pudo guardar la ponderación. Intenta de nuevo.'}</p>}
      <div className="cuaderno-acciones">
        {error === 'periodo' ? <button type="button" className="grades-secondary-button grades-save"
          onClick={onRecargar}>Recargar períodos</button>
          : <button type="submit" className="grades-secondary-button grades-save" disabled={!valido || guardando || valor === actual}>
            {guardando ? 'Guardando…' : 'Guardar ponderación'}
          </button>}
        <button type="button" className="grades-secondary-button" disabled={guardando}
          onClick={() => dialogo.current?.close()}>Cancelar</button>
      </div>
    </form>
  </dialog>
}
