import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { DocumentoEntorno, type EntornoDocumento } from '../../src/components/DocumentoEntorno'
import { LogosDeConsulta } from '../../src/components/LogosProvider'
import { bindDocumentClient } from './documentClient'
import { preparePilotDocument } from './documentMarkup'
import { OfflineGradeDocument } from './OfflineGradeDocument'
import type { AuthorizedAttendanceConnection } from './localAttendance'
import type { PilotIdentity } from './pilotAuthentication'

const BoletinesPage = lazy(() => import('../../src/components/BoletinesPage'))
const CertificadosPage = lazy(() => import('../../src/components/CertificadosPage'))
const DetalleNotasPage = lazy(() => import('../../src/components/DetalleNotasPage'))
const vistas = [
  {id: 'reports', label: 'Boletines y reportes'},
  {id: 'certificates', label: 'Consulta de certificados'},
  {id: 'detail', label: 'Detalle de notas'},
  {id: 'offline', label: 'Datos descargados'},
] as const
type Vista = typeof vistas[number]['id']

const logos = {institucional: '', mineduc: ''}

function base64(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const data = typeof reader.result === 'string' ? reader.result.split(',')[1] : undefined
      if (data) resolve(data)
      else reject(new Error('Archivo sin contenido.'))
    }
    reader.onerror = () => reject(new Error('No se pudo codificar el archivo.'))
    reader.readAsDataURL(blob)
  })
}

export function PilotDocuments({ portal, online, identity, choices }: {
  portal: AuthorizedAttendanceConnection; online: boolean; identity?: PilotIdentity; choices: Map<string, string>
}) {
  const live = online && Boolean(identity)
  const [view, setView] = useState<Vista>(() =>
    vistas.find(item => item.id === choices.get('documento-vista'))?.id ?? (live ? 'reports' : 'offline'))
  const [connected, setConnected] = useState<AuthorizedAttendanceConnection>()
  const institution = useMemo(() => ({nombre: identity?.institution.name ?? '', codigo_amie: null}), [identity?.institution.name])
  const menu = live ? view : 'offline'
  const consultOnline = live && menu !== 'offline'
  useEffect(() => {
    if (!consultOnline) {
      setConnected(undefined)
      return
    }
    const clear = bindDocumentClient(input => portal.readDocument(input))
    setConnected(portal)
    return clear
  }, [consultOnline, portal])

  const entorno = useMemo<EntornoDocumento>(() => ({
    elecciones: choices, preparar: preparePilotDocument, limiteSesiones: 30,
    async exportar(accion, titulo, html) {
      if (accion === 'saveExcel' || accion === 'shareExcel') {
        const { generarExcelBoletin } = await import('../../src/features/boletines/excel')
        const contenido = await generarExcelBoletin(html, titulo)
        const response = await portal.nativeDocumentOutput({action: accion, title: titulo, base64: await base64(contenido)})
        return response.status === 'saved' ? 'Archivo Excel guardado.'
          : response.status === 'cancelled' ? 'Exportación cancelada.' : ''
      }
      const response = await portal.nativeDocumentOutput({action: accion, title: titulo, html})
      return response.status === 'saved' ? 'Archivo PDF guardado.'
        : response.status === 'cancelled' ? 'Exportación cancelada.' : ''
    },
  }), [choices, portal])

  return <section className="pilot-documentos" aria-label="Documentos">
    <div className="card form-stack">
      <label>Tipo de consulta<select value={menu} onChange={event => {
        const choice = vistas.find(item => item.id === event.currentTarget.value)?.id
        if (choice) { choices.set('documento-vista', choice); setView(choice) }
      }}>
        {vistas.map(item => <option key={item.id} value={item.id} disabled={!live && item.id !== 'offline'}>{item.label}</option>)}
      </select></label>
      {!live && <p role="status">Los boletines, reportes y consultas de certificados requieren una sesión verificada en línea.</p>}
      {menu === 'certificates' && <p>Este perfil docente permite consultar sus asignaturas. La emisión requiere autorización institucional.</p>}
    </div>
    {menu === 'offline' ? <OfflineGradeDocument portal={portal} />
      : connected === portal ? <DocumentoEntorno.Provider value={entorno}><LogosDeConsulta logos={logos}>
        <Suspense fallback={<p role="status">Cargando documentos…</p>}>
          {menu === 'reports' ? <BoletinesPage institucion={institution} canManage={false} />
            : menu === 'certificates' ? <CertificadosPage institucion={institution} canManage={false} />
            : <DetalleNotasPage institucion={institution} />}
        </Suspense>
      </LogosDeConsulta></DocumentoEntorno.Provider>
      : <p role="status">Preparando la consulta autorizada…</p>}
  </section>
}
