import { useRef, useState } from 'react'
import { Copy, Link2 } from 'lucide-react'
import { crearEnlace, revocarEnlace, type SeleccionFirmas } from '../features/certificados/enlaces'

const fechaCorta = new Intl.DateTimeFormat('es-EC', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Guayaquil',
})

const publico = import.meta.env.VITE_PREPRODUCCION === 'true'

export function CompartirCertificado({ matricula, corte, firmas }: { matricula: string; corte: string; firmas: SeleccionFirmas }) {
  const [enlace, setEnlace] = useState<Awaited<ReturnType<typeof crearEnlace>> | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const [error, setError] = useState('')
  const campo = useRef<HTMLInputElement>(null)

  async function gestionar(accion: 'crear' | 'revocar') {
    setOcupado(true)
    setMensaje('')
    setError('')
    try {
      if (accion === 'crear') {
        setEnlace(await crearEnlace(matricula, corte, firmas))
        setMensaje('Enlace listo para compartir.')
      } else {
        const eliminado = await revocarEnlace(matricula, corte)
        setEnlace(null)
        setMensaje(eliminado ? 'Enlace desactivado.' : 'Este certificado no tiene un enlace activo.')
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Intenta nuevamente.')
    } finally {
      setOcupado(false)
    }
  }

  async function copiar(whatsapp = false) {
    if (!enlace) return
    try {
      await navigator.clipboard.writeText(whatsapp
        ? `Estimado representante, consulte el certificado en este enlace hasta el ${fechaCorta.format(new Date(enlace.venceEn))} (hora de Ecuador continental): ${enlace.url}`
        : enlace.url)
      setMensaje(whatsapp ? 'Mensaje copiado.' : 'Enlace copiado.')
    } catch {
      campo.current?.focus()
      campo.current?.select()
      setMensaje('Enlace seleccionado. Usa la opción Copiar de tu navegador.')
    }
  }

  return <details className="grades-directory certificado-compartir">
    <summary>Compartir enlace del certificado</summary>
    <div className="certificado-compartir-cuerpo">
      <p>{publico
        ? 'Cualquier persona que reciba el enlace podrá consultar el certificado durante siete días. Compártelo directamente con el representante legal autorizado.'
        : 'El representante debe ingresar con su cuenta verificada y vinculada a la matrícula. El enlace dura siete días.'}
        {' '}Cada enlace nuevo reemplaza el anterior para este estudiante y corte.</p>
      <div className="boletines-acciones">
        <button type="button" className="teachers-primary-button" disabled={ocupado} onClick={() => void gestionar('crear')}>
          <Link2 size={16} /> {enlace ? 'Generar nuevo enlace' : 'Generar enlace'}
        </button>
        <button type="button" className="grades-secondary-button" disabled={ocupado} onClick={() => void gestionar('revocar')}>
          Desactivar enlace
        </button>
      </div>
      {enlace && <>
        <div className="certificado-enlace">
          <input className="grades-filter" ref={campo} aria-label="Enlace del certificado" value={enlace.url}
            readOnly onFocus={e => e.currentTarget.select()} />
          <button type="button" className="grades-secondary-button" disabled={ocupado} onClick={() => void copiar()}>
            <Copy size={16} /> Copiar enlace
          </button>
        </div>
        {publico && <button type="button" className="grades-secondary-button" disabled={ocupado} onClick={() => void copiar(true)}>
          <Copy size={16} /> Copiar mensaje para WhatsApp
        </button>}
        <p>Vence el {fechaCorta.format(new Date(enlace.venceEn))} (hora de Ecuador continental).</p>
      </>}
      {mensaje && <p role="status">{mensaje}</p>}
      {error && <p role="alert">{error}</p>}
    </div>
  </details>
}
