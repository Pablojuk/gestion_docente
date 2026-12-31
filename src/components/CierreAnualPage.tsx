import { useEffect, useState } from 'react'
import { leerNota, notaVisible } from '../lib/cuaderno-insumos'
import { supabase } from '../lib/supabase'
import { useActualizacionVisible } from '../lib/use-actualizacion-visible'

type Accion = 'abrir' | 'recalcular' | 'guardar' | 'cerrar' | 'reabrir'
type Fila = {
  id: string; nombre: string; codigo: string; t1: number | null; t2: number | null; t3: number | null
  promedio: number | null; supletorio: number | 'NR' | null; definitiva: number | null
}
type Cierre = { estado: 'borrador' | 'supletorios' | 'cerrado'; revision: number; editable: boolean; filas: Fila[] }
const elegible = (f: Fila) => f.promedio !== null && f.promedio >= 401 && f.promedio <= 699
const mostrarNota = (nota: number | null) => nota === null ? '—' : notaVisible(nota)
function notaDeEntrada(texto: string) {
  const menorAUno = /^0(?:[.,](\d{1,2}))?$/.exec(texto.trim())
  return menorAUno ? Number((menorAUno[1] ?? '').padEnd(2,'0')) : leerNota(texto)
}

function estadoDeFila(f: Fila, esMedia: boolean) {
  if (f.promedio === null) return 'Cierre incompleto'
  if (f.promedio >= 700) return 'Aprobó directamente'
  if (!elegible(f)) return esMedia ? 'Revisión de Junta' : 'Fuera del rango de supletorio'
  if (f.supletorio === null) return 'Pendiente de supletorio'
  if (f.supletorio === 'NR') return 'No rindió'
  if (f.supletorio >= 700) return 'Aprobó en supletorio'
  return esMedia ? 'No alcanzó el mínimo · Revisión de Junta' : 'No alcanzó el mínimo'
}

export function CierreAnualPage({ periodo, curso, paralelo, asignatura, titulo, canManage, onDraftChange }: {
  periodo: string; curso: string; paralelo: string; asignatura: string; titulo: string
  canManage: boolean; onDraftChange: (dirty: boolean) => void
}) {
  const [datos, setDatos] = useState<Cierre | null>(null)
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [version, setVersion] = useState(0)
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null)
  const [cambios, setCambios] = useState<Record<string, string>>({})
  const [pendientes, setPendientes] = useState(false)
  const [confirmar, setConfirmar] = useState<Exclude<Accion, 'guardar'> | null>(null)
  const [motivo, setMotivo] = useState('')
  const sucio = Object.keys(cambios).length > 0
  const esMedia = ['CUR-001','CUR-002','CUR-003'].includes(curso)

  useEffect(() => {
    onDraftChange(sucio || guardando)
    return () => onDraftChange(false)
  }, [sucio, guardando, onDraftChange])

  useEffect(() => {
    const client = supabase
    if (!client) { setCargando(false); return }
    let vigente = true
    setCargando(true)
    setMensaje(null)
    void client.rpc('gestionar_cierre_anual', {
      p_periodo: periodo, p_curso: curso, p_paralelo: paralelo, p_asignatura: asignatura, p_accion: 'consultar',
    }).then(({ data, error }) => {
      if (!vigente) return
      setDatos(error ? null : data as Cierre)
      if (error) setMensaje({ ok: false, texto: error.code === 'P0001' ? error.message : 'No se pudo cargar el cierre anual.' })
      setCargando(false)
    }, () => {
      if (vigente) { setDatos(null); setMensaje({ ok: false, texto: 'No se pudo cargar el cierre anual.' }); setCargando(false) }
    })
    return () => { vigente = false }
  }, [periodo, curso, paralelo, asignatura, version])

  useActualizacionVisible(JSON.stringify([periodo, curso, paralelo, asignatura]),
    !!datos && !cargando && !sucio && !guardando && confirmar === null, async (signal, vigente) => {
    const respuesta = await supabase?.rpc('gestionar_cierre_anual', {
      p_periodo: periodo, p_curso: curso, p_paralelo: paralelo, p_asignatura: asignatura, p_accion: 'consultar',
    }).abortSignal(signal)
    if (!respuesta?.error && respuesta?.data && vigente()) setDatos(prev =>
      JSON.stringify(prev) === JSON.stringify(respuesta.data) ? prev : respuesta.data as Cierre)
  }, 45_000)

  const notas = Object.fromEntries(Object.entries(cambios).map(([id, valor]) => [id, valor === 'NR' ? valor : notaDeEntrada(valor)]))
  const hayInvalidas = Object.values(notas).some(n => n === undefined)
  const editar = datos?.editable && datos.estado === 'supletorios' && !guardando
  const faltaNota = datos?.filas.some(f => f.promedio === null) ?? true
  const totalPendientes = datos?.filas.filter(f => elegible(f) && f.supletorio === null).length ?? 0

  async function ejecutar(accion: Accion) {
    if (!supabase || !datos || guardando || (accion === 'guardar' && (!sucio || hayInvalidas))) return
    setGuardando(true)
    setMensaje(null)
    try {
      const { data, error } = await supabase.rpc('gestionar_cierre_anual', {
        p_periodo: periodo, p_curso: curso, p_paralelo: paralelo, p_asignatura: asignatura, p_accion: accion,
        p_revision: datos.revision, p_notas: accion === 'guardar' ? notas : {}, p_motivo: accion === 'reabrir' ? motivo.trim() : null,
      })
      if (error || !data) {
        const texto = error && ['40001','P0001','42501'].includes(error.code) ? error.message : 'No se pudo guardar el cierre. Intenta de nuevo.'
        setMensaje({ ok: false, texto })
        return
      }
      setDatos(data as Cierre)
      setCambios({})
      setConfirmar(null)
      setMotivo('')
      setMensaje({ ok: true, texto: {
        abrir: 'El registro de supletorios quedó abierto.',
        recalcular: 'Se actualizaron las notas trimestrales del cierre.',
        guardar: 'Supletorios guardados.',
        cerrar: 'El cierre definitivo quedó registrado.',
        reabrir: 'Se reabrió el registro de supletorios.',
      }[accion] })
    } catch {
      setMensaje({ ok: false, texto: 'No se pudo confirmar el guardado. Actualiza el cierre para comprobar el resultado.' })
    } finally { setGuardando(false) }
  }

  const botones: { accion: Exclude<Accion, 'guardar'>; texto: string; bloqueado?: boolean }[] = datos?.estado === 'cerrado'
    ? [{ accion: 'reabrir', texto: 'Reabrir registro' }]
    : datos?.estado === 'supletorios'
      ? [{ accion: 'recalcular', texto: 'Actualizar notas del cierre' }, { accion: 'cerrar', texto: 'Cerrar definitivamente', bloqueado: totalPendientes > 0 }]
      : [{ accion: 'abrir', texto: 'Abrir supletorios', bloqueado: faltaNota || !datos?.filas.length }]
  const textosConfirmar = {
    abrir: 'Se guardarán las tres notas trimestrales de cada estudiante activo y se habilitará el registro del supletorio.',
    recalcular: 'Se cargarán las notas y nómina actuales. Si cambia el promedio anual de un estudiante, revisa y vuelve a registrar su supletorio.',
    cerrar: 'El resultado de la materia quedará listo para el reporte anual.',
    reabrir: 'Indica el motivo de la corrección. Quedará registrado en el historial.',
  }

  return <section className="grades-directory cierre-anual">
    <header className="grades-directory-header">
      <div><h2>Cierre anual y supletorios</h2><p>{titulo}</p></div>
      <button type="button" className="grades-secondary-button" disabled={cargando || guardando || !!confirmar}
        onClick={() => {
          if (sucio && !window.confirm('Se descartarán los cambios sin guardar. ¿Deseas continuar?')) return
          setCambios({}); setVersion(v => v + 1)
        }}>{sucio ? 'Descartar y actualizar' : 'Actualizar'}</button>
    </header>
    {mensaje && <p role={mensaje.ok ? 'status' : 'alert'} className={'grades-message grades-feedback ' + (mensaje.ok ? 'ok' : 'error')}>{mensaje.texto}</p>}
    {cargando ? <p className="grades-message" role="status">Cargando cierre anual…</p> : datos && <>
      <div className="cierre-anual-herramientas">
        <strong>{{ borrador: 'Cierre ordinario pendiente', supletorios: 'Supletorios abiertos', cerrado: 'Cierre definitivo' }[datos.estado]}</strong>
        <span>{totalPendientes} {totalPendientes === 1 ? 'supletorio pendiente' : 'supletorios pendientes'}</span>
        <label><input type="checkbox" checked={pendientes} onChange={e => setPendientes(e.target.checked)} /> Solo pendientes</label>
      </div>
      <div className="cierre-anual-herramientas">
        {canManage && datos.editable && botones.map(b => <button key={b.accion} type="button" className="grades-secondary-button"
          disabled={guardando || sucio || !!confirmar || b.bloqueado} onClick={() => setConfirmar(b.accion)}>{b.texto}</button>)}
        {datos.editable && datos.estado === 'supletorios' && <button type="button" className="grades-secondary-button grades-save"
          disabled={!editar || !sucio || hayInvalidas || !!confirmar} onClick={() => void ejecutar('guardar')}>Guardar supletorios</button>}
      </div>
      {confirmar && <div className="cierre-anual-confirmar" role="group" aria-label="Confirmar cambio de cierre">
        <p>{textosConfirmar[confirmar]}</p>
        {confirmar === 'reabrir' && <label>Motivo de reapertura<textarea maxLength={500} value={motivo}
          disabled={guardando} onChange={e => setMotivo(e.target.value)} /></label>}
        <div className="cierre-anual-herramientas">
          <button type="button" className="grades-secondary-button" disabled={guardando} onClick={() => { setConfirmar(null); setMotivo('') }}>Cancelar</button>
          <button type="button" className="grades-secondary-button grades-save"
            disabled={guardando || (confirmar === 'reabrir' && motivo.trim().length < 5)}
            onClick={() => void ejecutar(confirmar)}>{guardando ? 'Guardando…' : 'Confirmar'}</button>
        </div>
      </div>}
      {datos.estado === 'borrador' && <p className="grades-message">{faltaNota
        ? 'Completa las notas de los tres trimestres. Rectorado podrá abrir los supletorios al terminar.'
        : 'Rectorado debe abrir el registro para habilitar el ingreso de las notas de supletorio.'}</p>}
      <div className="grades-table-wrap" tabIndex={0} role="region" aria-label="Consolidado anual">
        <table className="grades-table" aria-label="Notas anuales y supletorios">
          <thead><tr>{['N.º','Estudiante','T1','T2','T3','Promedio anual','Supletorio','Nota definitiva','Estado'].map(c => <th key={c} scope="col" className={c === 'N.º' ? 'grades-numero' : undefined}>{c}</th>)}</tr></thead>
          <tbody>{datos.filas.map((f, i) => {
            if (pendientes && (!elegible(f) || f.supletorio !== null)) return null
            const valor = cambios[f.id] ?? (typeof f.supletorio === 'number' ? mostrarNota(f.supletorio) : f.supletorio ?? '')
            return <tr key={f.id}>
              <td className="grades-numero">{i + 1}</td>
              <th scope="row">{f.nombre} <small>{f.codigo}</small></th>
              {[f.t1,f.t2,f.t3,f.promedio].map((n,i) => <td key={i}>{mostrarNota(n)}</td>)}
              <td>{elegible(f) && datos.estado === 'supletorios' && datos.editable ? <div className="cierre-anual-nota">
                <input aria-label={'Nota de supletorio de ' + f.nombre} inputMode="decimal" placeholder="0–10"
                  aria-invalid={valor !== 'NR' && notaDeEntrada(valor) === undefined} value={valor === 'NR' ? '' : valor}
                  disabled={!editar || valor === 'NR' || !!confirmar} onChange={e => setCambios(c => ({ ...c, [f.id]: e.target.value }))} />
                <label><input type="checkbox" checked={valor === 'NR'} disabled={!editar || !!confirmar}
                  onChange={e => setCambios(c => ({ ...c, [f.id]: e.target.checked ? 'NR' : '' }))} /> No rindió</label>
              </div> : f.supletorio === 'NR' ? 'No rindió' : mostrarNota(f.supletorio)}</td>
              <td>{mostrarNota(f.definitiva)}</td>
              <td>{Object.hasOwn(cambios,f.id) ? 'Cambio sin guardar' : estadoDeFila(f,esMedia)}</td>
            </tr>
          })}</tbody>
        </table>
      </div>
      {(!datos.filas.length || (pendientes && totalPendientes === 0)) && <p className="grades-message">
        {pendientes ? 'No hay supletorios pendientes.' : 'No hay estudiantes activos en esta nómina.'}
      </p>}
      {hayInvalidas && <p className="grades-message grades-feedback error" role="alert">Ingresa una nota entre 0 y 10 con hasta dos decimales.</p>}
    </>}
  </section>
}
