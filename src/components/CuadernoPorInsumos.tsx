import { useEffect, useMemo, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from 'react'
import { Download, Pencil, Plus, Save, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import {
  aLetra, conNota, csvCelda, escalaElemental, leerNota, notaVisible, promedio, resultadoDeFila, tipos,
  type Hoja, type Insumo, type Perfil, type TipoInsumo,
} from '../lib/cuaderno-insumos'
import type { EstudianteDelCuaderno } from './RegistroCualitativo'
import './cuaderno-por-insumos.css'

type Contexto = { periodo: string; trimestre: string; curso: string; paralelo: string; asignatura: string }
const sinHoja: Hoja = { insumos: [], notas: {}, revision: 0 }

function plantilla(perfil: Perfil): Hoja {
  const insumos: Insumo[] = [{ id: 'aporte-1', titulo: 'Aporte 1', tipo: 'aporte' }]
  if (perfil === 'numerico') insumos.push(
    { id: 'proyecto-1', titulo: 'Proyecto 1', tipo: 'proyecto' },
    { id: 'evaluacion-1', titulo: 'Evaluación 1', tipo: 'evaluacion' },
  )
  return { ...sinHoja, insumos }
}

const tono = (n: number | undefined, perfil: Perfil) => n === undefined ? ''
  : (perfil === 'elemental' ? n >= 650 : n >= 900) ? 'marca-alta'
    : (perfil === 'elemental' ? n >= 450 : n >= 700) ? 'marca-media' : 'marca-baja'

export function CuadernoPorInsumos({ contexto, perfil, estudiantes, editable, onDraftChange }: {
  contexto: Contexto; perfil: Perfil; estudiantes: EstudianteDelCuaderno[];
  editable: boolean; onDraftChange: (dirty: boolean) => void
}) {
  const { periodo, trimestre, curso, paralelo, asignatura } = contexto
  const [base, setBase] = useState<Hoja>(sinHoja)
  const [borrador, setBorrador] = useState<Hoja>(sinHoja)
  const [edicion, setEdicion] = useState<Record<string, string>>({})
  const [carga, setCarga] = useState<'cargando' | 'lista' | 'error'>('cargando')
  const [guardando, setGuardando] = useState(false)
  const [version, setVersion] = useState(0)
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null)
  const [editorColumna, setEditorColumna] = useState<Insumo | null>(null)
  const grid = useRef<HTMLTableElement>(null)
  const filas = estudiantes.flatMap(e => e.matriculas.slice(0, 1).map(m => ({ id: m.id_matricula, nombre: e.apellidos + ', ' + e.nombres, codigo: e.codigo })))
  const grupos = tipos.map(tipo => ({ ...tipo, columnas: borrador.insumos.filter(i => i.tipo === tipo.id) }))
    .filter(grupo => grupo.columnas.length)
  const columnas = grupos.flatMap(grupo => grupo.columnas)
  const invalidas = Object.values(edicion).some(valor => leerNota(valor) === undefined)
  const cambios = JSON.stringify(base) !== JSON.stringify(borrador)
  const dirty = cambios || invalidas || editorColumna !== null

  useEffect(() => {
    onDraftChange(dirty)
    return () => { onDraftChange(false) }
  }, [dirty, onDraftChange])

  useEffect(() => {
    const client = supabase
    if (!client) { setCarga('error'); return }
    let vigente = true
    setCarga('cargando')
    void client.from('cuadernos_por_insumos').select('insumos,notas,revision')
      .eq('periodo_id', periodo).eq('trimestre_id', trimestre).eq('curso_id', curso)
      .eq('paralelo_id', paralelo).eq('asignatura_id', asignatura).maybeSingle()
      .overrideTypes<Hoja, { merge: false }>().then(({ data, error }) => {
        if (!vigente) return
        if (error) { setCarga('error'); return }
        const hoja = data ?? (editable ? plantilla(perfil) : sinHoja)
        setBase(hoja); setBorrador(hoja); setCarga('lista')
      }, () => { if (vigente) setCarga('error') })
    return () => { vigente = false }
  }, [periodo, trimestre, curso, paralelo, asignatura, perfil, editable, version])

  const resumen = useMemo(() => estudiantes.flatMap(e => e.matriculas.slice(0, 1).map(m =>
    resultadoDeFila(perfil, borrador.insumos, borrador.notas[m.id_matricula] ?? {}),
  )), [estudiantes, perfil, borrador])
  const resultados = resumen.flatMap(r => r.completo && r.resultado !== null ? [r.resultado] : [])
  const promGrupo = promedio(resultados)
  const alcanzan = resultados.filter(nota => nota >= 700).length

  function cambiarNota(id: string, columna: string, texto: string) {
    const valor = leerNota(texto)
    setEdicion(prev => ({ ...prev, [id + ':' + columna]: texto }))
    if (valor !== undefined) setBorrador(prev => ({ ...prev, notas: conNota(prev.notas, id, columna, valor) }))
    setAviso(null)
  }

  function terminarCelda(id: string, columna: string) {
    const clave = id + ':' + columna
    setEdicion(prev => {
      if (!Object.hasOwn(prev, clave) || leerNota(prev[clave]) === undefined) return prev
      const copia = { ...prev }
      delete copia[clave]
      return copia
    })
  }

  function mover(event: KeyboardEvent<HTMLInputElement>, fila: number, columna: number) {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const haciaAbajo = event.key === 'Enter' || event.key === 'ArrowDown'
    const haciaArriba = event.key === 'ArrowUp'
    const derecha = event.key === 'ArrowRight' && event.currentTarget.selectionEnd === event.currentTarget.value.length
    const izquierda = event.key === 'ArrowLeft' && event.currentTarget.selectionStart === 0
    if (!haciaAbajo && !haciaArriba && !derecha && !izquierda) return
    const destino = grid.current?.querySelector<HTMLInputElement>(
      `[data-fila="${fila + Number(haciaAbajo) - Number(haciaArriba)}"][data-columna="${columna + Number(derecha) - Number(izquierda)}"]`,
    )
    if (destino) { event.preventDefault(); destino.focus(); destino.select() }
  }

  function pegar(event: ClipboardEvent<HTMLInputElement>, fila: number, columna: number) {
    event.preventDefault()
    const texto = event.clipboardData.getData('text').replace(/\r\n?/g, '\n').replace(/\n$/, '')
    const celdas = texto.split('\n').flatMap((linea, f) => linea.split('\t').map((valor, c) => ({
      id: filas[fila + f]?.id, columna: columnas[columna + c]?.id, valor: leerNota(valor),
    })))
    if (celdas.some(c => !c.id || !c.columna || c.valor === undefined)) {
      setAviso({ tipo: 'error', texto: 'Revisa que el bloque quepa en la tabla y contenga notas de 1,00 a 10,00 o celdas vacías.' })
      return
    }
    setBorrador(prev => {
      let notas = prev.notas
      for (const celda of celdas) {
        if (celda.id && celda.columna && celda.valor !== undefined) notas = conNota(notas, celda.id, celda.columna, celda.valor)
      }
      return { ...prev, notas }
    })
    setEdicion(prev => {
      const copia = { ...prev }
      for (const celda of celdas) delete copia[celda.id + ':' + celda.columna]
      return copia
    })
    setAviso(null)
  }

  function guardarColumna(event: FormEvent) {
    event.preventDefault()
    if (!editorColumna?.titulo.trim()) return
    const insumo = { ...editorColumna, titulo: editorColumna.titulo.trim() }
    setBorrador(prev => ({ ...prev, insumos: prev.insumos.some(i => i.id === insumo.id)
      ? prev.insumos.map(i => i.id === insumo.id ? insumo : i) : [...prev.insumos, insumo] }))
    setEditorColumna(null)
    setAviso(null)
  }

  function tieneNotas(insumo: Insumo) {
    return [base.notas, borrador.notas].some(notas => Object.values(notas).some(fila => fila[insumo.id] !== undefined))
      || Object.keys(edicion).some(clave => clave.endsWith(':' + insumo.id))
  }

  function descartar() {
    setEdicion({}); setAviso(null); setEditorColumna(null); setVersion(v => v + 1)
  }

  async function guardar() {
    if (!supabase || !editable || guardando || invalidas || !cambios || editorColumna) return
    setGuardando(true)
    setAviso(null)
    try {
      const { data, error } = await supabase.rpc('guardar_cuaderno_por_insumos', {
        p_periodo: periodo, p_trimestre: trimestre, p_curso: curso, p_paralelo: paralelo, p_asignatura: asignatura,
        p_revision: base.revision, p_insumos: borrador.insumos, p_notas: borrador.notas,
      })
      if (error || data !== base.revision + 1) {
        setAviso({ tipo: 'error', texto: error?.code === '40001'
          ? 'Otro docente guardó cambios. Usa Descartar y recargar para ver la versión nueva.'
          : 'No se pudo guardar. Revisa la conexión y confirma que las matrículas sigan activas.' })
        return
      }
      const guardado = { ...borrador, revision: data }
      setBase(guardado); setBorrador(guardado); setEdicion({})
      setAviso({ tipo: 'ok', texto: 'Borrador guardado.' })
    } catch {
      setAviso({ tipo: 'error', texto: 'No se pudo confirmar el guardado.' })
    } finally {
      setGuardando(false)
    }
  }

  function exportar() {
    const lineas = [['Estudiante', 'Código', ...columnas.map(i => i.titulo), perfil === 'elemental' ? 'Valoración estimada' : 'Resultado provisional'],
      ...filas.map((fila, pos) => {
        const valor = resumen[pos].resultado
        return [fila.nombre, fila.codigo, ...columnas.map(i => {
          const nota = borrador.notas[fila.id]?.[i.id]
          return nota === undefined ? '' : notaVisible(nota)
        }), valor === null ? '' : perfil === 'elemental' ? aLetra(valor) : notaVisible(valor)]
      })]
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob(['\uFEFF', lineas.map(l => l.map(csvCelda).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }))
    link.download = 'Calificaciones-' + curso + '-' + asignatura + '-' + trimestre + '.csv'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }

  if (carga === 'cargando') return <p className="grades-message" role="status">Cargando insumos del trimestre…</p>
  if (carga === 'error') return <div className="grades-message" role="alert">
    <p>No se pudo cargar el cuaderno por insumos.</p>
    <button type="button" className="grades-secondary-button" onClick={descartar}>Reintentar</button>
  </div>
  const bloqueado = !editable || guardando
  return (
    <div className="cuaderno">
      <div className="cuaderno-barra">
        <div><strong>{perfil === 'elemental' ? 'Registro por insumos' : 'Borrador trimestral'}</strong>
          <p>{editable ? 'Ingresa notas de 1 a 10. Usa Enter, flechas o pega un rango desde Excel.' : 'Consulta de insumos y notas guardadas.'}</p></div>
        <div className="cuaderno-acciones">
          {editable && <button type="button" className="grades-secondary-button" disabled={guardando || columnas.length >= 40}
            onClick={() => setEditorColumna({ id: crypto.randomUUID(), titulo: '', tipo: 'aporte' })}><Plus size={16} /> Nuevo insumo</button>}
          <button type="button" className="grades-secondary-button" disabled={invalidas} onClick={exportar}><Download size={15} /> Exportar CSV</button>
          {editable && dirty && <button type="button" className="grades-secondary-button" disabled={guardando} onClick={descartar}>Descartar y recargar</button>}
          {editable && <button type="button" className="grades-secondary-button grades-save"
            disabled={guardando || invalidas || !cambios || !!editorColumna} onClick={() => void guardar()}>
            <Save size={15} /> {guardando ? 'Guardando…' : 'Guardar borrador'}</button>}
        </div>
      </div>
      {editorColumna && <form className="cuaderno-form" onSubmit={guardarColumna}>
        <label>Nombre del insumo<input value={editorColumna.titulo} maxLength={80} autoFocus required
          onChange={event => setEditorColumna({ ...editorColumna, titulo: event.target.value })} /></label>
        {perfil === 'numerico' && <label>Tipo<select value={editorColumna.tipo}
          onChange={event => setEditorColumna({ ...editorColumna, tipo: event.target.value as TipoInsumo })}>
          {tipos.map(t => <option key={t.id} value={t.id}>{t.nombre}</option>)}
        </select></label>}
        <button type="submit" className="grades-secondary-button">Aplicar</button>
        <button type="button" className="grades-secondary-button" onClick={() => setEditorColumna(null)}>Cancelar</button>
      </form>}
      {aviso && <p className={'grades-message grades-feedback ' + aviso.tipo} role={aviso.tipo === 'error' ? 'alert' : 'status'}>{aviso.texto}</p>}
      {invalidas && <p className="grades-message grades-feedback error" role="alert">Corrige las celdas marcadas. Se aceptan hasta dos decimales.</p>}
      <div className="cuaderno-resumen">
        <span>Estudiantes <strong>{filas.length}</strong></span>
        <span>{perfil === 'elemental' ? 'Valoraciones completas' : 'Resultados completos'} <strong>{resultados.length}</strong></span>
        {promGrupo !== null && perfil === 'numerico' && <>
          <span>Promedio del grupo <strong>{notaVisible(promGrupo)}</strong></span>
          <span>Alcanzan 7,00 <strong>{alcanzan}</strong></span>
          <span>Por debajo de 7,00 <strong>{resultados.length - alcanzan}</strong></span>
        </>}
        {perfil === 'numerico' && <span>70 % formativa y 30 % sumativa · proyecto y evaluaciones con el mismo peso dentro de la sumativa.</span>}
      </div>
      {perfil === 'elemental' && <details className="cuaderno-escala">
        <summary>Ver equivalencias de referencia</summary>
        <p>La letra se obtiene del promedio de los insumos, aproximado al entero más cercano. Ejemplo: 8,60 → A−.</p>
        <p>{[...escalaElemental].reverse().map((letra, i) => `${10 - i} → ${letra}`).join('  ·  ')}</p>
      </details>}
      <div className="cuaderno-scroll" tabIndex={0} role="region" aria-label="Cuadrícula del cuaderno">
        <table ref={grid} className="cuaderno-tabla" aria-label="Insumos y calificaciones">
          <thead>
            <tr><th rowSpan={2} scope="col" className="cuaderno-fijo">Estudiante</th>
              {grupos.map(g => <th key={g.id} scope="colgroup" colSpan={g.columnas.length} className={'grupo-' + g.id}>{g.nombre}</th>)}
              <th rowSpan={2} scope="col">{perfil === 'elemental' ? 'Valoración estimada' : 'Resultado provisional'}</th></tr>
            <tr>{columnas.map(insumo => <th key={insumo.id} scope="col">
              <div className="cuaderno-columna"><span>{insumo.titulo}</span>{editable && <div>
                <button type="button" aria-label={'Editar ' + insumo.titulo} disabled={bloqueado} onClick={() => setEditorColumna(insumo)}><Pencil size={13} /></button>
                <button type="button" aria-label={'Quitar ' + insumo.titulo}
                  title={tieneNotas(insumo) ? 'Solo puedes quitar insumos sin notas guardadas' : 'Quitar insumo'}
                  disabled={bloqueado || tieneNotas(insumo)} onClick={() =>
                    setBorrador(prev => ({ ...prev, insumos: prev.insumos.filter(i => i.id !== insumo.id) }))}><X size={14} /></button>
              </div>}</div>
            </th>)}</tr>
          </thead>
          <tbody>{filas.map((fila, n) => {
            const resultado = resumen[n].resultado
            return <tr key={fila.id}>
              <th scope="row" className="cuaderno-fijo"><span>{fila.nombre}</span><small>{fila.codigo}</small></th>
              {columnas.map((insumo, c) => {
                const guardado = borrador.notas[fila.id]?.[insumo.id]
                const texto = edicion[fila.id + ':' + insumo.id] ?? (guardado === undefined ? '' : notaVisible(guardado))
                return <td key={insumo.id} className={tono(guardado, perfil)}>{editable
                  ? <input aria-label={`${insumo.titulo} de ${fila.nombre}`} inputMode="decimal" value={texto}
                    data-fila={n} data-columna={c} disabled={bloqueado || !!editorColumna} aria-invalid={leerNota(texto) === undefined}
                    onChange={e => cambiarNota(fila.id, insumo.id, e.target.value)} onBlur={() => terminarCelda(fila.id, insumo.id)}
                    onKeyDown={e => mover(e, n, c)} onPaste={e => pegar(e, n, c)} />
                  : texto || '—'}</td>
              })}
              <td className={tono(resultado ?? undefined, perfil)}><strong>{resultado === null ? 'Pendiente'
                : perfil === 'elemental' ? aLetra(resultado) : notaVisible(resultado)}</strong>
                {resultado !== null && perfil === 'elemental' && <small>{notaVisible(resultado)} / 10{resumen[n].completo ? '' : ' · parcial'}</small>}</td>
            </tr>
          })}</tbody>
          <tfoot><tr><th scope="row" className="cuaderno-fijo">Promedio por insumo</th>{columnas.map(insumo => {
            const media = promedio(filas.flatMap(fila => {
              const nota = borrador.notas[fila.id]?.[insumo.id]
              return nota === undefined ? [] : [nota]
            }))
            return <td key={insumo.id}>{media === null ? '—' : notaVisible(media)}</td>
          })}<td>{promGrupo === null || perfil === 'elemental' ? '—' : notaVisible(promGrupo)}</td></tr></tfoot>
        </table>
      </div>
    </div>
  )
}
