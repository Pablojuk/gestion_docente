import { compararCursos } from '../lib/orden-cursos'
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { ChevronLeft, ChevronRight, FileSpreadsheet, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import {
  parseStudentWorkbook, prepareStudentRows, validateStudentRows, maxWorkbookBytes,
  type CatalogOption, type DraftRow, type NameOrder,
} from '../lib/student-import'
import './studentImport.css'

type Workbook = ReturnType<typeof parseStudentWorkbook>
import { etiquetaPeriodo } from '../lib/periodo-lectivo'

type Periodo = { id_periodo: string; anio_inicio: number; anio_fin: number; estado: string; modelo_evaluacion?: string | null }
type ImportResult = {
  errores: { fila: number; mensaje: string }[]
  resumen: {
    estudiantes_nuevos: number
    estudiantes_existentes: number
    matriculas_nuevas: number
    matriculas_existentes: number
    nombres_distintos: number
  }
  confirmada: boolean
}

const PAGE_SIZE = 20
const periodLabel = (period: Periodo) => period.anio_inicio + '–' + period.anio_fin

export function StudentImportDialog({
  onClose, onConfigurePeriod, onImported,
}: { onClose: () => void; onConfigurePeriod: () => void; onImported: (message: string, periodId: string) => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [periodos, setPeriodos] = useState<Periodo[]>([])
  const [cursos, setCursos] = useState<CatalogOption[]>([])
  const [paralelos, setParalelos] = useState<CatalogOption[]>([])
  const [periodo, setPeriodo] = useState('')
  const [fechaEfectiva, setFechaEfectiva] = useState('')
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [catalogError, setCatalogError] = useState(false)
  const [catalogRetry, setCatalogRetry] = useState(0)
  const [workbook, setWorkbook] = useState<Workbook | null>(null)
  const [order, setOrder] = useState<NameOrder>('')
  const [rows, setRows] = useState<DraftRow[]>([])
  const [issuesOnly, setIssuesOnly] = useState(false)
  const [page, setPage] = useState(0)
  const [busy, setBusy] = useState<'file' | 'review' | 'confirm' | null>(null)
  const [error, setError] = useState('')
  const [result, setResult] = useState<ImportResult | null>(null)
  const [rowErrors, setRowErrors] = useState<ImportResult['errores']>([])

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => { if (element?.open) element.close() }
  }, [])

  useEffect(() => {
    const client = supabase
    if (!client) {
      setCatalogError(true)
      setCatalogLoading(false)
      return
    }
    let current = true
    setCatalogLoading(true)
    setCatalogError(false)
    void Promise.all([
      client.from('periodos_lectivos').select('id_periodo,anio_inicio,anio_fin,estado,modelo_evaluacion')
        .in('estado', ['activo', 'planificado']).order('anio_inicio', { ascending: false }).order('anio_fin', { ascending: false }),
      client.from('cursos').select('id_curso,nombre').eq('activo', true),
      client.from('paralelos').select('id_paralelo,nombre').eq('activo', true).order('nombre'),
    ]).then(([years, courses, parallels]) => {
      if (!current) return
      if (years.error || courses.error || parallels.error) {
        setCatalogError(true)
      } else {
        setPeriodos(years.data ?? [])
        setCursos((courses.data ?? []).map(row => ({ id: row.id_curso, nombre: row.nombre })).sort((a, b) => compararCursos(a.id, b.id)))
        setParalelos((parallels.data ?? []).map(row => ({ id: row.id_paralelo, nombre: row.nombre })))
      }
    }).catch(() => { if (current) setCatalogError(true) })
      .finally(() => { if (current) setCatalogLoading(false) })
    return () => { current = false }
  }, [catalogRetry])

  const localIssues = useMemo(() => validateStudentRows(rows), [rows])
  const serverIssues = new Map(rowErrors.map(item => [item.fila, item.mensaje]))
  const visible = issuesOnly ? rows.filter(row => localIssues.has(row.fila) || serverIssues.has(row.fila)) : rows
  const lastPage = Math.max(0, Math.ceil(visible.length / PAGE_SIZE) - 1)
  const currentPage = Math.min(page, lastPage)
  const selectedPeriod = periodos.find(item => item.id_periodo === periodo)
  const needsOrder = Boolean(workbook?.combinedNames && !order)
  const reviewReady = !busy && Boolean(selectedPeriod && fechaEfectiva && rows.length && !needsOrder && !localIssues.size)
  const reviewed = Boolean(result && !result.errores.length)

  function clearReview() {
    setResult(null)
    setRowErrors([])
    setError('')
  }

  async function readFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    clearReview()
    setWorkbook(null)
    setOrder('')
    setRows([])
    setPage(0)
    setIssuesOnly(false)
    if (!file.name.toLowerCase().endsWith('.xlsx') || file.size > maxWorkbookBytes) {
      setError('Selecciona un archivo .xlsx de hasta 5 MB.')
      return
    }
    setBusy('file')
    try {
      const { readSheet } = await import('read-excel-file/browser')
      const sheet = await readSheet(file, 1).catch(() => {
        throw new Error('No se pudo leer el Excel. Vuelve a guardarlo como .xlsx e inténtalo otra vez.')
      })
      const data = parseStudentWorkbook(sheet)
      setWorkbook(data)
      setRows(prepareStudentRows(data, '', cursos, paralelos))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo preparar el archivo.')
    } finally {
      setBusy(null)
    }
  }

  function changeOrder(next: NameOrder) {
    if (!workbook) return
    clearReview()
    setOrder(next)
    const separated = prepareStudentRows(workbook, next, cursos, paralelos)
    setRows(current => separated.map((row, index) => ({
      ...current[index], nombres: row.nombres, apellidos: row.apellidos, revisarNombre: row.revisarNombre,
    })))
    setIssuesOnly(false)
    setPage(0)
  }

  function updateRow(fila: number, value: Partial<DraftRow>) {
    setResult(null)
    setError('')
    setRowErrors(current => current.filter(item => item.fila !== fila))
    setRows(current => current.map(row => row.fila === fila ? { ...row, ...value } : row))
  }

  async function send(confirm: boolean) {
    if (!supabase || !selectedPeriod || !reviewReady || (confirm && !reviewed)) return
    const payload = rows.map(({ fila, identificacion, nombres, apellidos, curso_id, paralelo_id }) => ({
      fila, identificacion: identificacion.trim(), nombres: nombres.trim(), apellidos: apellidos.trim(),
      curso_id, paralelo_id,
    }))
    setError('')
    setBusy(confirm ? 'confirm' : 'review')
    try {
      const { data, error: requestError } = await supabase.rpc('importar_estudiantes_por_periodo', {
        p_periodo: selectedPeriod.id_periodo, p_filas: payload, p_confirmar: confirm, p_fecha_efectiva: fechaEfectiva,
      })
      if (requestError || !data) {
        setResult(null)
        setError(requestError && ['P0001','22023'].includes(requestError.code) ? requestError.message
          : 'No se pudo procesar la importación. Verifica la conexión e inténtalo otra vez.')
        return
      }
      const response = data as ImportResult
      if (response.confirmada) {
        const { estudiantes_nuevos, matriculas_nuevas, matriculas_existentes } = response.resumen
        onImported('Período ' + periodLabel(selectedPeriod) + ' · Estudiantes nuevos: ' + estudiantes_nuevos
          + ' · Matrículas nuevas: ' + matriculas_nuevas + ' · Matrículas que ya existían: ' + matriculas_existentes + '.', selectedPeriod.id_periodo)
        return
      }
      setResult(response)
      setRowErrors(response.errores)
      if (response.errores.length) {
        setIssuesOnly(true)
        setPage(0)
      }
    } catch {
      setResult(null)
      setError('No se pudo comprobar el resultado. Valida de nuevo el archivo para ver las matrículas registradas.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <dialog ref={dialog} className="students-modal student-import-dialog" aria-labelledby="student-import-title"
      onCancel={event => { event.preventDefault(); if (!busy) onClose() }}>
      <header className="students-modal-heading">
        <div>
          <h2 id="student-import-title">Importar estudiantes desde Excel</h2>
          <p>Carga el padrón y las matrículas de un período lectivo.</p>
        </div>
        <button type="button" onClick={onClose} disabled={Boolean(busy)} aria-label="Cerrar importación"><X size={19} /></button>
      </header>

      {catalogLoading && <p role="status">Consultando períodos y grupos…</p>}
      {catalogError && <div className="student-import-warning">
        <p role="alert">No se pudieron consultar los catálogos.</p>
        <button type="button" className="students-secondary-button" onClick={() => setCatalogRetry(i => i + 1)}>Reintentar</button>
      </div>}
      {!catalogLoading && !catalogError && !periodos.length && <div className="student-import-warning">
        <p>Para comenzar, crea un período lectivo en Distributivo docente.</p>
        <button type="button" className="students-secondary-button" onClick={onConfigurePeriod}>Ir a Distributivo docente</button>
      </div>}
      {!catalogLoading && !catalogError && (!cursos.length || !paralelos.length) && (
        <p role="alert">El catálogo debe tener cursos y paralelos activos para importar.</p>
      )}

      {!catalogLoading && !catalogError && periodos.length > 0 && cursos.length > 0 && paralelos.length > 0 && (
        <div className="student-import-controls">
          <label>
            <span>Período lectivo</span>
            <select value={periodo} disabled={Boolean(busy)} onChange={event => { setPeriodo(event.target.value); setFechaEfectiva(''); clearReview() }}>
              <option value="">Selecciona el período</option>
              {periodos.map(year => <option key={year.id_periodo} value={year.id_periodo}>{etiquetaPeriodo(year)}</option>)}
            </select>
          </label>
          <label>
            <span>Fecha efectiva de las nuevas incorporaciones</span>
            <input type="date" value={fechaEfectiva} disabled={Boolean(busy) || !periodo}
              onChange={event => { setFechaEfectiva(event.target.value); clearReview() }} />
          </label>
          <label>
            <span>Archivo Excel</span>
            <input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onClick={event => { event.currentTarget.value = '' }} onChange={event => void readFile(event)}
              disabled={Boolean(busy) || !periodo} />
          </label>
          {workbook?.combinedNames && (
            <label>
              <span>Orden de los nombres en el Excel</span>
              <select value={order} disabled={Boolean(busy)} onChange={event => changeOrder(event.target.value as NameOrder)}>
                <option value="">Selecciona el orden</option>
                <option value="apellidos_primero">Apellidos primero</option>
                <option value="nombres_primero">Nombres primero</option>
              </select>
            </label>
          )}
        </div>
      )}

      {busy === 'file' && <p role="status">Leyendo el Excel…</p>}
      {error && <p role="alert" className="student-import-warning">{error}</p>}
      {needsOrder && <p>Elige el orden para separar los nombres y apellidos de cada estudiante.</p>}

      {rows.length > 0 && !needsOrder && (
        <>
          <div className="student-import-toolbar">
            <p>{rows.length} filas · {localIssues.size} por corregir en el Excel</p>
            <label className="student-import-checkbox">
              <input type="checkbox" checked={issuesOnly} onChange={event => { setIssuesOnly(event.target.checked); setPage(0) }}
                disabled={Boolean(busy)} /> Solo filas con observaciones
            </label>
          </div>
          {visible.length ? (
            <div className="student-import-table">
              <table>
                <thead><tr><th>Fila</th><th>Cédula</th><th>Nombres</th><th>Apellidos</th><th>Curso</th><th>Paralelo</th><th>Observaciones</th></tr></thead>
                <tbody>
                  {visible.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE).map(row => (
                    <tr key={row.fila}>
                      <th scope="row">{row.fila}</th>
                      <td><input aria-label={'Cédula, fila ' + row.fila} inputMode="numeric" value={row.identificacion}
                        onChange={event => updateRow(row.fila, { identificacion: event.target.value })} disabled={Boolean(busy)} /></td>
                      <td><input aria-label={'Nombres, fila ' + row.fila} value={row.nombres}
                        onChange={event => updateRow(row.fila, { nombres: event.target.value })} disabled={Boolean(busy)} /></td>
                      <td><input aria-label={'Apellidos, fila ' + row.fila} value={row.apellidos}
                        onChange={event => updateRow(row.fila, { apellidos: event.target.value })} disabled={Boolean(busy)} /></td>
                      <td><select aria-label={'Curso, fila ' + row.fila} value={row.curso_id}
                        onChange={event => updateRow(row.fila, { curso_id: event.target.value })} disabled={Boolean(busy)}>
                        <option value="">{row.cursoOriginal || 'Selecciona'}</option>
                        {cursos.map(item => <option key={item.id} value={item.id}>{item.nombre}</option>)}
                      </select></td>
                      <td><select aria-label={'Paralelo, fila ' + row.fila} value={row.paralelo_id}
                        onChange={event => updateRow(row.fila, { paralelo_id: event.target.value })} disabled={Boolean(busy)}>
                        <option value="">{row.paraleloOriginal || 'Selecciona'}</option>
                        {paralelos.map(item => <option key={item.id} value={item.id}>{item.nombre}</option>)}
                      </select></td>
                      <td>
                        {localIssues.get(row.fila)?.map(issue => <small key={issue}>{issue}</small>)}
                        {serverIssues.has(row.fila) && <small>{serverIssues.get(row.fila)}</small>}
                        {row.revisarNombre && (
                          <>
                            <small>Excel · {row.nombreOriginal}</small>
                            <button type="button" className="students-secondary-button" disabled={Boolean(busy)}
                              onClick={() => updateRow(row.fila, { revisarNombre: false })}>Nombre revisado</button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p>Sin observaciones en las filas.</p>}
          {lastPage > 0 && <div className="student-import-pages">
            <button className="students-secondary-button" type="button" aria-label="Página anterior del Excel"
              disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}><ChevronLeft size={16} /></button>
            <span>Página {currentPage + 1} de {lastPage + 1}</span>
            <button className="students-secondary-button" type="button" aria-label="Página siguiente del Excel"
              disabled={currentPage >= lastPage} onClick={() => setPage(currentPage + 1)}><ChevronRight size={16} /></button>
          </div>}
        </>
      )}

      {result && (
        <div className="student-import-summary" role="status">
          <strong>Revisión del período {selectedPeriod && periodLabel(selectedPeriod)}</strong>
          {result.errores.length > 0 && <p>Resuelve {result.errores.length} filas con observaciones del padrón.</p>}
          <p>Estudiantes nuevos: {result.resumen.estudiantes_nuevos} · Fichas existentes: {result.resumen.estudiantes_existentes}</p>
          <p>Matrículas nuevas: {result.resumen.matriculas_nuevas} · Matrículas existentes: {result.resumen.matriculas_existentes}</p>
          {result.resumen.nombres_distintos > 0 && <p>Se conservarán los nombres guardados en {result.resumen.nombres_distintos} fichas con diferencias.</p>}
        </div>
      )}

      <footer className="students-modal-footer">
        <button type="button" className="students-secondary-button" disabled={Boolean(busy)} onClick={onClose}>Cerrar</button>
        <button type="button" className="students-secondary-button" disabled={!reviewReady} onClick={() => void send(false)}>
          {busy === 'review' ? 'Validando…' : 'Validar contra el padrón'}
        </button>
        <button type="button" className="students-primary-button" disabled={!reviewReady || !reviewed} onClick={() => void send(true)}>
          <FileSpreadsheet size={16} /> {busy === 'confirm' ? 'Importando…' : 'Confirmar importación'}
        </button>
      </footer>
    </dialog>
  )
}
