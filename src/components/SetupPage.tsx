import { useState } from 'react'
import { Check, Clipboard, Database, ExternalLink, ShieldCheck } from 'lucide-react'

const envSnippet = `VITE_SUPABASE_URL=https://pvfmyvymhwrwaqtzmmho.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=PEGA_AQUI_TU_CLAVE_PUBLICABLE`

export function SetupPage() {
  const [copied, setCopied] = useState(false)

  async function copySnippet() {
    try {
      await navigator.clipboard.writeText(envSnippet)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2200)
    } catch {
      setCopied(false)
    }
  }

  return (
    <main className="setup-screen">
      <section className="setup-card">
        <div className="setup-brand">
          <img className="brand-crest setup-crest" src={`${import.meta.env.BASE_URL}assets/ueeh-logo.webp`} alt="Escudo de la Unidad Educativa Emiliano Hinostroza" />
          <div>
            <strong>Gestión Docente</strong>
            <span>PLATAFORMA ACADÉMICA</span>
          </div>
        </div>

        <div className="setup-illustration"><Database size={31} /></div>
        <span className="eyebrow">CONFIGURACIÓN INICIAL</span>
        <h1>Conecta tu espacio académico</h1>
        <p className="setup-description">
          La aplicación web está preparada. Para activar el inicio de sesión,
          falta configurar la clave publicable del proyecto Supabase.
        </p>

        <div className="setup-steps">
          <div className="setup-step">
            <span>1</span>
            <div>
              <strong>Abre las claves de Supabase</strong>
              <p>Entra al proyecto y copia la clave <code>sb_publishable_...</code>.</p>
              <a
                href="https://supabase.com/dashboard/project/pvfmyvymhwrwaqtzmmho/settings/api-keys"
                target="_blank"
                rel="noreferrer"
              >
                Abrir configuración de API <ExternalLink size={13} />
              </a>
            </div>
          </div>
          <div className="setup-step">
            <span>2</span>
            <div>
              <strong>Crea el archivo local <code>.env.local</code></strong>
              <p>Colócalo en la raíz del proyecto, junto a <code>package.json</code>.</p>
              <div className="code-snippet"><pre>{envSnippet}</pre></div>
              <button className="copy-button" type="button" onClick={copySnippet}>
                {copied ? <Check size={14} /> : <Clipboard size={14} />}
                {copied ? 'Copiado' : 'Copiar configuración'}
              </button>
            </div>
          </div>
          <div className="setup-step">
            <span>3</span>
            <div>
              <strong>Reinicia el servidor de desarrollo</strong>
              <p>Ejecuta <code>npm run dev</code> y abre <code>http://localhost:5173/gestion_docente/</code> para cargar las variables.</p>
            </div>
          </div>
        </div>

        <div className="security-note">
          <ShieldCheck size={18} />
          <p>
            Utiliza únicamente la clave publicable en el frontend. Nunca incluyas
            una clave secreta o <code>service_role</code> en archivos <code>VITE_*</code>.
          </p>
        </div>
        <div className="setup-footer"><img className="ministry-logo setup-ministry-logo" src={`${import.meta.env.BASE_URL}assets/ministerio-logo.png`} alt="Ministerio de Educación, Deporte y Cultura del Ecuador" /><span>Unidad Educativa Emiliano Hinostroza · AMIE 01H01289</span><span>Proyecto Supabase · pvfmyvymhwrwaqtzmmho</span></div>
      </section>
    </main>
  )
}
