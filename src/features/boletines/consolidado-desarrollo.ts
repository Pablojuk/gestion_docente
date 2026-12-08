import { firmaRectorado, type Firmas } from '../documentos/firmas'
import { bandasDeDesarrollo } from '../../lib/cuaderno-desarrollo'
import { aLetra, escalaElemental } from '../../lib/cuaderno-insumos'
import { nombreCurso, nombrePeriodo, type Alumno, type Asignacion, type DatosDesarrollo,
  type Institucion, type Periodo, type Trimestre } from './datos'
import { documento, escapar, nombreDePdf, sinFilas } from './plantilla'

type Categoria = 'A' | 'EP' | 'I'
type Valoracion = (typeof escalaElemental)[number] | Categoria | 'NE' | null
type Resumen = { nota: number | null; hayNE: boolean; escalaGeneral: boolean }

const categorias: Categoria[] = ['A', 'EP', 'I']
// Los códigos generales se sitúan en el centro de su banda para calcular la síntesis.
const nivelesGenerales = new Map<string, number>([['A', 9], ['EP', 6], ['I', 2.5]])
const nivelesDetallados = new Map<string, number>(escalaElemental.map((letra, i) => [letra, i + 1]))
const categoria = (nota: number): Categoria => nota >= 7.5 ? 'A' : nota >= 4.5 ? 'EP' : 'I'

function resumirDestrezas(valores: (string | undefined)[]): Resumen {
  let total = 0
  let cantidad = 0
  let escalaGeneral = false
  for (const valor of valores) {
    if (!valor) continue
    const general = nivelesGenerales.get(valor)
    const nota = general ?? nivelesDetallados.get(valor)
    if (nota === undefined) continue
    total += nota
    cantidad++
    escalaGeneral ||= general !== undefined
  }
  return { nota: cantidad ? total / cantidad : null, hayNE: valores.includes('NE'), escalaGeneral }
}

function valorVisible({ nota, hayNE, escalaGeneral }: Resumen): Valoracion {
  if (nota === null) return hayNE ? 'NE' : null
  return escalaGeneral ? categoria(nota) : aLetra(nota * 100)
}

export function resumirCursoDesarrollo(curso: string, datos: DatosDesarrollo, trimestreId: string) {
  const integrado = 'ASIG-CIA'
  const ambitos = new Map<string, { nombre: string; fuentes: { materia: string; claves: string[] }[] }>()
  const cuadernos = new Map(datos.cuadernos.filter(c => c.trimestre_id === trimestreId).map(c => [c.asignatura_id, c]))
  const materias = curso === 'CUR-PREP' ? [integrado, 'ASIG-006', 'ASIG-007'] : [integrado]
  for (const materia of materias) {
    const cuaderno = cuadernos.get(materia)
    for (const banda of bandasDeDesarrollo(curso, materia)) {
      for (const ambito of banda.ambitos) {
        // Los cuadernos separados de Preparatoria aportan a sus ámbitos del currículo integrado.
        const id = materia === 'ASIG-007' ? 'motricidad' : ambito.id
        const grupo = banda.id + '-' + ambito.id
        const destinos = ambitos.get(id) ?? { nombre: ambito.nombre, fuentes: [] }
        const locales = cuaderno?.insumos.filter(d => d.grupo === grupo) ?? []
        const claves = new Set([...ambito.destrezas, ...locales].map(d => grupo + ':' + d.id))
        destinos.fuentes.push({ materia, claves: [...claves] })
        ambitos.set(id, destinos)
      }
    }
  }

  const columnas = [...ambitos.values()]
  const filas = datos.alumnos.map((alumno: Alumno) => {
    const resumenes = columnas.map(ambito => resumirDestrezas(ambito.fuentes.flatMap(({ materia, claves }) => {
      const notas = cuadernos.get(materia)?.notas[alumno.id]
      return claves.map(clave => notas?.[clave])
    })))
    const evaluadas = resumenes.flatMap(r => r.nota === null ? [] : [r.nota])
    const resumen = {
      nota: evaluadas.length ? evaluadas.reduce((a, b) => a + b, 0) / evaluadas.length : null,
      hayNE: resumenes.some(r => r.hayNE),
      escalaGeneral: resumenes.some(r => r.escalaGeneral),
    }
    return {
      nombre: alumno.nombre, ambitos: resumenes.map(valorVisible), resumen: valorVisible(resumen),
      categoria: resumen.nota === null ? null : categoria(resumen.nota),
    }
  })
  return { ambitos: columnas.map(c => c.nombre), filas }
}

function etiqueta(nota: Valoracion) {
  if (!nota) return '<span class="sin-valor" aria-label="Sin registro">—</span>'
  const numerica = nivelesDetallados.get(nota)
  const estilo = numerica === undefined ? nota : categoria(numerica)
  return `<span class="valor valor-${estilo}">${escapar(nota)}</span>`
}

export async function generarConsolidadoDesarrollo(
  grupo: Asignacion, institucion: Institucion, periodo: Periodo, trimestre: Trimestre, datos: DatosDesarrollo, firmas: Firmas,
) {
  const titulo = 'Informe de aprendizaje trimestral'
  const curso = nombreCurso(grupo)
  const paralelo = grupo.paralelo.nombre
  const anio = nombrePeriodo(periodo)
  const nombrePdf = nombreDePdf(titulo, curso, paralelo, trimestre.nombre, anio)
  const { ambitos, filas } = resumirCursoDesarrollo(grupo.curso_id, datos, trimestre.id_trimestre)
  const encabezados = ambitos.map(nombre => `<th scope="col">${escapar(nombre)}</th>`).join('')
  const columnas = ['Valoración general', 'Alcanzado', 'En proceso', 'Iniciado']
    .map(n => `<th scope="col" class="resumen">${n}</th>`).join('')
  const filasHtml = filas.map((fila, i) => `<tr><td>${i + 1}</td><th scope="row">${escapar(fila.nombre)}</th>
    ${fila.ambitos.map(nota => `<td>${etiqueta(nota)}</td>`).join('')}
    <td class="resumen">${etiqueta(fila.resumen)}</td>
    ${categorias.map(c => `<td class="marca valor-${c}">${fila.categoria === c ? 'X' : ''}</td>`).join('')}</tr>`).join('')
  const tabla = `<table class="principal" aria-label="Valoraciones del curso por ámbito"><thead><tr>
    <th scope="col" class="numero">N.º</th><th scope="col" class="nomina">Apellidos y nombres</th>
    ${encabezados}${columnas}</tr></thead><tbody>${filasHtml || sinFilas(ambitos.length + 6)}</tbody></table>`
  const base = import.meta.env.BASE_URL + 'assets/'
  const html = await documento('reporte_desarrollo_consolidado', [{
    titulo, institucion: institucion.nombre, amie: institucion.codigo_amie, logo_inst: base + 'ueeh-logo.webp',
    logo_min: base + 'ministerio-logo.png', nivel: grupo.curso_id === 'CUR-PREP' ? 'Educación General Básica' : 'Educación Inicial',
    curso, paralelo, anio, lapso: trimestre.nombre, grupo_total: filas.length, tutor: firmas.tutor, rector: firmas.rector ?? firmaRectorado(institucion.rector), ambitos_html: tabla,
  }], nombrePdf)
  return { html, titulo: `${titulo} · ${curso} · ${paralelo}`, nombrePdf }
}
