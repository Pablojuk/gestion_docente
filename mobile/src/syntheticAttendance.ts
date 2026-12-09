import { aplicabilidadAsistencia } from '../../src/lib/asistencia'
import type { AlumnoAsistencia, SesionAsistencia } from '../../src/features/asistencia/repository'

const estudiantes: readonly AlumnoAsistencia[] = [
  { id: 'sintetico-a', nombre: 'Estudiante de prueba A', editable: false, vigencias: [{ desde: '2026-10-01', hasta: null }] },
  { id: 'sintetico-b', nombre: 'Estudiante de prueba B', editable: false, vigencias: [{ desde: '2026-10-06', hasta: null }] },
  { id: 'sintetico-c', nombre: 'Estudiante de prueba C', editable: false, vigencias: [] },
]

export const sesionesSinteticas: readonly SesionAsistencia[] = [
  {
    id: 'sesion-1', fecha: '2026-10-05', hora: 1, tema: 'Lectura de gráficos', revision: 1,
    marcas_asistencia: [
      { matricula_id: 'sintetico-a', estado: 'P', observacion: '' },
      { matricula_id: 'sintetico-c', estado: 'FJ', observacion: '' },
    ],
  },
  {
    id: 'sesion-2', fecha: '2026-10-06', hora: 2, tema: 'Comparación de datos', revision: 1,
    marcas_asistencia: [{ matricula_id: 'sintetico-b', estado: 'AT', observacion: '' }],
  },
]

export function consultarSesionSintetica(sesion: SesionAsistencia) {
  return estudiantes.map(estudiante => ({
    id: estudiante.id,
    nombre: estudiante.nombre,
    aplicabilidad: aplicabilidadAsistencia(estudiante.vigencias, sesion.fecha),
    marca: sesion.marcas_asistencia.find(marca => marca.matricula_id === estudiante.id),
  }))
}
