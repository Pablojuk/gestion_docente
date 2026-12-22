import { useState } from 'react'
import { guardarTextoParcial, restablecerTextoParcial, sugerenciaParcial, type AlumnoParcial } from '../features/boletines/parcial'
import type { ContextoInforme } from '../features/informes/documentos'
import type { InformeAprendizaje } from '../features/informes/documentos'

export function TextoInformeParcial({ informe, alumno, contexto, actualizado, bloquear }: {
  informe: Extract<InformeAprendizaje, { clase: 'parcial' }>; alumno: AlumnoParcial; contexto: ContextoInforme
  actualizado: () => void; bloquear: (bloqueado: boolean) => void
}) {
  const persistido = informe.datos.texto
  const sugerencia = sugerenciaParcial(informe.datos, informe.grupo.curso_id, informe.parcial)
  const guardado = persistido.revision && !persistido.automatico ? persistido : { ...sugerencia, revision: persistido.revision }
  const [borrador, setBorrador] = useState(guardado)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const editable = informe.periodo.estado === 'activo' || informe.periodo.estado === 'planificado'
  const cambios = borrador.observaciones !== guardado.observaciones || borrador.recomendaciones !== guardado.recomendaciones
  if (!editable) return null

  function cambiar(texto: typeof guardado) {
    setBorrador(texto)
    bloquear(texto.observaciones !== guardado.observaciones || texto.recomendaciones !== guardado.recomendaciones)
  }

  async function guardar(restablecer = false) {
    setGuardando(true)
    setError('')
    try {
      const { grupo, periodo, trimestre, parcial } = informe
      const datos = { alumno: { ...alumno, id: contexto.matricula }, periodo, trimestre, parcial,
        grupo: { curso_id: grupo.curso_id, paralelo_id: grupo.paralelo_id,
          curso: { nombre: grupo.curso_nombre }, paralelo: { nombre: grupo.paralelo_nombre } } }
      if (restablecer) await restablecerTextoParcial(datos, persistido.revision)
      else await guardarTextoParcial(datos, borrador)
      actualizado()
    } catch (causa) {
      setError(causa instanceof Error ? causa.message : 'No se pudo guardar el texto.')
    } finally {
      setGuardando(false)
    }
  }

  return <div className="grades-directory boletines-filtros">
    <label><span>Observaciones académicas</span><textarea className="grades-filter" rows={3} maxLength={1500}
      value={borrador.observaciones} disabled={guardando}
      onChange={e => cambiar({ ...borrador, observaciones: e.target.value })} /></label>
    <label><span>Recomendaciones de aprendizaje</span><textarea className="grades-filter" rows={3} maxLength={1500}
      value={borrador.recomendaciones} disabled={guardando}
      onChange={e => cambiar({ ...borrador, recomendaciones: e.target.value })} /></label>
    <div className="boletines-acciones">
      {persistido.revision > 0 && !persistido.automatico && <button type="button" className="grades-secondary-button" disabled={guardando}
        onClick={() => void guardar(true)}>Restablecer sugerencia académica</button>}
      <button type="button" className="grades-secondary-button" disabled={guardando || !cambios}
        onClick={() => cambiar(guardado)}>Descartar edición</button>
      <button type="button" className="teachers-primary-button" disabled={guardando || !cambios}
        onClick={() => void guardar()}>Guardar observaciones y recomendaciones</button>
    </div>
    {persistido.revision > 0 && !persistido.automatico && <details><summary>Ver sugerencia según los resultados actuales</summary>
      <p>{sugerencia.observaciones}</p><p>{sugerencia.recomendaciones}</p>
    </details>}
    {error && <p role="alert">{error}</p>}
  </div>
}
