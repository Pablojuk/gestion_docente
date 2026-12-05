import { useEffect, useRef, useState, type FormEvent } from 'react'
import { AlertTriangle, Trash2, X } from 'lucide-react'
import { supabase } from '../lib/supabase'

type ListReview = {
  matriculas: number
  fichas_eliminables: number
  fichas_conservadas: number
  protegidas: number
  version: string
  eliminada: boolean
}

const confirmationWord = 'ELIMINAR'

export default function StudentListDeleteDialog({
  periodId, periodLabel, onClose, onDeleted,
}: { periodId: string; periodLabel: string; onClose: () => void; onDeleted: (message: string) => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [review, setReview] = useState<ListReview | null>(null)
  const [loading, setLoading] = useState(true)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => { if (element?.open) element.close() }
  }, [])

  useEffect(() => {
    const client = supabase
    if (!client) {
      setError('La conexión con Supabase no está configurada.')
      setLoading(false)
      return
    }
    let current = true
    setLoading(true)
    setError('')
    setReview(null)
    setConfirmation('')
    void client.rpc('eliminar_lista_estudiantes', { p_periodo: periodId })
      .then(({ data, error: requestError }) => {
        if (!current) return
        if (requestError || !data) {
          setError(requestError?.code === 'P0001' ? requestError.message : 'No se pudo consultar la lista del período.')
        } else {
          setReview(data as ListReview)
        }
        setLoading(false)
      }, () => {
        if (!current) return
        setError('No se pudo consultar la lista del período.')
        setLoading(false)
      })
    return () => { current = false }
  }, [periodId, refresh])

  const removable = Boolean(review && review.matriculas > 0 && review.protegidas === 0)

  async function deleteList(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || !review || !removable || confirmation !== confirmationWord || deleting) return
    setDeleting(true)
    setError('')
    try {
      const { data, error: requestError } = await supabase.rpc('eliminar_lista_estudiantes', {
        p_periodo: periodId, p_version: review.version, p_confirmacion: confirmation,
      })
      if (requestError || !data?.eliminada) {
        setError(requestError?.code === 'P0001' ? requestError.message : 'No se pudo confirmar el resultado. Consulta nuevamente la lista.')
        setReview(null)
        return
      }
      const removed = data as ListReview
      onDeleted('Período ' + periodLabel + ' · Matrículas eliminadas: ' + removed.matriculas
        + ' · Fichas eliminadas: ' + removed.fichas_eliminables + ' · Fichas conservadas: ' + removed.fichas_conservadas + '.')
    } catch {
      setError('No se pudo confirmar el resultado. Consulta nuevamente la lista.')
      setReview(null)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <dialog ref={dialog} className="students-confirm-modal students-delete-modal" aria-labelledby="student-list-delete-title"
      onCancel={event => { event.preventDefault(); if (!deleting) onClose() }}>
      <form onSubmit={deleteList}>
        <header className="students-modal-heading">
          <div>
            <h2 id="student-list-delete-title">Eliminar lista de {periodLabel}</h2>
            <p>La operación abarca todos los cursos del período seleccionado.</p>
          </div>
          <button type="button" onClick={onClose} disabled={deleting} aria-label="Cerrar eliminación"><X size={19} /></button>
        </header>
        {loading && <p role="status">Revisando el período…</p>}
        {error && <div role="alert" className="students-feedback error">
          <span>{error}</span>
          <button type="button" className="students-secondary-button" onClick={() => setRefresh(value => value + 1)}>Revisar lista</button>
        </div>}
        {review && (
          <>
            {review.matriculas === 0 ? <p>El período está vacío.</p> : (
              <div className="students-confirm-note" role={review.protegidas ? 'alert' : undefined}>
                <AlertTriangle size={18} />
                <p>{review.protegidas > 0
                  ? 'El período tiene ' + review.protegidas + ' matrículas con registros académicos. La lista está protegida.'
                  : 'Se eliminarán permanentemente ' + review.matriculas + ' matrículas y '
                    + review.fichas_eliminables + ' fichas sin historial. Se conservarán '
                    + review.fichas_conservadas + ' fichas con historial u otras matrículas.'}</p>
              </div>
            )}
            {removable && <div className="students-form-grid students-delete-confirmation">
              <label>
                <span>Escribe ELIMINAR para confirmar</span>
                <input value={confirmation} onChange={event => setConfirmation(event.target.value)}
                  autoComplete="off" spellCheck={false} disabled={deleting} />
              </label>
            </div>}
          </>
        )}
        <footer className="students-modal-footer">
          <button type="button" className="students-secondary-button" disabled={deleting} onClick={onClose}>Cancelar</button>
          <button type="submit" className="students-danger-button" disabled={!removable || deleting || confirmation !== confirmationWord}>
            <Trash2 size={15} />{deleting ? 'Eliminando…' : 'Eliminar lista'}
          </button>
        </footer>
      </form>
    </dialog>
  )
}
