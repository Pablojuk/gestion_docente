import { useState } from 'react'
import { guardarTextoDocumentoGeneral, type ContenidoTexto, type TextoGeneral, type TipoTextoGeneral } from '../features/informes/textos-generales'

export function TextoDocumentoGeneral({ matricula, corte, tipo, texto, sugerencia, actualizar, bloquear }: {
  matricula: string
  corte: string
  tipo: TipoTextoGeneral
  texto: TextoGeneral | null
  sugerencia: ContenidoTexto
  actualizar: () => void
  bloquear: (valor: boolean) => void
}) {
  const original = texto && !texto.automatico ? texto : sugerencia
  const [borrador, setBorrador] = useState(original)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  const cambios = borrador.observaciones !== original.observaciones || borrador.recomendaciones !== original.recomendaciones

  function cambiar(nuevo: ContenidoTexto) {
    setBorrador(nuevo)
    bloquear(nuevo.observaciones !== original.observaciones || nuevo.recomendaciones !== original.recomendaciones)
  }

  async function guardar(accion: 'guardar' | 'restablecer') {
    if (ocupado) return
    setOcupado(true)
    setError('')
    try {
      await guardarTextoDocumentoGeneral(matricula, corte, tipo, accion, texto?.revision ?? 0, borrador)
      actualizar()
    } catch (causa) {
      setError(causa instanceof Error ? causa.message : 'No se pudieron guardar los textos.')
    } finally {
      setOcupado(false)
    }
  }

  return <details className="grades-directory">
    <summary>Observaciones y recomendaciones del documento</summary>
    <fieldset className="boletines-filtros" disabled={ocupado}>
      <label>Observaciones académicas<textarea className="grades-filter" rows={3} maxLength={1500}
        value={borrador.observaciones} onChange={e => cambiar({ ...borrador, observaciones: e.target.value })} /></label>
      <label>Recomendaciones de aprendizaje<textarea className="grades-filter" rows={3} maxLength={1500}
        value={borrador.recomendaciones} onChange={e => cambiar({ ...borrador, recomendaciones: e.target.value })} /></label>
      <div className="boletines-acciones">
        <button type="button" className="teachers-primary-button" disabled={!cambios} onClick={() => void guardar('guardar')}>
          Guardar observaciones y recomendaciones
        </button>
        <button type="button" className="grades-secondary-button" disabled={!cambios} onClick={() => cambiar(original)}>Descartar edición</button>
        {texto && !texto.automatico && <button type="button" className="grades-secondary-button" onClick={() => void guardar('restablecer')}>
          Restablecer sugerencia académica
        </button>}
      </div>
    </fieldset>
    {texto && !texto.automatico && <details><summary>Ver sugerencia según los resultados actuales</summary>
      <p>{sugerencia.observaciones}</p><p>{sugerencia.recomendaciones}</p>
    </details>}
    {error && <p role="alert">{error}</p>}
  </details>
}
