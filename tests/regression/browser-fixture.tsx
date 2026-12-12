import { createRoot } from 'react-dom/client'
import { MatrizAsistencia } from '../../src/components/AsistenciaPage'
import { HorarioAgenda } from '../../src/components/HorarioAgenda'
import { CierreAnualPage } from '../../src/components/CierreAnualPage'
import { StudentImportDialog } from '../../src/components/StudentImportDialog'
import type { Insumo } from '../../src/lib/cuaderno-insumos'
import { generarReporte } from '../../src/features/boletines/reporte'
import { descargarExcelBoletin } from '../../src/features/boletines/excel'
import { logosOriginales } from '../../src/lib/logos'
import '../../src/components/horario.css'
import '../../src/web-theme.css'

const trimestres = [
  { id_trimestre: 'qa-t1', numero: 1, nombre: 'Trimestre QA 1', fecha_inicio: '2024-01-01', fecha_fin: '2024-03-31' },
  { id_trimestre: 'qa-t2', numero: 2, nombre: 'Trimestre QA 2', fecha_inicio: '2024-04-01', fecha_fin: '2024-06-30' },
  { id_trimestre: 'qa-t3', numero: 3, nombre: 'Trimestre QA 3', fecha_inicio: '2024-07-01', fecha_fin: '2024-12-31' },
]
const s = { id: 'qa-m1', nombre: 'Estudiante QA Inicial', vigencias: [{ desde: '2024-01-01', hasta: null }] }
const insumos = [
  { tipo: 'aporte', id: 'a', titulo: 'Aporte QA' }, { tipo: 'proyecto', id: 'p', titulo: 'Proyecto QA' },
  { tipo: 'evaluacion', id: 'e', titulo: 'Evaluación QA' },
] as const
const alumno = (i: number) => ({ id: 'qa-list-' + i, nombre: 'Estudiante QA Lista ' + (i + 1) })

export async function reporte(caso: 'trimestral' | 'anual' | 'asistencia' | 'asistencia-anual' | 'paginado',
  curso = 'CUR-001', materia = 'ASIG-001') {
  const anual = caso === 'anual' || caso === 'asistencia-anual'
  const asistencia = caso === 'asistencia' || caso === 'asistencia-anual'
  const alumnos = caso === 'paginado' ? [s, ...Array.from({ length: 70 }, (_, i) => alumno(i))] : [s]
  const especiales: Insumo[] | undefined = materia === 'ASIG-000'
    ? Array.from({ length: 5 }, (_, i) => ({ tipo: 'aporte', id: 'ovp-' + (i + 1), titulo: 'Observación QA ' + (i + 1) }))
    : materia === 'ASIG-00B' ? [{ id: 'lectura-1', tipo: 'aporte', titulo: 'Lectura QA' }] : undefined
  const notas = especiales
    ? Object.fromEntries(especiales.map(i => [i.id, materia === 'ASIG-000' ? 400 : 800]))
    : { a: 800, p: 800, e: 900 }
  return generarReporte({
    asignacion: { curso_id: curso, asignatura_id: materia, paralelo_id: 'qa-a', docente_id: 'qa-d',
      curso: { nombre: 'Curso QA Media' }, paralelo: { nombre: 'Paralelo QA A' },
      asignatura: { nombre: 'Materia QA' }, docente: { nombres: 'Ada', apellidos: 'Prueba' } },
    periodo: { id_periodo: 'qa-period', anio_inicio: 2024, anio_fin: 2025, estado: 'activo',
      fecha_inicio: '2024-01-01', fecha_fin: '2024-12-31', porcentaje_proyecto: 15 },
    institucion: { nombre: 'Institución QA', codigo_amie: 'QA0001' },
    trimestres: anual ? trimestres : trimestres.slice(0, 1),
    anual, compacto: false, tipo: asistencia ? 'asistencia' : 'notas',
    logos: logosOriginales,
    firmas: { docente: 'ECON. ADA PRUEBA', rector: 'LCDA. EVA PRUEBA' },
    datos: {
      alumnos, valoraciones: [],
      cuadernos: [{ trimestre_id: 'qa-t1', insumos: especiales ?? [...insumos], mejoras: {},
        notas: { 'qa-m1': notas } }],
      cierre: caso === 'anual' ? { estado: 'cerrado', filas: [
        { ...s, t1: 700, t2: 800, t3: 900, promedio: 800, supletorio: null, definitiva: 800 },
      ] } : null,
      sesiones: [
        { trimestre_id: 'qa-t1', fecha: '2024-01-04', marcas_asistencia: [{ matricula_id: s.id, estado: 'FI' }] },
        { trimestre_id: 'qa-t1', fecha: '2024-01-04', marcas_asistencia: [{ matricula_id: s.id, estado: 'P' }] },
        { trimestre_id: 'qa-t2', fecha: '2024-04-02', marcas_asistencia: [{ matricula_id: s.id, estado: 'P' }] },
      ],
    },
  })
}

export async function descargarReporte() {
  await descargarExcelBoletin((await reporte('trimestral')).html, 'boletin-qa')
}

let root: ReturnType<typeof createRoot> | undefined
const onDraftChange = () => {}

export function renderCierre(curso: string) {
  root ??= createRoot(document.getElementById('qa')!)
  root.render(<CierreAnualPage curso={curso} periodo="qa-period" paralelo="qa-a" asignatura="ASIG-001"
    titulo="Cierre de prueba" canManage onDraftChange={onDraftChange} />)
}

export function renderImportacion() {
  root ??= createRoot(document.getElementById('qa')!)
  root.render(<StudentImportDialog onClose={() => {}} onConfigurePeriod={() => {}}
    onImported={(mensaje, periodo) => root?.render(<output data-periodo={periodo}>{mensaje}</output>)} />)
}

export function renderAsistencia() {
  root ??= createRoot(document.getElementById('qa')!)
  root.render(<MatrizAsistencia onBusy={onDraftChange}
    periodo={{ id_periodo: 'qa-period', anio_inicio: 2024, anio_fin: 2025, estado: 'activo',
      fecha_inicio: '2024-01-01', fecha_fin: '2024-01-31' }}
    grupo={{ curso_id: 'CUR-001', curso_nombre: 'Curso QA', paralelo_id: 'qa-a', paralelo_nombre: 'A',
      asignatura_id: 'ASIG-001', asignatura_nombre: 'Materia QA' }} trimestre={trimestres[0]} />)
}

export function renderHorario() {
  root ??= createRoot(document.getElementById('qa')!)
  root.render(<div className="grades-page horario-page">
    <HorarioAgenda periodo={{ id_periodo: 'qa-period', anio_inicio: 2024, anio_fin: 2025, estado: 'activo',
      fecha_inicio: '2024-01-01', fecha_fin: '2024-12-31' }} revision={0} canManage={false} onBusy={onDraftChange} />
  </div>)
}
