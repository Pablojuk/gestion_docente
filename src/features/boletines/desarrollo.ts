import { bandasDeDesarrollo, escalaDesarrollo, type DestrezaDesarrollo } from '../../lib/cuaderno-desarrollo'
import { nombreCompletoDocente, nombreCurso, nombreMateria, nombrePeriodo, SIN_DOCENTE,
  type Alumno, type Asignacion, type DatosDesarrollo, type Institucion, type Periodo, type Trimestre } from './datos'
import { documento, escapar, nombreDePdf } from './plantilla'

const codigos = new Set<string>(escalaDesarrollo.flatMap(escala => [...escala.valores]))
const insignias = new Set<string>(escalaDesarrollo.map(escala => escala.id))
const claveTexto = (texto: string) => texto.trim().replace(/\s+/g, ' ').toLocaleLowerCase('es')

const claveDestreza = (d: DestrezaDesarrollo) => d.id.startsWith('local-')
  ? JSON.stringify([claveTexto(d.codigo ?? ''), claveTexto(d.titulo)]) : d.id
const renderValor = (valor?: string) => valor
  ? `<span class="valor ${insignias.has(valor) ? 'valor-' + valor : ''}">${escapar(valor)}</span>`
  : '<span class="sin-valor">—</span>'

type HojaDelAmbito = DatosDesarrollo['cuadernos'][number] | undefined

type Valoracion = DestrezaDesarrollo & { valores: (string | undefined)[] }

function renderAmbito(
  alumno: Alumno, hojas: HojaDelAmbito[], columnas: number[],
  grupo: string, nombre: string, destrezas: DestrezaDesarrollo[], mostrarNombre: boolean,
) {
  const filas = new Map<string, Valoracion[]>()
  const observaciones: string[] = []
  for (const [i, hoja] of hojas.entries()) {
    const notas = hoja?.notas[alumno.id]
    if (!notas) continue
    const observacion = notas[grupo + ':observacion']?.trim()
    if (observacion) observaciones.push(
      `<li><strong>Trimestre ${columnas[i]}</strong><div>${escapar(observacion)}</div></li>`,
    )
    const locales = hoja.insumos.filter(d => d.grupo === grupo)
    for (const d of [...destrezas, ...locales]) {
      const valor = notas[grupo + ':' + d.id]
      if (!codigos.has(valor)) continue
      // Las destrezas añadidas por el docente reciben IDs nuevos en cada cuaderno trimestral.
      const clave = claveDestreza(d)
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
      ${valores.map(v => `<td>${renderValor(v)}</td>`).join('')}</tr>`,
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

type ColumnaGrupo = { destreza: DestrezaDesarrollo; ids: (string | undefined)[] }
const maxDestrezasPorTabla = 14

function columnasDelAmbito(grupo: string, base: DestrezaDesarrollo[], hojas: HojaDelAmbito[]) {
  const columnas = new Map<string, ColumnaGrupo>()
  for (const [i, hoja] of hojas.entries()) {
    const apariciones = new Map<string, number>()
    const locales = hoja?.insumos.filter(d => d.grupo === grupo) ?? []
    for (const d of [...base, ...locales]) {
      const clave = claveDestreza(d)
      const aparicion = (apariciones.get(clave) ?? 0) + 1
      apariciones.set(clave, aparicion)
      const id = JSON.stringify([clave, aparicion])
      const columna = columnas.get(id) ?? { destreza: d, ids: [] }
      columna.ids[i] = d.id
      columnas.set(id, columna)
    }
  }
  return [...columnas.values()]
}

function renderAmbitoGrupo(
  alumnos: Alumno[], hojas: HojaDelAmbito[], trimestres: number[], grupo: string,
  nombre: string, destrezas: DestrezaDesarrollo[],
) {
  const filas = alumnos.map(alumno => ({ alumno, notas: hojas.map(hoja => hoja?.notas[alumno.id]) }))
  const columnas = columnasDelAmbito(grupo, destrezas, hojas).map(({ destreza, ids }) => ({
    destreza,
    valores: filas.map(({ notas }) => notas.map((valoracion, i) => {
      const nota = ids[i] ? valoracion?.[grupo + ':' + ids[i]] : undefined
      return nota && codigos.has(nota) ? nota : undefined
    })),
  })).filter(({ valores }) => valores.some(trimestres => trimestres.some(Boolean)))

  const tablas: string[] = []
  const anual = trimestres.length > 1
  for (let inicio = 0; inicio < columnas.length; inicio += maxDestrezasPorTabla) {
    const bloque = columnas.slice(inicio, inicio + maxDestrezasPorTabla).map((columna, i) => ({
      ...columna, etiqueta: 'D' + (inicio + i + 1),
    }))
    const titulo = columnas.length > maxDestrezasPorTabla ? `${nombre} · ${bloque[0].etiqueta}–${bloque[bloque.length - 1].etiqueta}` : nombre
    tablas.push(`<div class="bloque-grupo">
      <table class="tabla-grupo" aria-label="${escapar(titulo)}">
        <colgroup><col class="ancho-estudiante"><col span="${bloque.length}"></colgroup>
        <thead><tr><th class="cabecera-ambito" scope="colgroup" colspan="${bloque.length + 1}">${escapar(titulo)}</th></tr>
        <tr><th class="estudiante-grupo" scope="col">Estudiante</th>
          ${bloque.map(({ etiqueta, destreza }) => `<th scope="col"><abbr title="${escapar(destreza.titulo)}">${etiqueta}</abbr></th>`).join('')}
        </tr></thead>
        <tbody>${filas.map(({ alumno }, i) => `<tr><th scope="row">${escapar(alumno.nombre)}</th>
          ${bloque.map(({ valores }) => `<td><div class="marcas-grupo${anual ? ' marcas-anuales' : ''}">
            ${valores[i].map(renderValor).join('')}</div></td>`).join('')}
          </tr>`).join('')}</tbody>
      </table>
      <dl class="destrezas-grupo">${bloque.map(({ etiqueta, destreza }) =>
        `<div><dt>${etiqueta}</dt><dd>${destreza.codigo ? `<strong>${escapar(destreza.codigo)}</strong> ` : ''}${escapar(destreza.titulo)}</dd></div>`,
      ).join('')}</dl>
    </div>`)
  }

  const observaciones = filas.flatMap(({ alumno, notas }) => notas.flatMap((valoracion, i) => {
    const observacion = valoracion?.[grupo + ':observacion']?.trim()
    return observacion ? [`<li><strong>${escapar(alumno.nombre)}${anual ? ` · T${trimestres[i]}` : ''}</strong>
      <div>${escapar(observacion)}</div></li>`] : []
  }))
  const anchoCompleto = columnas.length > (anual ? 5 : 8)
  return tablas.length || observaciones.length ? `<section class="ambito${anchoCompleto ? ' ambito-ancho' : ''}">
    ${tablas.length ? '' : `<h3>${escapar(nombre)}</h3>`}
    ${tablas.join('')}${observaciones.length
      ? `<aside class="observaciones"><h4>Observaciones del ámbito</h4><ul>${observaciones.join('')}</ul></aside>` : ''}
    </section>` : ''
}

export async function generarBoletinDesarrollo(
  asignaciones: Asignacion[], institucion: Institucion, periodo: Periodo, trimestres: Trimestre[],
  anual: boolean, datos: DatosDesarrollo, alumnos: Alumno[], completo: boolean,
) {
  const grupo = asignaciones[0]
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
  const titulo = completo ? 'Consolidado de desarrollo y aprendizaje'
    : anual ? 'Informe anual de desarrollo y aprendizaje' : 'Informe de progreso de desarrollo y aprendizaje'
  const lapso = anual ? 'Anual' : trimestres[0]?.nombre
  const asignatura = materias.size === 1 ? nombreMateria(grupo) : 'Todos los ámbitos'
  const nombrePdf = nombreDePdf(asignatura, curso.replace(' · ', ' '), profesores, lapso ?? '',
    completo ? 'Grupo completo' : alumnos[0].nombre)
  const gruposPorMateria = [...materias.values()].sort(([a], [b]) =>
    Number(b.asignatura_id === 'ASIG-CIA') - Number(a.asignatura_id === 'ASIG-CIA'))
  const hojas = (completo ? [null] : alumnos).map(alumno => {
    const secciones = gruposPorMateria.map(lista => {
      const a = lista[0]
      const hojas = terminos.map(t => datos.cuadernos.find(c =>
        c.asignatura_id === a.asignatura_id && c.trimestre_id === t?.id_trimestre))
      const catalogo = bandasDeDesarrollo(a.curso_id, a.asignatura_id)
      const materia = nombreMateria(a)
      const bandas = catalogo.map(banda => {
        const ambitos = banda.ambitos.map(ambito => {
          const grupoAmbito = banda.id + '-' + ambito.id
          const mostrarNombre = ambito.nombre !== materia
          return alumno
            ? renderAmbito(alumno, hojas, columnaNumero, grupoAmbito, ambito.nombre, ambito.destrezas, mostrarNombre)
            : renderAmbitoGrupo(alumnos, hojas, columnaNumero, grupoAmbito, ambito.nombre, ambito.destrezas)
        }).join('')
        const edad = catalogo.length > 1 ? `<p class="edad">${escapar(banda.nombre)}</p>` : ''
        return ambitos && `<div class="banda">${edad}${completo ? `<div class="ambitos-grupo">${ambitos}</div>` : ambitos}</div>`
      }).join('')
      const docentes = [...new Set(lista.filter(m => m.docente_id !== SIN_DOCENTE).map(nombreCompletoDocente))]
      return bandas && `<section class="asignatura"><div class="materia">
        <h2>${escapar(materia)}</h2>${docentes.length ? `<p>${escapar(docentes.join(' · '))}</p>` : ''}
        </div>${bandas}</section>`
    }).join('')
    return {
      institucion: institucion.nombre, amie: institucion.codigo_amie, logo_inst: `${import.meta.env.BASE_URL}assets/ueeh-logo.webp`,
      logo_min: `${import.meta.env.BASE_URL}assets/ministerio-logo.png`, titulo, etiqueta_nomina: alumno ? 'Estudiante' : 'Estudiantes',
      estudiante: alumno ? alumno.nombre : String(alumnos.length), curso, lapso, formato: alumno ? '' : 'hoja-grupo',
      orden_trimestres: !alumno && anual ? 'Orden de lectura en cada destreza: T1 / T2 / T3.' : '',
      anio: nombrePeriodo(periodo), rector: institucion.rector, docente: profesores,
      fecha: new Intl.DateTimeFormat('es-EC', { dateStyle: 'short', timeZone: 'America/Guayaquil' }).format(new Date()),
      ambitos_html: secciones || '<p class="sin-registros">Sin valoraciones ni observaciones guardadas para este período.</p>',
    }
  })
  const html = await documento('reporte_desarrollo', hojas, nombrePdf)
  return { html, titulo: `${titulo} · ${curso}`, nombrePdf }
}
