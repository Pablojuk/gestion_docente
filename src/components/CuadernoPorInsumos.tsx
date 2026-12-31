import { conMotivo, solicitarMotivo } from '../lib/rectificaciones'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from 'react'
import { Download, Pencil, Plus, Save, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useActualizacionVisible } from '../lib/use-actualizacion-visible'
import { resultadoComportamientoTrimestral, type ObservacionesParciales } from '../lib/comportamiento'
import { cargarProyectoInterdisciplinar, type ProyectoInterdisciplinar } from '../lib/proyecto-interdisciplinar'
import {
  aLetra, aplicarProyectoConsolidado, conNota, csvCelda, equivalenciaAcademica, equivalenciasAcademicas, escalaElemental,
  esSocioemocional, leerNota, notasAplicadas, notaVisible, pesoProyectoPredeterminado, pesoSumativa, proyectoConsolidado, promedio, promedioDelParcial, reglaDeMejora, resultadoDeFila, tipos, usaProyectoInterdisciplinar,
  type Hoja, type Insumo, type Notas, type Parcial, type Perfil, type TipoInsumo,
} from '../lib/cuaderno-insumos'
import {
  abreviaturaFrecuencia, cursosCuantitativosCompletos, frecuencias, gruposHabilidades, lecturaDelCurso, leerFrecuencia, nombreFrecuencia,
  perteneceAComportamiento, resultadoSocioemocional,
} from '../lib/cuaderno-elemental'
import { frecuenciasOvp, orientacionDelCurso, valoracionOvp } from '../lib/cuaderno-ovp'
import type { EstudianteDelCuaderno } from './RegistroCualitativo'
import { EditorMejora } from './EditorMejora'
import './cuaderno-por-insumos.css'

type Contexto = { periodo: string; trimestre: string; curso: string; paralelo: string; asignatura: string }
type HojaEditable = Hoja & { observaciones_parciales?: ObservacionesParciales }
const sinHoja: HojaEditable = { insumos: [], notas: {}, mejoras: {}, revision: 0 }
const proyectoIndividual: Insumo = { id: '@proyecto-individual', titulo: 'Proyecto interdisciplinar individual', tipo: 'proyecto' }
const esColumnaProyecto = (id: string) => id === proyectoIndividual.id || id === proyectoConsolidado.id
const comoInsumo = (item: { id: string; titulo: string }): Insumo => ({ id: item.id, titulo: item.titulo, tipo: 'aporte' })
const parciales: Parcial[] = [1, 2]
const encabezadosFormativos = ['Promedio Parcial 1', 'Promedio Parcial 2', 'Promedio formativo global']
const encabezadosTrimestrales = ['Formativa 70 %', 'Sumativa 30 %', 'Promedio trimestral', 'Cualitativo', 'Equivalencia']

function valoresTrimestrales({ ponderacion, resultado }: ReturnType<typeof resultadoDeFila>) {
  return [
    ponderacion?.formativa == null ? '' : notaVisible(ponderacion.formativa),
    ponderacion?.sumativa == null ? '' : notaVisible(ponderacion.sumativa),
    resultado === null ? '' : notaVisible(resultado),
    resultado === null ? '' : aLetra(resultado),
    resultado === null ? '' : equivalenciaAcademica(resultado)?.codigo ?? '',
  ]
}

function rubricaFija(perfil: Perfil, curso: string) {
  if (perfil === 'lectura') return lecturaDelCurso(curso)
  if (perfil === 'ovp') return orientacionDelCurso(curso)
}

function plantilla(perfil: Perfil, curso: string, dosParciales: boolean): Hoja {
  const rubrica = rubricaFija(perfil, curso)
  if (rubrica) return { ...sinHoja, insumos: rubrica.flatMap(g => g.indicadores.map(comoInsumo)) }
  if (esSocioemocional(perfil)) return sinHoja
  const insumos: Insumo[] = [{ id: 'aporte-1', titulo: 'Aporte 1', tipo: 'aporte', ...(dosParciales && { parcial: 1 }) }]
  if (perfil === 'numerico') insumos.push(
    { id: 'proyecto-1', titulo: 'Proyecto 1', tipo: 'proyecto' },
    { id: 'evaluacion-1', titulo: 'Evaluación 1', tipo: 'evaluacion' },
  )
  return { ...sinHoja, insumos }
}

const tono = (n: number | undefined, perfil: Perfil) => n === undefined ? ''
  : ((esSocioemocional(perfil) || perfil === 'ovp') ? n >= 400 : perfil === 'numerico' ? n >= 900 : n >= 650) ? 'marca-alta'
    : ((esSocioemocional(perfil) || perfil === 'ovp') ? n >= 300 : perfil === 'numerico' ? n >= 700 : n >= 450) ? 'marca-media' : 'marca-baja'

export function CuadernoPorInsumos({ contexto, perfil, estudiantes, editable, onDraftChange, abrirCivica, pesoProyecto, dosParciales = false, parcialesSocioemocionales, auditoriaAdministrativa = false }: {
  auditoriaAdministrativa?: boolean
  contexto: Contexto; perfil: Perfil; estudiantes: EstudianteDelCuaderno[];
  parcialesSocioemocionales?: { activo: Parcial; seleccionar: (parcial: Parcial) => void };
  editable: boolean; pesoProyecto: number | null; dosParciales?: boolean; onDraftChange: (dirty: boolean) => void; abrirCivica: () => void
}) {
  const { periodo, trimestre, curso, paralelo, asignatura } = contexto
  const [base, setBase] = useState<HojaEditable>(sinHoja)
  const [borrador, setBorrador] = useState<HojaEditable>(sinHoja)
  const [edicion, setEdicion] = useState<Record<string, string>>({})
  const [carga, setCarga] = useState<'cargando' | 'lista' | 'error'>('cargando')
  const [guardando, setGuardando] = useState(false)
  const [version, setVersion] = useState(0)
  const [proyecto, setProyecto] = useState<ProyectoInterdisciplinar | null>(null)
  const [errorProyecto, setErrorProyecto] = useState(false)
  const solicitudProyecto = useRef<AbortController | null>(null)
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null)
  const [editorColumna, setEditorColumna] = useState<Insumo | null>(null)
  const [seleccion, setSeleccion] = useState<string[] | null>(null)
  const [editorMejora, setEditorMejora] = useState<{ estudiante: string; matricula: string; insumo: Insumo; nota: number } | null>(null)
  const [parcialActivo, setParcialActivo] = useState<Parcial>(1)
  const [trimestral, setTrimestral] = useState(false)
  const scroll = useRef<HTMLDivElement>(null)
  const desplazamientos = useRef<Partial<Record<Parcial, { left: number; top: number }>>>({})
  const grid = useRef<HTMLTableElement>(null)
  const filas = estudiantes.flatMap(e => e.matriculas.slice(0, 1).map(m => ({ id: m.id_matricula, nombre: e.apellidos + ', ' + e.nombres, codigo: e.codigo })))
  const socioemocional = esSocioemocional(perfil)
  const ovp = perfil === 'ovp'
  const porFrecuencia = socioemocional || ovp
  const rubrica = rubricaFija(perfil, curso)
  const comportamiento = perfil === 'comportamiento'
  const parcialSocioemocional = parcialesSocioemocionales?.activo
  const tieneParcialesSocioemocionales = parcialSocioemocional !== undefined
  const vistaTrimestral = tieneParcialesSocioemocionales && comportamiento && trimestral
  const notasDeVista = (hoja: HojaEditable) => parcialSocioemocional
    ? hoja.observaciones_parciales?.[parcialSocioemocional] ?? {} : hoja.notas
  const notasVisibles = notasDeVista(borrador)
  const conNotasDeVista = (hoja: HojaEditable, notas: Notas) => parcialSocioemocional
    ? { ...hoja, observaciones_parciales: { ...hoja.observaciones_parciales, [parcialSocioemocional]: notas } }
    : { ...hoja, notas }
  const editableInsumos = perfil === 'elemental' || perfil === 'numerico'
  const mostrarPromedio = perfil === 'elemental' || perfil === 'lectura'
  const resumenCuantitativo = perfil === 'numerico' && cursosCuantitativosCompletos.has(curso)
  const proyectoPorCurso = usaProyectoInterdisciplinar(curso, asignatura)
  const pesoAplicado = resumenCuantitativo ? pesoProyecto : null
  const pesoVisible = pesoAplicado ?? (proyectoPorCurso ? pesoProyectoPredeterminado : null)
  const nombreDelGrupo = (grupo: { id: string; nombre: string }) => {
    if (pesoVisible === null) return grupo.nombre
    if (grupo.id === 'proyecto') return `${grupo.nombre} · ${pesoVisible} %`
    if (grupo.id === 'evaluacion') return `${grupo.nombre} · ${pesoSumativa - pesoVisible} %`
    return grupo.nombre
  }
  const todosLosGrupos = (socioemocional ? gruposHabilidades.map(g => ({
    id: g.id, nombre: g.nombre, columnas: g.habilidades
      .filter(h => (!comportamiento || perteneceAComportamiento(h.id)) && borrador.insumos.some(i => i.id === h.id))
      .map(comoInsumo),
  })) : rubrica ? rubrica.map(g => ({ ...g, columnas: g.indicadores.map(comoInsumo) }))
    : tipos.flatMap(tipo => proyectoPorCurso && tipo.id === 'proyecto'
      ? [{ id: 'proyecto-individual', nombre: 'Registro por asignatura', columnas: [proyectoIndividual] },
        { ...tipo, columnas: [proyectoConsolidado] }]
      : [{ ...tipo, columnas: borrador.insumos.filter(i => i.tipo === tipo.id) }]))
    .filter(grupo => grupo.columnas.length > 0)
  const grupos = dosParciales ? todosLosGrupos.flatMap(g => {
    if (g.id !== 'aporte') return [g]
    const columnas = g.columnas.filter(i => i.parcial === parcialActivo)
    return columnas.length ? [{ ...g, nombre: `Aportes formativos · Parcial ${parcialActivo}`, columnas }] : []
  }) : todosLosGrupos
  const columnas = grupos.flatMap(grupo => grupo.columnas)
  const columnasExportables = vistaTrimestral ? parciales.flatMap(parcial => columnas.map(i => ({ ...i, parcial })))
    : todosLosGrupos.flatMap(g => dosParciales && g.id === 'aporte'
      ? parciales.flatMap(parcial => g.columnas.filter(i => i.parcial === parcial)) : g.columnas)
  const invalidas = Object.values(edicion).some(valor => leerNota(valor) === undefined)
  const cambios = JSON.stringify(base) !== JSON.stringify(borrador)
  const dirty = cambios || invalidas || editorColumna !== null || seleccion !== null || editorMejora !== null
  const cierreSeleccionValido = seleccion !== null && gruposHabilidades.every(g =>
    g.habilidades.filter(h => seleccion.includes(h.id)).length === g.cupo)
  const nombreResultado = comportamiento ? 'Descripción cualitativa' : perfil === 'numerico' ? 'Resultado provisional' : ovp ? 'Valoración cualitativa' : 'Valoración estimada'
  const mostrarResultado = (valor: number) => socioemocional ? resultadoSocioemocional(valor, comportamiento)
    : ovp ? valoracionOvp(valor) : mostrarPromedio ? aLetra(valor) : notaVisible(valor)

  useEffect(() => {
    onDraftChange(dirty)
    return () => { onDraftChange(false) }
  }, [dirty, onDraftChange])

  useLayoutEffect(() => {
    const posicion = desplazamientos.current[parcialActivo]
    if (dosParciales && posicion) scroll.current?.scrollTo(posicion)
  }, [dosParciales, parcialActivo])

  function cambiarParcial(parcial: Parcial) {
    if (scroll.current) {
      const { scrollLeft: left, scrollTop: top } = scroll.current
      desplazamientos.current[parcialActivo] = { left, top }
      desplazamientos.current[parcial] ??= { left: 0, top }
    }
    setParcialActivo(parcial)
  }

  const leerHoja = useCallback(async (signal: AbortSignal) => {
    if (!supabase) throw new Error('Conexión sin configurar.')
    const campos = 'insumos,notas,mejoras,revision' + (proyectoPorCurso ? ',proyecto_individual' : '')
      + (dosParciales ? ',parciales_formativos' : '') + (tieneParcialesSocioemocionales ? ',observaciones_parciales' : '')
    const { data, error } = await supabase.from('cuadernos_por_insumos').select(campos)
      .eq('periodo_id', periodo).eq('trimestre_id', trimestre).eq('curso_id', curso)
      .eq('paralelo_id', paralelo).eq('asignatura_id', asignatura).abortSignal(signal).maybeSingle()
      .overrideTypes<HojaEditable & { parciales_formativos?: Record<string, Parcial> }, { merge: false }>()
    if (error) throw error
    if (!data) return editable || rubricaFija(perfil, curso) ? plantilla(perfil, curso, dosParciales) : sinHoja
    const { parciales_formativos, ...guardada } = data
    if (dosParciales && guardada.insumos.some(i => i.tipo === 'aporte'
        && parciales_formativos?.[i.id] !== 1 && parciales_formativos?.[i.id] !== 2)) throw new Error('El parcial guardado no es válido.')
    return { ...guardada, mejoras: guardada.mejoras ?? {},
      insumos: dosParciales ? guardada.insumos.map(i => i.tipo === 'aporte'
        ? { ...i, parcial: parciales_formativos?.[i.id] } : i) : guardada.insumos }
  }, [periodo, trimestre, curso, paralelo, asignatura, perfil, editable, proyectoPorCurso, dosParciales, tieneParcialesSocioemocionales])

  useEffect(() => {
    const solicitud = new AbortController()
    setCarga('cargando')
    void leerHoja(solicitud.signal).then(hoja => {
      if (solicitud.signal.aborted) return
      setBase(hoja); setBorrador(hoja); setCarga('lista')
    }, () => { if (!solicitud.signal.aborted) setCarga('error') })
    return () => solicitud.abort()
  }, [leerHoja, version])

  const ocupado = dirty || guardando || carga !== 'lista'
  const estadoActual = useRef({ ocupado, revision: base.revision })
  useLayoutEffect(() => { estadoActual.current = { ocupado, revision: base.revision } }, [ocupado, base.revision])
  useActualizacionVisible(JSON.stringify(contexto), !ocupado, async signal => {
    if (!supabase || grid.current?.contains(document.activeElement) && document.activeElement?.matches('input, select')) return
    const revision = estadoActual.current.revision
    const { data, error } = await supabase.from('cuadernos_por_insumos').select('revision')
      .eq('periodo_id', periodo).eq('trimestre_id', trimestre).eq('curso_id', curso)
      .eq('paralelo_id', paralelo).eq('asignatura_id', asignatura).abortSignal(signal).maybeSingle()
    if (error || signal.aborted || (data?.revision ?? 0) === revision) return
    const hoja = await leerHoja(signal)
    if (signal.aborted || estadoActual.current.ocupado || estadoActual.current.revision !== revision) return
    setBase(hoja); setBorrador(hoja); setEdicion({})
    actualizarProyecto()
  }, 20_000)

  const aplicadas = useMemo(() => Object.fromEntries(Object.entries(notasVisibles).map(([id, notas]) => [
    id, resumenCuantitativo ? notasAplicadas(borrador.insumos, notas, borrador.mejoras[id] ?? {}) : notas,
  ])), [borrador.insumos, borrador.mejoras, notasVisibles, resumenCuantitativo])
  function actualizarProyecto() {
    if (!proyectoPorCurso) return
    solicitudProyecto.current?.abort()
    const solicitud = new AbortController()
    solicitudProyecto.current = solicitud
    setErrorProyecto(false)
    void cargarProyectoInterdisciplinar(periodo, trimestre, curso, paralelo, asignatura, solicitud.signal).then(datos => {
      if (!solicitud.signal.aborted) setProyecto(datos)
    }, () => { if (!solicitud.signal.aborted) setErrorProyecto(true) })
  }

  useEffect(() => {
    if (!proyectoPorCurso) return
    actualizarProyecto()
    window.addEventListener('focus', actualizarProyecto)
    return () => {
      window.removeEventListener('focus', actualizarProyecto)
      solicitudProyecto.current?.abort()
    }
  }, [periodo, trimestre, curso, paralelo, asignatura, proyectoPorCurso, version])

  const pendientes = proyecto?.asignaturas.filter(materia => materia.pendientes > 0) ?? []
  const notaProyecto = (matricula: string) => proyecto?.estudiantes[matricula]?.nota ?? promedio(
    borrador.insumos.flatMap(i => {
      const nota = aplicadas[matricula]?.[i.id]
      return i.tipo === 'proyecto' && nota !== undefined ? [nota] : []
    }),
  ) ?? undefined
  const resumen = filas.map(fila => {
    if (vistaTrimestral) return resultadoComportamientoTrimestral(base.insumos, base.observaciones_parciales, fila.id)
    const efectiva = aplicarProyectoConsolidado(borrador.insumos, aplicadas[fila.id] ?? {}, pesoAplicado,
      proyecto?.estudiantes[fila.id]?.nota)
    return resultadoDeFila(perfil, efectiva.insumos, efectiva.notas, efectiva.peso)
  })
  const resumenFormativo = dosParciales ? filas.map((fila, n) => [
    ...parciales.map(p => promedioDelParcial(borrador.insumos, aplicadas[fila.id] ?? {}, p)),
    resumen[n].promAportes,
  ].map(nota => nota === null ? '' : notaVisible(nota))) : []
  const resultados = resumen.flatMap(r => r.completo && r.resultado !== null ? [r.resultado] : [])
  const promGrupo = promedio(resultados)
  const alcanzan = resultados.filter(nota => nota >= 700).length

  function cambiarNota(id: string, columna: string, texto: string) {
    const valor = leerNota(texto)
    setEdicion(prev => ({ ...prev, [id + ':' + columna]: texto }))
    if (valor !== undefined) cambiarValor(id, columna, valor)
  }

  function cambiarValor(id: string, columna: string, valor: number | null) {
    setBorrador(prev => {
      if (columna !== proyectoIndividual.id) return conNotasDeVista(prev, conNota(notasDeVista(prev), id, columna, valor))
      const notas = { ...prev.proyecto_individual }
      if (valor === null) delete notas[id]
      else notas[id] = valor
      return { ...prev, proyecto_individual: notas }
    })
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
    let columnaDestino = columna + Number(derecha) - Number(izquierda)
    if (columnas[columnaDestino]?.id === proyectoConsolidado.id) columnaDestino += derecha ? 1 : -1
    const destino = grid.current?.querySelector<HTMLInputElement>(
      `[data-fila="${fila + Number(haciaAbajo) - Number(haciaArriba)}"][data-columna="${columnaDestino}"]`,
    )
    if (destino) { event.preventDefault(); destino.focus(); destino.select() }
  }

  function pegar(event: ClipboardEvent<HTMLInputElement | HTMLSelectElement>, fila: number, columna: number) {
    event.preventDefault()
    const parsear = socioemocional ? leerFrecuencia : leerNota
    const texto = event.clipboardData.getData('text').replace(/\r\n?/g, '\n').replace(/\n$/, '')
    const celdas = texto.split('\n').flatMap((linea, f) => linea.split('\t').map((valor, c) => ({
      id: filas[fila + f]?.id, columna: columnas[columna + c]?.id, valor: parsear(valor),
    })))
    if (celdas.some(c => !c.id || !c.columna || c.valor === undefined)) {
      setAviso({ tipo: 'error', texto: socioemocional
        ? 'Revisa que el bloque quepa en la tabla y contenga frecuencias válidas o celdas vacías.'
        : 'Revisa que el bloque quepa en la tabla y contenga notas de 1,00 a 10,00 o celdas vacías.' })
      return
    }
    if (dosParciales && columnas[columna]?.tipo === 'aporte'
        && celdas.some(c => !columnas.some(i => i.id === c.columna && i.tipo === 'aporte'))) {
      setAviso({ tipo: 'error', texto: 'El bloque debe caber en las actividades del parcial abierto.' })
      return
    }
    if (celdas.some(c => c.columna === proyectoConsolidado.id)) {
      setAviso({ tipo: 'error', texto: 'Pega el bloque en las columnas editables. El promedio del curso se calcula automáticamente.' })
      return
    }
    if (celdas.some(c => c.id && c.columna && borrador.mejoras[c.id]?.[c.columna] !== undefined)) {
      setAviso({ tipo: 'error', texto: 'Quita primero la mejora si necesitas cambiar su nota original.' })
      return
    }
    setBorrador(prev => {
      let notas = notasDeVista(prev)
      let individuales = prev.proyecto_individual
      for (const celda of celdas) {
        if (!celda.id || !celda.columna || celda.valor === undefined) continue
        if (celda.columna !== proyectoIndividual.id) {
          notas = conNota(notas, celda.id, celda.columna, celda.valor)
          continue
        }
        if (individuales === prev.proyecto_individual) individuales = { ...individuales }
        if (individuales && celda.valor === null) delete individuales[celda.id]
        else if (individuales && celda.valor !== null) individuales[celda.id] = celda.valor
      }
      return { ...conNotasDeVista(prev, notas), proyecto_individual: individuales }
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
    const { parcial, ...columna } = editorColumna
    const insumo = { ...columna, titulo: columna.titulo.trim(),
      ...(dosParciales && columna.tipo === 'aporte' && { parcial: parcial ?? parcialActivo }) }
    setBorrador(prev => ({ ...prev, insumos: prev.insumos.some(i => i.id === insumo.id)
      ? prev.insumos.map(i => i.id === insumo.id ? insumo : i) : [...prev.insumos, insumo] }))
    setEditorColumna(null)
    setAviso(null)
  }

  function tieneNotas(insumo: Insumo) {
    return [base, borrador].some(hoja => [hoja.notas, ...Object.values(hoja.observaciones_parciales ?? {})]
      .some(notas => Object.values(notas).some(fila => fila[insumo.id] !== undefined)))
      || Object.keys(edicion).some(clave => clave.endsWith(':' + insumo.id))
  }

  function descartar() {
    setEdicion({}); setAviso(null); setEditorColumna(null); setSeleccion(null); setEditorMejora(null); setVersion(v => v + 1)
  }

  async function guardar() {
    if (!supabase || !editable || guardando || invalidas || !cambios || editorColumna || seleccion || editorMejora) return
    const motivo = solicitarMotivo(auditoriaAdministrativa && base.revision > 0)
    if (motivo === null) return
    setGuardando(true)
    setAviso(null)
    try {
      const argumentos = {
        p_periodo: periodo, p_trimestre: trimestre, p_curso: curso, p_paralelo: paralelo, p_asignatura: asignatura,
        p_revision: base.revision, p_insumos: borrador.insumos, p_notas: borrador.notas,
      }
      const { data, error } = await conMotivo(tieneParcialesSocioemocionales
        ? supabase.rpc('guardar_cuaderno_socioemocional_costa', {
          p_periodo: periodo, p_trimestre: trimestre, p_curso: curso, p_paralelo: paralelo,
          p_revision: base.revision, p_insumos: borrador.insumos, p_observaciones: borrador.observaciones_parciales ?? {},
        }) : dosParciales
        ? supabase.rpc('guardar_cuaderno_costa_2027', {
          ...argumentos, p_mejoras: borrador.mejoras, p_proyecto_individual: borrador.proyecto_individual ?? {},
        }) : proyectoPorCurso
        ? supabase.rpc('guardar_cuaderno_con_proyecto', {
          ...argumentos, p_mejoras: borrador.mejoras, p_proyecto_individual: borrador.proyecto_individual ?? {},
        }) : resumenCuantitativo
          ? supabase.rpc('guardar_cuaderno_con_mejoras', { ...argumentos, p_mejoras: borrador.mejoras })
          : supabase.rpc('guardar_cuaderno_por_insumos', argumentos), motivo)
      if (error || data !== base.revision + 1) {
        setAviso({ tipo: 'error', texto: error?.code === '40001' || error?.code === 'PT409'
          ? 'Otro docente guardó cambios. Usa Descartar y recargar para ver la versión nueva.'
          : error && ['P0001', '22023'].includes(error.code) ? error.message
            : 'No se pudo guardar. Revisa la conexión y confirma que las matrículas sigan activas.' })
        return
      }
      const guardado = { ...borrador, revision: data }
      setBase(guardado); setBorrador(guardado); setEdicion({})
      setAviso({ tipo: 'ok', texto: 'Borrador guardado.' })
      actualizarProyecto()
    } catch {
      setAviso({ tipo: 'error', texto: 'No se pudo confirmar el guardado.' })
    } finally {
      setGuardando(false)
    }
  }

  function exportar() {
    const titulo = (i: Insumo) => i.parcial ? `Parcial ${i.parcial} · ${i.titulo}` : i.titulo
    const columnasConMejora = columnasExportables.filter(i => filas.some(fila => borrador.mejoras[fila.id]?.[i.id] !== undefined))
    const lineas = [['Estudiante', 'Código', ...columnasExportables.map(titulo),
      ...columnasConMejora.flatMap(i => ['Nota adicional · ' + titulo(i), 'Nota aplicada · ' + titulo(i)]),
      ...(dosParciales ? encabezadosFormativos : []),
      ...(resumenCuantitativo ? encabezadosTrimestrales : [nombreResultado])],
      ...filas.map((fila, pos) => {
        const valor = resumen[pos].resultado
        return [fila.nombre, fila.codigo, ...columnasExportables.map(i => {
          const nota = i.id === proyectoIndividual.id ? borrador.proyecto_individual?.[fila.id]
            : i.id === proyectoConsolidado.id ? notaProyecto(fila.id)
              : vistaTrimestral && i.parcial ? base.observaciones_parciales?.[i.parcial]?.[fila.id]?.[i.id]
                : notasVisibles[fila.id]?.[i.id]
          return nota === undefined ? '' : ovp ? nombreFrecuencia(nota) : socioemocional ? abreviaturaFrecuencia(nota) : notaVisible(nota)
        }), ...columnasConMejora.flatMap(i => {
          const adicional = borrador.mejoras[fila.id]?.[i.id]
          return adicional === undefined ? ['', ''] : [notaVisible(adicional), notaVisible(aplicadas[fila.id][i.id])]
        }), ...(resumenFormativo[pos] ?? []), ...(resumenCuantitativo ? valoresTrimestrales(resumen[pos]) : [valor === null ? (vistaTrimestral ? 'Pendiente' : '') : mostrarResultado(valor) ?? ''])]
      })]
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob(['\uFEFF', lineas.map(l => l.map(csvCelda).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }))
    const sufijo = vistaTrimestral ? '-Trimestral' : parcialSocioemocional ? '-Parcial-' + parcialSocioemocional : ''
    link.download = 'Calificaciones-' + curso + '-' + (comportamiento ? 'Comportamiento' : asignatura) + '-' + trimestre + sufijo + '.csv'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }

  if (carga === 'cargando') return <p className="grades-message" role="status">Cargando insumos del trimestre…</p>
  if (carga === 'error') return <div className="grades-message" role="alert">
    <p>No se pudo cargar el cuaderno por insumos.</p>
    <button type="button" className="grades-secondary-button" onClick={descartar}>Reintentar</button>
  </div>
  const bloqueado = !editable || guardando
  const reglaEditada = editorMejora && reglaDeMejora(editorMejora.insumo.tipo, editorMejora.nota)
  return (
    <div className="cuaderno">
      {editorMejora && reglaEditada && <EditorMejora {...reglaEditada}
        actividad={editorMejora.insumo.titulo} estudiante={editorMejora.estudiante} base={editorMejora.nota}
        anterior={borrador.mejoras[editorMejora.matricula]?.[editorMejora.insumo.id]}
        onAplicar={valor => {
          setBorrador(prev => ({ ...prev, mejoras: conNota(prev.mejoras, editorMejora.matricula, editorMejora.insumo.id, valor) }))
          setAviso(null)
        }} onCerrar={() => setEditorMejora(null)} />}
      <div className="cuaderno-barra">
        <div><strong>{comportamiento ? 'Evaluación del comportamiento' : perfil === 'civica' ? 'Observación de habilidades'
          : ovp ? 'Registro trimestral de OVP' : perfil === 'lectura' ? 'Registro por indicadores de lectura' : perfil === 'elemental' ? 'Registro por insumos' : 'Borrador trimestral'}</strong>
          <p>{vistaTrimestral ? 'La descripción se calcula con las observaciones guardadas de ambos parciales.' : !editable ? 'Consulta las valoraciones guardadas.' : ovp ? 'Completa los cinco indicadores para obtener la valoración del trimestre.'
            : socioemocional ? 'Elige una observación en cada casilla.'
            : 'Ingresa notas de 1 a 10. Usa Enter, flechas o pega un rango desde Excel.'}</p></div>
        <div className="cuaderno-acciones">
          {editable && editableInsumos && <button type="button" className="grades-secondary-button" disabled={guardando || borrador.insumos.length >= 40}
            onClick={() => setEditorColumna({ id: crypto.randomUUID(), titulo: '', tipo: 'aporte',
              ...(dosParciales && { parcial: parcialActivo }) })}><Plus size={16} /> Nuevo insumo</button>}
          {editable && perfil === 'civica' && <button type="button" className="grades-secondary-button"
            disabled={guardando || seleccion !== null || invalidas} onClick={() => setSeleccion(gruposHabilidades
              .flatMap(g => g.habilidades).filter(h => h.obligatoria || borrador.insumos.some(i => i.id === h.id)).map(h => h.id))}>
            <Pencil size={15} /> Elegir habilidades</button>}
          {comportamiento && <button type="button" className="grades-secondary-button" disabled={dirty}
            onClick={abrirCivica}>Ir a la selección de Cívica</button>}
          <button type="button" className="grades-secondary-button" disabled={invalidas || !columnasExportables.length} onClick={exportar}>
            <Download size={15} /> Exportar CSV</button>
          {editable && dirty && <button type="button" className="grades-secondary-button" disabled={guardando} onClick={descartar}>Descartar y recargar</button>}
          {editable && <button type="button" className="grades-secondary-button grades-save"
            disabled={guardando || invalidas || !cambios || !!editorColumna || seleccion !== null || editorMejora !== null} onClick={() => void guardar()}>
            <Save size={15} /> {guardando ? 'Guardando…' : 'Guardar borrador'}</button>}
        </div>
      </div>
      {seleccion && <form className="cuaderno-seleccion" onSubmit={event => {
        event.preventDefault()
        if (!cierreSeleccionValido) return
        const insumos = gruposHabilidades.flatMap(g => g.habilidades.filter(h => seleccion.includes(h.id)).map(comoInsumo))
        setBorrador(prev => ({ ...prev, insumos }))
        setSeleccion(null)
        setAviso(null)
      }}>
        <p>Selecciona las nueve habilidades acordadas por la institución. Las cuatro obligatorias ya están marcadas.</p>
        <div className="cuaderno-categorias">
          {gruposHabilidades.map(grupo => {
            const elegidas = grupo.habilidades.filter(h => seleccion.includes(h.id)).length
            return <fieldset key={grupo.id}>
              <legend>{grupo.nombre} · {elegidas}/{grupo.cupo}</legend>
              {grupo.habilidades.map(h => {
                const marcada = seleccion.includes(h.id)
                const registrada = tieneNotas(comoInsumo(h))
                return <label key={h.id}><input type="checkbox" checked={marcada}
                  disabled={h.obligatoria || registrada || (!marcada && elegidas >= grupo.cupo)}
                  onChange={e => setSeleccion(e.target.checked ? [...seleccion, h.id] : seleccion.filter(id => id !== h.id))} />
                  <span>{h.titulo}{h.obligatoria ? ' (obligatoria)' : registrada ? ' (con observaciones)' : ''}</span></label>
              })}
            </fieldset>
          })}
        </div>
        <div className="cuaderno-acciones">
          <button type="submit" className="grades-secondary-button grades-save" disabled={!cierreSeleccionValido}>Aplicar selección</button>
          <button type="button" className="grades-secondary-button" onClick={() => setSeleccion(null)}>Cancelar</button>
        </div>
      </form>}
      {editorColumna && <form className="cuaderno-form" onSubmit={guardarColumna}>
        <label>Nombre del insumo<input value={editorColumna.titulo} maxLength={80} autoFocus required
          onChange={event => setEditorColumna({ ...editorColumna, titulo: event.target.value })} /></label>
        {perfil === 'numerico' && <label>Tipo<select value={editorColumna.tipo}
          disabled={[base.mejoras, borrador.mejoras].some(mejoras => Object.values(mejoras).some(fila => fila[editorColumna.id] !== undefined))}
          onChange={event => setEditorColumna({ ...editorColumna, tipo: event.target.value as TipoInsumo })}>
          {tipos.filter(t => !proyectoPorCurso || t.id !== 'proyecto').map(t => <option key={t.id} value={t.id}>{t.nombre}</option>)}
        </select></label>}
        <button type="submit" className="grades-secondary-button">Aplicar</button>
        <button type="button" className="grades-secondary-button" onClick={() => setEditorColumna(null)}>Cancelar</button>
      </form>}
      {aviso && <p className={'grades-message grades-feedback ' + aviso.tipo} role={aviso.tipo === 'error' ? 'alert' : 'status'}>{aviso.texto}</p>}
      {invalidas && <p className="grades-message grades-feedback error" role="alert">Corrige las celdas marcadas. Se aceptan hasta dos decimales.</p>}
      <div className="cuaderno-resumen">
        <span>Estudiantes <strong>{filas.length}</strong></span>
        <span>{perfil === 'numerico' ? 'Resultados calculados' : 'Valoraciones completas'} <strong>{resultados.length}</strong></span>
        {promGrupo !== null && perfil === 'numerico' && <>
          <span>Promedio del grupo <strong>{notaVisible(promGrupo)}</strong></span>
          <span>Alcanzan 7,00 <strong>{alcanzan}</strong></span>
          <span>Por debajo de 7,00 <strong>{resultados.length - alcanzan}</strong></span>
        </>}
        {perfil === 'numerico' && <span>70 % formativa y 30 % sumativa · {pesoVisible === null
          ? 'Promedio de todos los insumos sumativos'
          : `Proyecto ${pesoVisible} % · Evaluaciones ${pesoSumativa - pesoVisible} %`}.</span>}
      </div>
      {proyectoPorCurso && <div className="cuaderno-proyecto-estado">
        <p>Registra la nota de tu asignatura en «Proyecto interdisciplinar individual». El promedio del curso se actualiza con las notas guardadas.</p>
        <button type="button" className="grades-secondary-button" disabled={guardando} onClick={actualizarProyecto}>Actualizar proyecto</button>
        {errorProyecto ? <p role="alert">No se pudo actualizar el promedio del proyecto. Vuelve a intentarlo.</p>
          : !proyecto ? <p role="status">Consultando entregas de proyecto…</p>
          : pendientes.length > 0 ? <details open={!Object.keys(proyecto.estudiantes).length}>
            <summary>Proyecto pendiente en {pendientes.length} {pendientes.length === 1 ? 'asignatura' : 'asignaturas'}</summary>
            <ul>{pendientes.map(m => <li key={m.id}>{m.nombre} · {m.pendientes} {m.pendientes === 1 ? 'nota pendiente' : 'notas pendientes'}</li>)}</ul>
          </details> : proyecto.asignaturas.length > 0 && <p role="status">Todas las asignaturas participantes entregaron las notas del proyecto.</p>}
      </div>}
      {mostrarPromedio && <details className="cuaderno-escala">
        <summary>Ver equivalencias de referencia</summary>
        <p>La letra se obtiene del promedio de los insumos, aproximado al entero más cercano. Ejemplo: 8,60 → A−.</p>
        <p>{[...escalaElemental].reverse().map((letra, i) => `${10 - i} → ${letra}`).join('  ·  ')}</p>
      </details>}
      {resumenCuantitativo && <details className="cuaderno-escala">
        <summary>Ver ponderación y equivalencias</summary>
        <p>Formativa aporta hasta 7 puntos y sumativa hasta 3. La nota trimestral se trunca a dos decimales después de sumar ambos aportes con toda su precisión.</p>
        {proyectoPorCurso ? <p>El proyecto usa el promedio de las notas guardadas por las asignaturas del curso.</p>
          : pesoAplicado !== null && <p>Se promedian los insumos de proyecto y las evaluaciones por separado.</p>}
        <p>Cualitativo indica la letra correspondiente al entero más cercano. Ejemplo: 8,09 → B+.</p>
        {equivalenciasAcademicas.map(e => <p key={e.codigo}><strong>{e.codigo}</strong> · {e.descripcion} ({e.rango})</p>)}
      </details>}
      {comportamiento && <p className="grades-message">Usa las tres habilidades sociales elegidas en Cívica y la emocional. Las observaciones que guardes aquí también aparecerán en Cívica.</p>}
      {parcialesSocioemocionales && <div className="cuaderno-trimestres" role="group" aria-label={comportamiento ? 'Parciales de Comportamiento' : 'Parciales de Cívica'}>
        {parciales.map(parcial => <button key={parcial} type="button" className="grades-secondary-button"
          aria-pressed={!vistaTrimestral && parcialSocioemocional === parcial} disabled={guardando || seleccion !== null}
          onClick={() => { parcialesSocioemocionales.seleccionar(parcial); setTrimestral(false) }}>Parcial {parcial}</button>)}
        {comportamiento && <button type="button" className="grades-secondary-button"
          aria-pressed={vistaTrimestral} disabled={guardando} onClick={() => setTrimestral(true)}>Trimestral</button>}
      </div>}
      {dosParciales && <div className="cuaderno-trimestres" role="group" aria-label="Parciales de aportes formativos">
        {parciales.map(parcial => <button key={parcial} type="button" className="grades-secondary-button"
          aria-pressed={parcialActivo === parcial} disabled={!!editorColumna || !!editorMejora}
          onClick={() => cambiarParcial(parcial)}>Parcial {parcial}</button>)}
      </div>}
      {dosParciales && !columnas.some(i => i.tipo === 'aporte')
        && <p className="grades-message">Este parcial aún no tiene aportes formativos.</p>}
      {!dosParciales && columnas.length === 0 ? <p className="grades-message">{comportamiento
        ? 'Para comenzar, aplica y guarda las nueve habilidades en Cívica.'
        : 'Elige las nueve habilidades de este trimestre para abrir la cuadrícula.'}</p>
        : <div ref={scroll} className="cuaderno-scroll" tabIndex={0} role="region" aria-label="Cuadrícula del cuaderno">
        <table ref={grid} className="cuaderno-tabla cuaderno-numerado" aria-label="Insumos y calificaciones">
          <thead>
            <tr><th rowSpan={2} scope="col" className="cuaderno-numero">N.º</th>
              <th rowSpan={2} scope="col" className="cuaderno-fijo">Estudiante</th>
              {grupos.map(g => <th key={g.id} scope="colgroup" colSpan={g.columnas.length} className={'grupo-' + g.id}>{nombreDelGrupo(g)}</th>)}
              {dosParciales && <th scope="colgroup" colSpan={encabezadosFormativos.length} className="grupo-aporte">Resumen formativo</th>}
              {resumenCuantitativo ? <th scope="colgroup" colSpan={encabezadosTrimestrales.length}>Resumen trimestral</th>
                : <th rowSpan={2} scope="col" className={comportamiento ? 'cuaderno-descripcion' : undefined}>{nombreResultado}</th>}</tr>
            <tr>{columnas.map(insumo => <th key={insumo.id} scope="col">
              <div className="cuaderno-columna"><span>{insumo.titulo}</span>{editable && editableInsumos && !esColumnaProyecto(insumo.id) && <div>
                <button type="button" aria-label={'Editar ' + insumo.titulo} disabled={bloqueado} onClick={() => setEditorColumna(insumo)}><Pencil size={13} /></button>
                {insumo.tipo === 'aporte' && <button type="button" aria-label={'Quitar ' + insumo.titulo}
                  title={tieneNotas(insumo) ? 'Solo puedes quitar insumos sin notas guardadas' : 'Quitar insumo'}
                  disabled={bloqueado || tieneNotas(insumo)} onClick={() =>
                    setBorrador(prev => ({ ...prev, insumos: prev.insumos.filter(i => i.id !== insumo.id) }))}><X size={14} /></button>}
              </div>}</div>
            </th>)}{dosParciales && encabezadosFormativos.map(nombre =>
              <th key={nombre} scope="col" className="cuaderno-resultado">{nombre}</th>)}
              {resumenCuantitativo && encabezadosTrimestrales.map(nombre => <th key={nombre} scope="col" className="cuaderno-resultado">{nombre}</th>)}</tr>
          </thead>
          <tbody>{filas.map((fila, n) => {
            const resultado = resumen[n].resultado
            return <tr key={fila.id}>
              <td className="cuaderno-numero">{n + 1}</td>
              <th scope="row" className="cuaderno-fijo"><span>{fila.nombre}</span><small>{fila.codigo}</small></th>
              {columnas.map((insumo, c) => {
                if (insumo.id === proyectoConsolidado.id) {
                  const nota = notaProyecto(fila.id)
                  const entrega = proyecto?.estudiantes[fila.id]
                  return <td key={insumo.id} className={tono(nota, perfil)}>
                    <strong>{nota === undefined ? '—' : notaVisible(nota)}</strong>
                    {entrega ? <small>{entrega.entregadas}/{proyecto?.asignaturas.length} materias</small>
                      : nota !== undefined && <small>Proyecto histórico</small>}
                  </td>
                }
                const individual = insumo.id === proyectoIndividual.id
                const guardado = individual ? borrador.proyecto_individual?.[fila.id] : notasVisibles[fila.id]?.[insumo.id]
                const etiqueta = `${insumo.titulo} de ${fila.nombre}`
                if (vistaTrimestral) return <td key={insumo.id}>
                  {parciales.map(parcial => {
                    const valor = base.observaciones_parciales?.[parcial]?.[fila.id]?.[insumo.id]
                    return <small key={parcial}>Parcial {parcial} · {valor === undefined ? '—' : nombreFrecuencia(valor)}</small>
                  })}
                </td>
                if (porFrecuencia) return <td key={insumo.id} className={tono(guardado, perfil)}>{editable
                  ? <select className="cuaderno-frecuencia" aria-label={etiqueta} value={guardado ?? ''}
                    disabled={bloqueado || seleccion !== null} onPaste={socioemocional ? e => pegar(e, n, c) : undefined}
                    onChange={e => cambiarValor(fila.id, insumo.id, e.target.value ? Number(e.target.value) : null)}>
                    <option value="">Sin observación</option>
                    {(ovp ? frecuenciasOvp : frecuencias).map(({ valor, nombre }) => <option key={valor} value={valor}>{nombre}</option>)}
                  </select>
                  : guardado === undefined ? '—' : nombreFrecuencia(guardado)}</td>
                const texto = edicion[fila.id + ':' + insumo.id] ?? (guardado === undefined ? '' : notaVisible(guardado))
                const adicional = borrador.mejoras[fila.id]?.[insumo.id]
                const regla = resumenCuantitativo && !individual && reglaDeMejora(insumo.tipo, guardado)
                const aplicada = individual ? guardado : aplicadas[fila.id]?.[insumo.id]
                const accion = regla && (adicional === undefined
                  ? regla.nombre === 'Mejora directa' ? 'Registrar mejora' : 'Registrar refuerzo'
                  : 'Editar mejora')
                return <td key={insumo.id} className={tono(aplicada, perfil)}>
                  {editable ? <input aria-label={etiqueta} inputMode="decimal" value={texto} readOnly={adicional !== undefined}
                    data-fila={n} data-columna={c} disabled={bloqueado || !!editorColumna} aria-invalid={leerNota(texto) === undefined}
                    onChange={e => cambiarNota(fila.id, insumo.id, e.target.value)} onBlur={() => terminarCelda(fila.id, insumo.id)}
                    onKeyDown={e => mover(e, n, c)} onPaste={e => pegar(e, n, c)} />
                  : texto || '—'}
                  {adicional !== undefined && aplicada !== undefined && <small>Adicional {notaVisible(adicional)} · Aplica {notaVisible(aplicada)}</small>}
                  {editable && accion && guardado !== undefined && <button type="button" className="cuaderno-accion-mejora"
                    aria-label={accion + ' de ' + etiqueta} disabled={bloqueado || invalidas || !!editorColumna}
                    onClick={() => setEditorMejora({ estudiante: fila.nombre, matricula: fila.id, insumo, nota: guardado })}>{accion}</button>}
                </td>
              })}
              {resumenFormativo[n]?.map((valor, i) => <td key={encabezadosFormativos[i]}>{valor || '—'}</td>)}
              {resumenCuantitativo ? valoresTrimestrales(resumen[n]).map((valor, i) =>
                <td key={encabezadosTrimestrales[i]} className={i === 2 ? tono(resultado ?? undefined, perfil) : undefined}>
                  {i === 2 ? <strong>{valor || 'Pendiente'}</strong> : valor || '—'}
                </td>)
              : <td className={porFrecuencia ? undefined : tono(resultado ?? undefined, perfil)}><strong>{resultado === null ? 'Pendiente'
                : mostrarResultado(resultado)}</strong>
                {resultado !== null && ovp && <small>{resultado} / 15</small>}
                {resultado !== null && mostrarPromedio && <small>{notaVisible(resultado)} / 10{resumen[n].completo ? '' : ' · parcial'}</small>}</td>}
            </tr>
          })}</tbody>
          {!porFrecuencia && <tfoot><tr><td className="cuaderno-numero" /><th scope="row" className="cuaderno-fijo">Promedio por insumo</th>{columnas.map(insumo => {
            const media = promedio(filas.flatMap(fila => {
              const nota = insumo.id === proyectoIndividual.id ? borrador.proyecto_individual?.[fila.id]
                : insumo.id === proyectoConsolidado.id ? notaProyecto(fila.id) : aplicadas[fila.id]?.[insumo.id]
              return nota === undefined ? [] : [nota]
            }))
            return <td key={insumo.id}>{media === null ? '—' : notaVisible(media)}</td>
          })}{dosParciales && encabezadosFormativos.map(nombre => <td key={nombre}>—</td>)}
          {resumenCuantitativo && <><td>—</td><td>—</td></>}
          <td>{promGrupo === null || mostrarPromedio ? '—' : notaVisible(promGrupo)}</td>
          {resumenCuantitativo && <><td>—</td><td>—</td></>}</tr></tfoot>}
        </table>
      </div>}
    </div>
  )
}
