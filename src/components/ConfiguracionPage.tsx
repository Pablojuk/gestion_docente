import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  AlertCircle, CheckCircle2, Clock3, Image as ImageIcon, MapPin,
  Save, ShieldCheck, SlidersHorizontal, UserRound,
} from 'lucide-react'
import { supabase } from '../lib/supabase'

type InstitutionForm = {
  nombre: string
  codigo_amie: string
  pais: string
  provincia: string
  canton: string
  ciudad: string
  distrito: string
  parroquia: string
  direccion: string
  sostenimiento: string
  modalidad: string
  jornada: string
  horario_docente: string
  horario_estudiantes: string
  rector: string
  vicerrector: string
  inspector: string
}

type SystemForm = {
  escala_minima: string
  escala_maxima: string
  correo_recuperacion: string
  primer_uso_completado: boolean
}

const emptyInstitution: InstitutionForm = {
  nombre: '', codigo_amie: '', pais: '', provincia: '', canton: '', ciudad: '',
  distrito: '', parroquia: '', direccion: '', sostenimiento: '', modalidad: '',
  jornada: '', horario_docente: '', horario_estudiantes: '', rector: '',
  vicerrector: '', inspector: '',
}

const emptySystem: SystemForm = {
  escala_minima: '0', escala_maxima: '10', correo_recuperacion: '',
  primer_uso_completado: false,
}

const institutionFields: { key: keyof InstitutionForm; label: string; placeholder?: string }[] = [
  { key: 'nombre', label: 'Nombre oficial de la institución' },
  { key: 'codigo_amie', label: 'Código AMIE' },
  { key: 'pais', label: 'País' },
  { key: 'provincia', label: 'Provincia' },
  { key: 'canton', label: 'Cantón' },
  { key: 'ciudad', label: 'Ciudad' },
  { key: 'distrito', label: 'Distrito educativo' },
  { key: 'parroquia', label: 'Parroquia' },
  { key: 'direccion', label: 'Dirección / comunidad' },
  { key: 'sostenimiento', label: 'Sostenimiento' },
  { key: 'modalidad', label: 'Modalidad' },
  { key: 'jornada', label: 'Jornada' },
]

function errorMessage(error: unknown) {
  if (error && typeof error === 'object' && 'message' in error) {
    return String(error.message)
  }
  return 'Ocurrió un error inesperado. Intenta nuevamente.'
}

export function ConfiguracionPage({ onInstitutionUpdated }: { onInstitutionUpdated?: (institution: { nombre: string; codigo_amie: string }) => void }) {
  const [institution, setInstitution] = useState<InstitutionForm>(emptyInstitution)
  const [system, setSystem] = useState<SystemForm>(emptySystem)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [savingInstitution, setSavingInstitution] = useState(false)
  const [savingSystem, setSavingSystem] = useState(false)
  const [institutionFeedback, setInstitutionFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [systemFeedback, setSystemFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const loadConfiguration = useCallback(async () => {
    if (!supabase) {
      setLoadError('La conexión con Supabase no está configurada.')
      setLoading(false)
      return
    }

    setLoading(true)
    setLoadError('')
    const [institutionResult, systemResult] = await Promise.all([
      supabase.from('institucion').select('*').eq('singleton', true).maybeSingle(),
      supabase.from('configuracion_sistema').select('*').eq('id', 1).maybeSingle(),
    ])

    if (institutionResult.error || systemResult.error) {
      setLoadError(
        'No se pudo consultar la configuración. Verifica que tu usuario tenga un rol institucional activo y permisos de lectura.',
      )
      setLoading(false)
      return
    }

    if (!institutionResult.data || !systemResult.data) {
      setLoadError(
        'No hay una configuración institucional accesible para esta cuenta. Verifica el usuario y sus permisos en Supabase.',
      )
      setLoading(false)
      return
    }

    const row = institutionResult.data
    setInstitution({
      nombre: row.nombre ?? '',
      codigo_amie: row.codigo_amie ?? '',
      pais: row.pais ?? '',
      provincia: row.provincia ?? '',
      canton: row.canton ?? '',
      ciudad: row.ciudad ?? '',
      distrito: row.distrito ?? '',
      parroquia: row.parroquia ?? '',
      direccion: row.direccion ?? '',
      sostenimiento: row.sostenimiento ?? '',
      modalidad: row.modalidad ?? '',
      jornada: row.jornada ?? '',
      horario_docente: row.horario_docente ?? '',
      horario_estudiantes: row.horario_estudiantes ?? '',
      rector: row.rector ?? '',
      vicerrector: row.vicerrector ?? '',
      inspector: row.inspector ?? '',
    })
    setSystem({
      escala_minima: String(systemResult.data.escala_minima ?? 0),
      escala_maxima: String(systemResult.data.escala_maxima ?? 10),
      correo_recuperacion: systemResult.data.correo_recuperacion ?? '',
      primer_uso_completado: Boolean(systemResult.data.primer_uso_completado),
    })
    setLoading(false)
  }, [])

  useEffect(() => {
    void loadConfiguration()
  }, [loadConfiguration])

  function updateInstitution(field: keyof InstitutionForm, value: string) {
    setInstitution(current => ({ ...current, [field]: value }))
    setInstitutionFeedback(null)
  }

  function updateSystem(field: keyof SystemForm, value: string | boolean) {
    setSystem(current => ({ ...current, [field]: value }))
    setSystemFeedback(null)
  }

  async function saveInstitution(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return
    if (!institution.nombre.trim() || !institution.codigo_amie.trim()) {
      setInstitutionFeedback({ type: 'error', text: 'El nombre institucional y el código AMIE son obligatorios.' })
      return
    }

    setSavingInstitution(true)
    setInstitutionFeedback(null)
    const { error } = await supabase
      .from('institucion')
      .update({ ...institution, updated_at: new Date().toISOString() })
      .eq('singleton', true)

    if (error) {
      setInstitutionFeedback({ type: 'error', text: errorMessage(error) })
    } else {
      onInstitutionUpdated?.({ nombre: institution.nombre, codigo_amie: institution.codigo_amie })
      setInstitutionFeedback({ type: 'success', text: 'Los datos institucionales se guardaron correctamente.' })
    }
    setSavingInstitution(false)
  }

  async function saveSystem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return
    const minimum = Number(system.escala_minima)
    const maximum = Number(system.escala_maxima)
    const validEmail = !system.correo_recuperacion.trim()
      || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(system.correo_recuperacion.trim())

    if (!Number.isFinite(minimum) || !Number.isFinite(maximum) || minimum >= maximum) {
      setSystemFeedback({ type: 'error', text: 'La escala mínima debe ser menor que la escala máxima.' })
      return
    }
    if (!validEmail) {
      setSystemFeedback({ type: 'error', text: 'Ingresa un correo de recuperación válido.' })
      return
    }

    setSavingSystem(true)
    setSystemFeedback(null)
    const { error } = await supabase
      .from('configuracion_sistema')
      .update({
        escala_minima: minimum,
        escala_maxima: maximum,
        correo_recuperacion: system.correo_recuperacion.trim() || null,
        primer_uso_completado: system.primer_uso_completado,
        updated_at: new Date().toISOString(),
      })
      .eq('id', 1)

    if (error) {
      setSystemFeedback({ type: 'error', text: errorMessage(error) })
    } else {
      setSystemFeedback({ type: 'success', text: 'Los parámetros del sistema se guardaron correctamente.' })
    }
    setSavingSystem(false)
  }

  return (
    <section className="settings-page">
      <div className="settings-heading">
        <div>
          <span className="eyebrow">ADMINISTRACIÓN · UEEH</span>
          <h1>Configuración institucional</h1>
          <p>Administra la información oficial que se utilizará en la plataforma y en los documentos académicos.</p>
        </div>
        <div className="settings-secure"><ShieldCheck size={17} /><span>Protegido por permisos de Supabase</span></div>
      </div>

      {loading ? (
        <div className="settings-loading"><span className="loading-mark" /><p>Cargando datos institucionales…</p></div>
      ) : loadError ? (
        <div className="settings-access-error">
          <AlertCircle size={21} />
          <div><strong>No se pudo abrir la configuración</strong><p>{loadError}</p><button type="button" onClick={() => void loadConfiguration()}>Reintentar consulta</button></div>
        </div>
      ) : (
        <>
          <form className="settings-section" onSubmit={saveInstitution}>
            <div className="settings-section-heading">
              <div className="settings-section-icon"><MapPin size={19} /></div>
              <div><h2>Datos de la institución</h2><p>Identificación oficial, ubicación y características del establecimiento.</p></div>
              <span className="settings-section-index">01</span>
            </div>
            <div className="settings-fields-grid">
              {institutionFields.map(field => (
                <label className={field.key === 'nombre' || field.key === 'direccion' ? 'settings-field wide' : 'settings-field'} key={field.key}>
                  <span>{field.label}{(field.key === 'nombre' || field.key === 'codigo_amie') && <b>*</b>}</span>
                  <input
                    value={institution[field.key]}
                    onChange={event => updateInstitution(field.key, event.target.value)}
                    placeholder={field.placeholder ?? 'Escribe aquí'}
                    required={field.key === 'nombre' || field.key === 'codigo_amie'}
                  />
                </label>
              ))}
            </div>
            <div className="settings-subheading"><Clock3 size={17} /><div><strong>Horarios institucionales</strong><span>Referencia para la planificación de la jornada.</span></div></div>
            <div className="settings-fields-grid two">
              <label className="settings-field"><span>Horario de docentes</span><input value={institution.horario_docente} onChange={event => updateInstitution('horario_docente', event.target.value)} placeholder="Ej. 07h20 a 13h20" /></label>
              <label className="settings-field"><span>Horario de estudiantes</span><input value={institution.horario_estudiantes} onChange={event => updateInstitution('horario_estudiantes', event.target.value)} placeholder="Ej. 07h30 a 13h15" /></label>
            </div>
            <div className="settings-subheading"><UserRound size={17} /><div><strong>Autoridades institucionales</strong><span>Los nombres se podrán insertar en certificados y reportes.</span></div></div>
            <div className="settings-fields-grid">
              <label className="settings-field"><span>Rector / autoridad principal</span><input value={institution.rector} onChange={event => updateInstitution('rector', event.target.value)} placeholder="Nombre y cargo" /></label>
              <label className="settings-field"><span>Vicerrector</span><input value={institution.vicerrector} onChange={event => updateInstitution('vicerrector', event.target.value)} placeholder="Nombre y cargo" /></label>
              <label className="settings-field"><span>Inspector</span><input value={institution.inspector} onChange={event => updateInstitution('inspector', event.target.value)} placeholder="Nombre y cargo" /></label>
            </div>
            <div className="settings-form-footer">
              {institutionFeedback && <p className={institutionFeedback.type === 'success' ? 'settings-feedback success' : 'settings-feedback error'}>{institutionFeedback.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}{institutionFeedback.text}</p>}
              <button className="settings-save-button" type="submit" disabled={savingInstitution}>{savingInstitution ? 'Guardando…' : <><Save size={16} /> Guardar datos institucionales</>}</button>
            </div>
          </form>

          <section className="settings-section">
            <div className="settings-section-heading">
              <div className="settings-section-icon"><ImageIcon size={19} /></div>
              <div><h2>Identidad gráfica oficial</h2><p>Logotipos institucionales incorporados a la plataforma.</p></div>
              <span className="settings-section-index">02</span>
            </div>
            <div className="settings-brand-assets">
              <div className="settings-brand-asset"><div className="settings-logo-frame"><img src={`${import.meta.env.BASE_URL}assets/ueeh-logo.webp`} alt="Escudo de la Unidad Educativa Emiliano Hinostroza" /></div><div><strong>Escudo UEEH</strong><span>Identidad institucional principal</span><small>Aplicado en acceso y navegación</small></div></div>
              <div className="settings-brand-asset"><div className="settings-logo-frame"><img src={`${import.meta.env.BASE_URL}assets/ministerio-logo.png`} alt="Ministerio de Educación, Deporte y Cultura del Ecuador" /></div><div><strong>Ministerio de Educación</strong><span>Identidad complementaria</span><small>Aplicado en acceso y navegación</small></div></div>
            </div>
            <p className="settings-help-note">Los archivos gráficos están publicados como recursos estáticos del proyecto. La carga y sustitución desde esta pantalla se habilitará al configurar el almacenamiento seguro de archivos.</p>
          </section>

          <form className="settings-section" onSubmit={saveSystem}>
            <div className="settings-section-heading">
              <div className="settings-section-icon"><SlidersHorizontal size={19} /></div>
              <div><h2>Parámetros generales del sistema</h2><p>Define la escala de evaluación y el correo institucional de recuperación.</p></div>
              <span className="settings-section-index">03</span>
            </div>
            <div className="settings-fields-grid two">
              <label className="settings-field"><span>Escala mínima</span><input type="number" step="0.01" value={system.escala_minima} onChange={event => updateSystem('escala_minima', event.target.value)} required /></label>
              <label className="settings-field"><span>Escala máxima</span><input type="number" step="0.01" value={system.escala_maxima} onChange={event => updateSystem('escala_maxima', event.target.value)} required /></label>
              <label className="settings-field wide"><span>Correo de recuperación</span><input type="email" value={system.correo_recuperacion} onChange={event => updateSystem('correo_recuperacion', event.target.value)} placeholder="correo@institucion.edu.ec" /></label>
            </div>
            <label className="settings-check"><input type="checkbox" checked={system.primer_uso_completado} onChange={event => updateSystem('primer_uso_completado', event.target.checked)} /><span><strong>Configuración inicial completada</strong><small>Marca esta opción cuando hayas verificado los datos y parámetros institucionales.</small></span></label>
            <div className="settings-form-footer">
              {systemFeedback && <p className={systemFeedback.type === 'success' ? 'settings-feedback success' : 'settings-feedback error'}>{systemFeedback.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}{systemFeedback.text}</p>}
              <button className="settings-save-button" type="submit" disabled={savingSystem}>{savingSystem ? 'Guardando…' : <><Save size={16} /> Guardar parámetros</>}</button>
            </div>
          </form>
          <div className="settings-security-note"><ShieldCheck size={18} /><p>La base de datos valida los permisos de escritura. Solo los usuarios con rol <code>admin_general</code> o <code>admin_institucional</code> pueden modificar estos datos.</p></div>
        </>
      )}
    </section>
  )
}
