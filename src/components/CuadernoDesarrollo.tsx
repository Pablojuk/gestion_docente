import { conMotivo, solicitarMotivo } from '../lib/rectificaciones'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Download, Pencil, Plus, Save } from 'lucide-react'
import { bandasDeDesarrollo, escalaDesarrollo, fuentesDesarrollo, type HojaDesarrollo as Hoja } from '../lib/cuaderno-desarrollo'
import { csvCelda } from '../lib/cuaderno-insumos'
import { supabase } from '../lib/supabase'
import { useActualizacionVisible } from '../lib/use-actualizacion-visible'
import type { EstudianteDelCuaderno } from './RegistroCualitativo'
import './cuaderno-por-insumos.css'
import './cuaderno-desarrollo.css'

type Contexto = { periodo: string; trimestre: string; curso: string; paralelo: string; asignatura: string }
const vacia: Hoja = { revision: 0, insumos: [], notas: {} }
const opciones = escalaDesarrollo.flatMap(({ valores, nombre }) => valores.map(valor => [valor, nombre] as const))

export function CuadernoDesarrollo({ contexto, estudiantes, editable, onDraftChange, auditoriaAdministrativa = false }: {
  auditoriaAdministrativa?: boolean
  contexto: Contexto; estudiantes: EstudianteDelCuaderno[]; editable: boolean; onDraftChange: (dirty: boolean) => void
}) {
  const { periodo, trimestre, curso, paralelo, asignatura } = contexto
  const bandas = bandasDeDesarrollo(curso, asignatura)
  const [bandaId, setBandaId] = useState(bandas[0].id)
  const banda = bandas.find(item => item.id === bandaId) ?? bandas[0]
  const [ambitoId, setAmbitoId] = useState(banda.ambitos[0].id)
  const ambito = banda.ambitos.find(item => item.id === ambitoId) ?? banda.ambitos[0]
  const grupo = banda.id + '-' + ambito.id
  const claveObservacion = grupo + ':observacion'

  const [base, setBase] = useState<Hoja>(vacia)
  const [hoja, setHoja] = useState<Hoja>(vacia)
  const [carga, setCarga] = useState<'cargando' | 'lista' | 'error'>('cargando')
  const [guardando, setGuardando] = useState(false)
  const [version, setVersion] = useState(0)
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null)
  const [nueva, setNueva] = useState<{ id?: string; titulo: string; codigo: string } | null>(null)
  const cambios = JSON.stringify(base) !== JSON.stringify(hoja)
  const dirty = cambios || nueva !== null
  const destrezas = [...ambito.destrezas, ...hoja.insumos.filter(item => item.grupo === grupo)]
  const filas = estudiantes.flatMap(estudiante => estudiante.matriculas.slice(0, 1).map(matricula => ({
    id: matricula.id_matricula, nombre: estudiante.apellidos + ', ' + estudiante.nombres, codigo: estudiante.codigo,
  })))

  useEffect(() => {
    onDraftChange(dirty)
    return () => { onDraftChange(false) }
  }, [dirty, onDraftChange])

  const leerHoja = useCallback(async (signal: AbortSignal) => {
    if (!supabase) throw new Error('Conexión sin configurar.')
    const { data, error } = await supabase.from('cuadernos_por_insumos').select('insumos,notas,revision').eq('periodo_id', periodo)
      .eq('trimestre_id', trimestre).eq('curso_id', curso).eq('paralelo_id', paralelo).eq('asignatura_id', asignatura)
      .abortSignal(signal).maybeSingle().overrideTypes<Hoja, { merge: false }>()
    if (error) throw error
    return data ?? vacia
  }, [periodo, trimestre, curso, paralelo, asignatura])

  useEffect(() => {
    const solicitud = new AbortController()
    setCarga('cargando')
    void leerHoja(solicitud.signal).then(data => {
      if (!solicitud.signal.aborted) { setBase(data); setHoja(data); setCarga('lista') }
    }, () => { if (!solicitud.signal.aborted) setCarga('error') })
    return () => solicitud.abort()
  }, [leerHoja, version])

  useActualizacionVisible(JSON.stringify(contexto), carga === 'lista' && !dirty && !guardando, async (signal, vigente) => {
    const data = await leerHoja(signal)
    if (vigente() && data.revision !== base.revision) { setBase(data); setHoja(data) }
  }, 30_000)

  function cambiar(id: string, clave: string, valor: string) {
    setAviso(null)
    setHoja(anterior => {
      const notas = { ...anterior.notas }
      const fila = { ...notas[id] }
      if (valor) fila[clave] = valor
      else delete fila[clave]
      if (Object.keys(fila).length) notas[id] = fila
      else delete notas[id]
      return { ...anterior, notas }
    })
  }

  function agregarDestreza(event: FormEvent) {
    event.preventDefault()
    if (!nueva || !nueva.titulo.trim()) return
    const codigo = nueva.codigo.trim()
    const insumo = { id: nueva.id ?? 'local-' + crypto.randomUUID(), titulo: nueva.titulo.trim(), grupo, ...(codigo ? { codigo } : {}) }
    setHoja(anterior => ({ ...anterior, insumos: nueva.id
      ? anterior.insumos.map(item => item.id === nueva.id ? insumo : item)
      : [...anterior.insumos, insumo] }))
    setNueva(null)
    setAviso(null)
  }

  function recargar() {
    setNueva(null); setAviso(null); setVersion(actual => actual + 1)
  }

  async function guardar() {
    if (!supabase || !cambios || nueva || guardando || !editable) return
    const motivo = solicitarMotivo(auditoriaAdministrativa && base.revision > 0)
    if (motivo === null) return
    setGuardando(true)
    setAviso(null)
    try {
      const { data, error } = await conMotivo(supabase.rpc('guardar_cuaderno_desarrollo', {
        p_periodo: periodo, p_trimestre: trimestre, p_curso: curso, p_paralelo: paralelo, p_asignatura: asignatura,
        p_revision: base.revision, p_destrezas: hoja.insumos, p_valoraciones: hoja.notas,
      }), motivo)
      if (error || data !== base.revision + 1) {
        setAviso({ tipo: 'error', texto: error?.code === '40001'
          ? 'Otra persona guardó una versión del cuaderno. Usa Descartar y recargar.'
          : error && ['P0001', '22023'].includes(error.code) ? error.message : 'No se pudo guardar. Revisa la conexión y los permisos.' })
        return
      }
      const guardada = { ...hoja, revision: data }
      setBase(guardada); setHoja(guardada); setAviso({ tipo: 'ok', texto: 'Borrador guardado.' })
    } catch {
      setAviso({ tipo: 'error', texto: 'No se pudo confirmar el guardado.' })
    } finally {
      setGuardando(false)
    }
  }

  function exportar() {
    const lineas = [['Estudiante', 'Código', ...destrezas.map(d => [d.codigo, d.titulo].filter(Boolean).join(' · ')), 'Observación'],
      ...filas.map(fila => [fila.nombre, fila.codigo, ...destrezas.map(d => hoja.notas[fila.id]?.[grupo + ':' + d.id] ?? ''),
        hoja.notas[fila.id]?.[claveObservacion] ?? ''])]
    const archivo = new Blob(['\ufeff' + lineas.map(linea => linea.map(csvCelda).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(archivo)
    const enlace = document.createElement('a')
    enlace.href = url
    enlace.download = `destrezas-${curso}-${trimestre}-${grupo}.csv`
    enlace.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  if (carga === 'cargando') return <p className="grades-message" role="status">Cargando valoraciones…</p>
  if (carga === 'error') return <div className="grades-message" role="alert">
    <p>No se pudo cargar el cuaderno.</p>
    <button type="button" className="grades-secondary-button" onClick={recargar}>Reintentar</button>
  </div>

  return <div className="cuaderno cuaderno-desarrollo">
    <div className="cuaderno-barra">
      <div><strong>Registro cualitativo por destrezas</strong>
        <p>Valora el avance observado en cada destreza del trimestre.</p></div>
      <div className="cuaderno-acciones">
        {editable && <button type="button" className="grades-secondary-button"
          disabled={guardando || !!nueva || hoja.insumos.length >= 160}
          onClick={() => setNueva({ titulo: '', codigo: '' })}><Plus size={16} /> Añadir destreza</button>}
        <button type="button" className="grades-secondary-button" onClick={exportar}><Download size={15} /> Exportar CSV</button>
        {editable && dirty && <button type="button" className="grades-secondary-button" disabled={guardando}
          onClick={recargar}>Descartar y recargar</button>}
        {editable && <button type="button" className="grades-secondary-button grades-save" disabled={!cambios || guardando || !!nueva}
          onClick={() => void guardar()}><Save size={15} /> {guardando ? 'Guardando…' : 'Guardar borrador'}</button>}
      </div>
    </div>
    <div className="cuaderno-form">
      {bandas.length > 1 && <label>Franja de edad<select value={banda.id} disabled={guardando || !!nueva}
        onChange={event => setBandaId(event.target.value)}>
        {bandas.map(item => <option key={item.id} value={item.id}>{item.nombre}</option>)}
      </select></label>}
      {banda.ambitos.length > 1 && <label>Ámbito de aprendizaje<select value={ambito.id} disabled={guardando || !!nueva}
        onChange={event => setAmbitoId(event.target.value)}>
        {banda.ambitos.map(item => <option key={item.id} value={item.id}>{item.nombre}</option>)}
      </select></label>}
      <a className="grades-secondary-button" href={fuentesDesarrollo[curso]} target="_blank" rel="noreferrer">Consultar currículo oficial</a>
    </div>
    {nueva && <form className="cuaderno-form" onSubmit={agregarDestreza}>
      <label>Código curricular (opcional)<input value={nueva.codigo} maxLength={30}
        onChange={event => setNueva({ ...nueva, codigo: event.target.value })} /></label>
      <label className="desarrollo-destreza-nueva">Destreza de la planificación<input autoFocus required maxLength={260} value={nueva.titulo}
        onChange={event => setNueva({ ...nueva, titulo: event.target.value })} /></label>
      <button className="grades-secondary-button grades-save" type="submit" disabled={!nueva.titulo.trim()}>{nueva.id ? 'Aplicar cambios' : 'Agregar al borrador'}</button>
      <button className="grades-secondary-button" type="button" onClick={() => setNueva(null)}>Cancelar</button>
    </form>}
    {aviso && <p className={'grades-message grades-feedback ' + aviso.tipo} role={aviso.tipo === 'error' ? 'alert' : 'status'}>{aviso.texto}</p>}
    <div className="cuaderno-resumen">
      {escalaDesarrollo.map(({ id, nombre }) => <span key={id}><strong>{id}</strong> {nombre}</span>)}
    </div>
    <div className="cuaderno-scroll" tabIndex={0} role="region" aria-label="Cuadrícula de destrezas">
      <table className="cuaderno-tabla cuaderno-numerado" aria-label="Valoración por destrezas">
        <thead>
          <tr><th rowSpan={2} scope="col" className="cuaderno-numero">N.º</th>
              <th rowSpan={2} scope="col" className="cuaderno-fijo">Estudiante</th>
            <th scope="colgroup" colSpan={destrezas.length}>{ambito.nombre}</th>
            <th scope="col" rowSpan={2}>Observación del ámbito</th>
          </tr>
          <tr>{destrezas.map(d => <th key={d.id} scope="col" className="desarrollo-destreza">
            <div className="cuaderno-columna">
              <span>{d.codigo && <small>{d.codigo}</small>}{d.titulo}</span>
              {editable && d.id.startsWith('local-') && <button type="button" disabled={guardando || !!nueva}
                aria-label={'Editar ' + d.titulo} onClick={() => setNueva({ id: d.id, titulo: d.titulo, codigo: d.codigo ?? '' })}>
                <Pencil size={15} />
              </button>}
            </div>
          </th>)}</tr>
        </thead>
        <tbody>{filas.map((fila, n) => <tr key={fila.id}>
          <td className="cuaderno-numero">{n + 1}</td>
              <th scope="row" className="cuaderno-fijo">{fila.nombre}<small>{fila.codigo}</small></th>
          {destrezas.map(d => {
            const clave = grupo + ':' + d.id
            const valor = hoja.notas[fila.id]?.[clave] ?? ''
            const escala = escalaDesarrollo.find(item => item.valores.some(v => v === valor))?.id
            const tonos = { A: 'marca-alta', EP: 'marca-media', I: 'marca-baja', NE: '' }
            return <td key={d.id} className={escala ? tonos[escala] : undefined}>
              {editable ? <select className="cuaderno-frecuencia" aria-label={d.titulo + ' · ' + fila.nombre}
                disabled={guardando} value={valor} onChange={event => cambiar(fila.id, clave, event.target.value)}>
                <option value="">Pendiente</option>
                {opciones.map(([codigo, nombre]) => <option key={codigo} value={codigo}>{codigo} · {nombre}</option>)}
              </select> : valor || '—'}
            </td>
          })}
          <td className="desarrollo-observacion">{editable
            ? <textarea aria-label={'Observación · ' + fila.nombre} maxLength={800} rows={2} disabled={guardando}
              value={hoja.notas[fila.id]?.[claveObservacion] ?? ''} onChange={event => cambiar(fila.id, claveObservacion, event.target.value)} />
            : hoja.notas[fila.id]?.[claveObservacion] || '—'}</td>
        </tr>)}</tbody>
      </table>
    </div>
  </div>
}
