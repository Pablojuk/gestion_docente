import type { Logos } from '../../lib/logos'
import { firmaDocente, firmaRectorado, type Firmas } from '../documentos/firmas'
import { bandasDeDesarrollo, escalaDesarrollo, type DestrezaDesarrollo } from '../../lib/cuaderno-desarrollo'
import { nombreCompletoDocente, nombreCurso, nombreMateria, nombrePeriodo, SIN_DOCENTE,
  type Alumno, type Asignacion, type DatosDesarrollo, type Institucion, type Periodo, type Trimestre } from './datos'
import { documento, escapar, nombreDePdf } from './plantilla'

const codigos = new Set<string>(escalaDesarrollo.flatMap(escala => [...escala.valores]))
const insignias = new Set<string>(escalaDesarrollo.map(escala => escala.id))
const claveTexto = (texto: string) => texto.trim().replace(/\s+/g, ' ').toLocaleLowerCase('es')

type Valoracion = DestrezaDesarrollo & { valores: (string | undefined)[] }

function renderAmbito(
  alumno: Alumno, hojas: (DatosDesarrollo['cuadernos'][number] | undefined)[], columnas: number[],
  grupo: string, nombre: string, destrezas: DestrezaDesarrollo[], mostrarNombre: boolean, incluirObservaciones: boolean,
) {
  const filas = new Map<string, Valoracion[]>()
  const observaciones: string[] = []
  for (const [i, hoja] of hojas.entries()) {
    const notas = hoja?.notas[alumno.id]
    if (!notas) continue
    const observacion = incluirObservaciones && notas[grupo + ':observacion']?.trim()
    if (observacion) observaciones.push(
      `<li><strong>Trimestre ${columnas[i]}</strong><div>${escapar(observacion)}</div></li>`,
    )
    const locales = hoja.insumos.filter(d => d.grupo === grupo)
    for (const d of [...destrezas, ...locales]) {
      const valor = notas[grupo + ':' + d.id]
      if (!codigos.has(valor)) continue
      // Las destrezas añadidas por el docente reciben IDs nuevos en cada cuaderno trimestral.
      const clave = d.id.startsWith('local-') ? JSON.stringify([claveTexto(d.codigo ?? ''), claveTexto(d.titulo)]) : d.id
      const coincidencias = filas.get(clave) ?? []
      const anterior = coincidencias.find(r => r.id === d.id && !r.valores[i])
        ?? coincidencias.find(r => !r.valores[i])
      if (anterior) anterior.valores[i] = valor
      else {
        const valores = Array<string | undefined>(columnas.length).fill(undefined)
        valores[i] = valor
        coincidencias.push({ ...d, valores })
        filas.set(clave, coincidencias)
      }
    }
  }

  const filasHtml = [...filas.values()].flat().map(({ codigo, titulo, valores }) =>
    `<tr><th scope="row">${codigo ? `<small>${escapar(codigo)}</small> ` : ''}${escapar(titulo)}</th>
      ${valores.map(v => v ? `<td><span class="valor ${insignias.has(v) ? 'valor-' + v : ''}">${escapar(v)}</span></td>` : '<td class="sin-valor">—</td>').join('')}</tr>`,
  ).join('')
  const tabla = filasHtml ? `<table aria-label="${escapar(nombre)}">
    <thead><tr><th scope="col">Destreza</th>${columnas.map(n => `<th class="trimestre" scope="col"><abbr title="Trimestre ${n}">T${n}</abbr></th>`).join('')}</tr></thead>
    <tbody>${filasHtml}</tbody></table>` : ''
  return tabla || observaciones.length ? `<section class="ambito">
    ${mostrarNombre ? `<h3>${escapar(nombre)}</h3>` : ''}
    ${tabla}${observaciones.length
      ? `<aside class="observaciones"><h4>Observaciones del ámbito</h4><ul>${observaciones.join('')}</ul></aside>` : ''}
    </section>` : ''
}

export async function generarBoletinDesarrollo(
  asignaciones: Asignacion[], institucion: Institucion, periodo: Periodo, trimestres: Trimestre[],
  anual: boolean, datos: DatosDesarrollo, alumno: Alumno, firmas: Firmas, logos: Logos, modo: 'boletin' | 'certificado' | 'consulta' = 'boletin', fechaEmision = new Date(), provisional = false,
) {
  const grupo = asignaciones[0]
  const certificado = modo === 'certificado'
  const columnaNumero = anual ? [1, 2, 3] : trimestres.map(t => t.numero)
  const terminos = columnaNumero.map(n => trimestres.find(t => t.numero === n))
  const materias = new Map<string, Asignacion[]>()
  for (const a of asignaciones) {
    const lista = materias.get(a.asignatura_id) ?? []
    lista.push(a)
    materias.set(a.asignatura_id, lista)
  }
  const curso = `${nombreCurso(grupo)} · ${grupo.paralelo.nombre}`
  const nombres = [...new Set(asignaciones.filter(a => a.docente_id !== SIN_DOCENTE).map(nombreCompletoDocente))]
  const profesores = nombres.length === 0 ? 'Sin docente asignado'
    : nombres.length === 1 && asignaciones.every(a => a.docente_id !== SIN_DOCENTE) ? nombres[0]
    : 'Equipo docente'
  const titulo = (provisional ? 'Provisional · ' : '') + (anual
    ? 'Informe anual de desarrollo y aprendizaje' : 'Informe de progreso de desarrollo y aprendizaje')
  const lapso = anual ? 'Anual' : trimestres[0]?.nombre
  const asignatura = materias.size === 1 ? nombreMateria(grupo) : 'Todos los ámbitos'
  const nombrePdf = nombreDePdf(asignatura, curso.replace(' · ', ' '), profesores, lapso ?? '', alumno.nombre)
  const gruposPorMateria = [...materias.values()].sort(([a], [b]) =>
    Number(b.asignatura_id === 'ASIG-CIA') - Number(a.asignatura_id === 'ASIG-CIA'))
  const secciones = gruposPorMateria.map(lista => {
    const a = lista[0]
    const hojas = terminos.map(t => datos.cuadernos.find(c =>
      c.asignatura_id === a.asignatura_id && c.trimestre_id === t?.id_trimestre))
    const catalogo = bandasDeDesarrollo(a.curso_id, a.asignatura_id)
    const materia = nombreMateria(a)
    const bandas = catalogo.map(banda => {
      const ambitos = banda.ambitos.map(ambito => renderAmbito(alumno, hojas, columnaNumero,
        banda.id + '-' + ambito.id, ambito.nombre, ambito.destrezas, ambito.nombre !== materia, !certificado)).join('')
      const edad = catalogo.length > 1 ? `<p class="edad">${escapar(banda.nombre)}</p>` : ''
      return ambitos && `<div class="banda">${edad}${ambitos}</div>`
    }).join('')
    const docentes = [...new Set(lista.filter(m => m.docente_id !== SIN_DOCENTE).map(nombreCompletoDocente))]
    return bandas && `<section class="asignatura"><div class="materia">
      <h2>${escapar(materia)}</h2>${docentes.length ? `<p>${escapar(docentes.join(' · '))}</p>` : ''}
      </div>${bandas}</section>`
  }).join('')
  const campos = {
    institucion: institucion.nombre, amie: institucion.codigo_amie, logo_inst: logos.institucional,
    logo_min: logos.mineduc, titulo, estudiante: alumno.nombre, curso, lapso,
    anio: nombrePeriodo(periodo), rector: firmas.rector ?? firmaRectorado(institucion.rector),
    docente: certificado ? firmas.tutor : firmas.docente ?? [...new Set(asignaciones.filter(a =>
      a.docente_id !== SIN_DOCENTE).map(a => firmaDocente(a.docente)))].join(' · '),
    cargo_docente: certificado ? 'Tutoría del curso' : 'Docente',
    clase_firmas: certificado ? 'firmas-de-certificado' : modo === 'consulta' ? 'firmas-ocultas' : '',
    fecha: new Intl.DateTimeFormat('es-EC', { dateStyle: 'short', timeZone: 'America/Guayaquil' }).format(fechaEmision),
    ambitos_html: secciones || (certificado ? '<p class="sin-registros">Sin valoraciones guardadas para este período.</p>'
      : '<p class="sin-registros">Sin valoraciones ni observaciones guardadas para este período.</p>'),
  }
  const html = await documento('reporte_desarrollo', [campos], nombrePdf)
  return { html, titulo: `${titulo} · ${curso}`, nombrePdf }
}
