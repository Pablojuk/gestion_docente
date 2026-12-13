import { createRoot } from 'react-dom/client'
import { PanelDocumento } from '../../src/components/PanelDocumento'
import { generarReporte } from '../../src/features/boletines/reporte'

const term = { id_trimestre: 'qa-t1', numero: 1, nombre: 'Trimestre inicial', fecha_inicio:'2026-01-01', fecha_fin:'2026-04-01' }
const annual = new URLSearchParams(location.search).has('annual')
const root = createRoot(document.querySelector('#root')!)
const config: Parameters<typeof generarReporte>[0] = {
  asignacion: {docente_id:'qa',curso_id:'CUR-001',paralelo_id:'qa',asignatura_id:'ASIG-001',
    curso:{nombre:'Curso QA'},paralelo:{nombre:'A'},asignatura:{nombre:'Materia QA'},docente:{nombres:'Docente',apellidos:'Sintético'}},
  periodo: {id_periodo:'qa-p',estado:'activo',anio_inicio:2026,anio_fin:2027,
    fecha_inicio:'2026-01-01',fecha_fin:'2026-12-31',porcentaje_proyecto:null},
  institucion:{nombre:'Plantel sintético QA',codigo_amie:null}, trimestres:[term],
  anual:annual, compacto:false, tipo:'asistencia',
  datos:{alumnos:[{id:'qa-m',nombre:'Estudiante QA',vigencias:[{desde:'2026-01-01',hasta:null}]}],cuadernos:[],valoraciones:[],cierre:null,
    sesiones:[{id:'qa-s',trimestre_id:term.id_trimestre,fecha:'2026-01-05',revision:1,hora:1,tema:'',
      marcas_asistencia:[{matricula_id:'qa-m',estado:'FJ',observacion:''}]}]},
  logos:{institucional:'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==',
    mineduc:'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=='},
}
async function render() {
  const reporte = await generarReporte(config)
  root.render(<PanelDocumento titulo="Reporte de asistencia" detalle="Prueba sintética" estado="Preparado"
    carga={{estado:'lista',datos:reporte}} actualizar={() => void render()} tipo="boletin" />)
}
void render()
