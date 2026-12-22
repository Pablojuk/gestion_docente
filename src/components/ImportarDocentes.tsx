import { useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { maxWorkbookBytes } from '../lib/student-import'

const columnas = ['Identificación', 'Nombres', 'Apellidos', 'Título', 'Estado']
const maxFilas = 500

type Ficha = { id_docente: string; identificacion: string; updated_at: string }
type Fila = {
  fila: number
  identificacion: string
  nombres: string
  apellidos: string
  titulo: string
  activo: boolean | null
  ficha: Ficha | null
  errores: string[]
}

function texto(celda: unknown) {
  return typeof celda === 'number' || typeof celda === 'string' ? String(celda).trim() : ''
}

export default function ImportarDocentes({ docentes, disponible, alImportar }: {
  docentes: Ficha[]; disponible: boolean; alImportar: () => Promise<void>
}) {
  const [filas, setFilas] = useState<Fila[]>([])
  const [mensaje, setMensaje] = useState<{ texto: string; error: boolean } | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const pendiente = useRef(false)
  const invalidas = filas.filter(fila => fila.errores.length).length
  const altas = filas.filter(fila => !fila.ficha).length

  async function plantilla() {
    try {
      const { default: escribir } = await import('write-excel-file/browser')
      await escribir([
        { sheet: 'Docentes', data: [columnas, ['0000000001', 'Alex', 'Ejemplo', 'Licenciatura', 'Activo']] },
        { sheet: 'Instrucciones', data: [
          ['Identificación', 'Usa celdas de texto para conservar los ceros iniciales. Sustituye la fila sintética.'],
          ['Nombres y apellidos', 'Son obligatorios. Usa una fila por identificación.'],
          ['Título', 'Deja esta celda vacía para conservar el título de una ficha existente.'],
          ['Estado', 'Escribe Activo o Inactivo. En blanco, conserva el estado o deja activa una ficha nueva.'],
          ['Confirmación', 'Revisa los registros que se crearán o actualizarán antes de confirmar.'],
        ] },
      ]).toFile('plantilla-docentes.xlsx')
    } catch {
      setMensaje({ error: true, texto: 'No se pudo generar la plantilla.' })
    }
  }

  async function cargar(archivo: File) {
    if (!disponible || pendiente.current) return
    pendiente.current = true
    setOcupado(true)
    setMensaje(null)
    setFilas([])
    try {
      if (!archivo.name.toLowerCase().endsWith('.xlsx') || archivo.size > maxWorkbookBytes) {
        throw new Error('Selecciona un archivo XLSX de hasta 5 MB.')
      }
      const { readSheet } = await import('read-excel-file/browser')
      const [cabecera, ...registros] = await readSheet(archivo)
      if (!columnas.every((columna, i) => texto(cabecera?.[i]).toLowerCase() === columna.toLowerCase())) {
        throw new Error('La primera hoja debe tener las columnas de la plantilla en el mismo orden.')
      }
      const datos = registros.flatMap((celdas, i) => celdas.some(celda => celda !== null && celda !== '')
        ? [{ fila: i + 2, celdas }] : [])
      if (!datos.length || datos.length > maxFilas) throw new Error('La hoja debe contener entre 1 y 500 fichas.')
      const fichas = new Map(docentes.map(ficha => [ficha.identificacion, ficha]))
      const repeticiones = new Map<string, number>()
      for (const { celdas } of datos) {
        const id = texto(celdas[0])
        repeticiones.set(id, (repeticiones.get(id) ?? 0) + 1)
      }
      setFilas(datos.map(({ fila, celdas }) => {
        const [identificacion, nombres, apellidos, titulo, estado = ''] = columnas.map((_, i) => texto(celdas[i]))
        const ficha = fichas.get(identificacion) ?? null
        const valor = estado.toLowerCase()
        const errores: string[] = []
        if (typeof celdas[0] !== 'string' || !identificacion || identificacion.length > 60) errores.push('Ingresa la identificación como texto.')
        if ((repeticiones.get(identificacion) ?? 0) > 1) errores.push('Identificación duplicada en el Excel.')
        if (!nombres || !apellidos || nombres.length > 100 || apellidos.length > 100) errores.push('Revisa nombres y apellidos.')
        if (titulo.length > 180) errores.push('El título admite hasta 180 caracteres.')
        if (valor && valor !== 'activo' && valor !== 'inactivo') errores.push('Estado inválido.')
        return { fila, identificacion, nombres, apellidos, titulo, activo: valor ? valor === 'activo' : null, ficha, errores }
      }))
    } catch (error) {
      setMensaje({ error: true, texto: error instanceof Error ? error.message : 'No se pudo leer el archivo.' })
    } finally {
      pendiente.current = false
      setOcupado(false)
    }
  }

  async function importar() {
    if (!supabase || !disponible || pendiente.current || !filas.length || invalidas) return
    pendiente.current = true
    setOcupado(true)
    setMensaje(null)
    try {
      const { data, error } = await supabase.rpc('importar_fichas_docentes', {
        p_filas: filas.map(({ fila, identificacion, nombres, apellidos, titulo, activo, ficha }) => ({
          fila, identificacion, nombres, apellidos, titulo: titulo || null, activo,
          id_esperado: ficha?.id_docente ?? null, version_esperada: ficha?.updated_at ?? null,
        })),
      })
      if (error) {
        setMensaje({ error: true, texto: error.code === '40001'
          ? 'El directorio cambió. Vuelve a cargar el archivo y revisa la vista previa.' : error.message })
        if (error.code === '40001') {
          setFilas([])
          await alImportar()
        }
        return
      }
      setFilas([])
      setMensaje({ error: false, texto: `Fichas creadas: ${data.creadas}. Actualizadas: ${data.actualizadas}.` })
      await alImportar()
    } catch {
      setMensaje({ error: true, texto: 'No se confirmó la importación. Actualiza el directorio y revisa las fichas.' })
    } finally {
      pendiente.current = false
      setOcupado(false)
    }
  }

  return <details className="teachers-directory">
    <summary>Importar docentes desde Excel</summary>
    <p>Revisa las altas, los cambios y el estado de cada ficha antes de confirmar.</p>
    <button type="button" className="teachers-secondary-button" disabled={ocupado} onClick={() => void plantilla()}>Descargar plantilla Excel</button>
    <label>Archivo de docentes <input type="file" accept=".xlsx" disabled={ocupado || !disponible} onChange={event => {
      const archivo = event.target.files?.[0]
      event.target.value = ''
      if (archivo) void cargar(archivo)
    }} /></label>
    {ocupado && <p role="status">Procesando el archivo…</p>}
    {mensaje && <p role={mensaje.error ? 'alert' : 'status'}>{mensaje.texto}</p>}
    {!!filas.length && <>
      <p>Altas: {altas}. Actualizaciones: {filas.length - altas}. Filas con errores: {invalidas}.</p>
      <div className="teachers-table-wrap"><table>
        <thead><tr><th>Fila</th><th>Identificación</th><th>Docente</th><th>Acción</th><th>Estado solicitado</th><th>Validación</th></tr></thead>
        <tbody>{filas.map(fila => <tr key={fila.fila}>
          <td>{fila.fila}</td><td>{fila.identificacion}</td><td>{fila.apellidos}, {fila.nombres}</td>
          <td>{fila.ficha ? 'Actualizar' : 'Crear'}</td>
          <td>{fila.activo === null ? (fila.ficha ? 'Conservar' : 'Activo') : fila.activo ? 'Activar' : 'Desactivar'}</td>
          <td>{fila.errores.join(' ') || 'Lista'}</td>
        </tr>)}</tbody>
      </table></div>
      <button type="button" className="teachers-primary-button" disabled={ocupado || !disponible || invalidas > 0} onClick={() => void importar()}>
        Confirmar importación
      </button>
    </>}
  </details>
}
