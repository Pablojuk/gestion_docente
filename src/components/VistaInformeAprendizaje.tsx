import { useCallback, useEffect, useState } from 'react'
import type { AlumnoParcial } from '../features/boletines/parcial'
import type { Institucion } from '../features/boletines/datos'
import type { GrupoCertificado } from '../features/certificados/datos'
import { cargosCertificado, firmaRectorado } from '../features/documentos/firmas'
import { consultarInforme, gestionarInformePublico, renderizarInforme, type ContextoInforme } from '../features/informes/documentos'
import { useLogos } from './LogosProvider'
import { FirmasDocumento, useFirmas, useTutorSugerido } from './FirmasDocumento'
import { PanelDocumento, type Carga } from './PanelDocumento'
import { TextoDocumentoGeneral } from './TextoDocumentoGeneral'
import { TextoInformeParcial } from './VistaInformeParcial'
import { CompartirInforme } from './CompartirInforme'
import { CompartirDocumentoPublico } from './CompartirDocumentoPublico'
import { Share2 } from 'lucide-react'

type Vista = Awaited<ReturnType<typeof consultarInforme>> & { documento: Awaited<ReturnType<typeof renderizarInforme>> }

export function VistaInformeAprendizaje({ contexto, alumno, grupo, institucion, canManage }: {
  contexto: ContextoInforme; alumno: AlumnoParcial; grupo: GrupoCertificado; institucion: Institucion; canManage: boolean
}) {
  const { logos } = useLogos()
  const tutor = useTutorSugerido(contexto.periodo, grupo)
  const firmas = useFirmas({ tutor, rector: firmaRectorado(institucion.rector) })
  const [carga, setCarga] = useState<Carga<Vista>>({ estado: 'cargando' })
  const [version, setVersion] = useState(0)
  const [bloqueado, setBloqueado] = useState(false)
  const [compartirVerificado, setCompartirVerificado] = useState(false)
  const elecciones = firmas.elecciones
  const { matricula, periodo, trimestre, parcial } = contexto

  useEffect(() => {
    const solicitud = new AbortController()
    setCarga({ estado: 'cargando' })
    async function cargar() {
      const resultado = await consultarInforme({ matricula, periodo, trimestre, parcial }, elecciones, solicitud.signal)
      const documento = await renderizarInforme(resultado.informe, logos)
      return { ...resultado, documento }
    }
    void cargar().then(datos => {
      if (!solicitud.signal.aborted) setCarga({ estado: 'lista', datos })
    }, error => {
      if (!solicitud.signal.aborted) setCarga({ estado: 'error', mensaje: error instanceof Error ? error.message : 'No se pudo cargar el informe.' })
    })
    return () => solicitud.abort()
  }, [matricula, periodo, trimestre, parcial, elecciones, logos, version])

  function actualizar() {
    setBloqueado(false)
    setCarga({ estado: 'cargando' })
    setVersion(n => n + 1)
  }

  const vista = carga.estado === 'lista' ? carga.datos : undefined
  const definitivo = vista?.informe.definitivo === true
  const qa = import.meta.env.VITE_PREPRODUCCION === 'true'
  const compartirPublico = qa && import.meta.env.VITE_ENLACES_INFORME_QA === 'true'
  const consultarEnlace = useCallback(() => gestionarInformePublico({ matricula, periodo, trimestre, parcial }, 'estado', {}, ''),
    [matricula, periodo, trimestre, parcial])
  return <>
    <FirmasDocumento cargos={cargosCertificado} control={{ ...firmas, cargando: firmas.cargando || bloqueado }} />
    {vista?.informe.clase === 'parcial' && <TextoInformeParcial informe={vista.informe} alumno={alumno}
      contexto={contexto} actualizado={actualizar} bloquear={setBloqueado} />}
    {vista?.informe.clase === 'trimestral' && trimestre && vista.informe.periodo.estado !== 'cerrado'
      && vista.documento.sugerencia && <TextoDocumentoGeneral
        matricula={matricula} corte={trimestre} tipo="trimestral" texto={vista.informe.texto_general ?? null}
        sugerencia={vista.documento.sugerencia} actualizar={actualizar} bloquear={setBloqueado} />}
    <PanelDocumento titulo="Informe individual de aprendizaje" detalle={alumno.nombre}
      carga={carga.estado === 'lista' ? { estado: 'lista', datos: carga.datos.documento } : carga}
      actualizar={bloqueado ? undefined : actualizar} tipo="informe" soloConsulta={!definitivo || bloqueado}
      acciones={compartirPublico ? <CompartirDocumentoPublico documento="informe" disponible={definitivo && !bloqueado}
        consultar={consultarEnlace}
        crear={() => gestionarInformePublico(contexto, 'crear', elecciones, vista?.revision ?? '')}
        revocar={() => gestionarInformePublico(contexto, 'revocar', {}, '')} /> : qa ?
        <button type="button" className="teachers-primary-button" disabled={!definitivo || bloqueado}
          aria-expanded={compartirVerificado} aria-controls="compartir-informe-verificado"
          onClick={() => setCompartirVerificado(actual => !actual)}><Share2 size={16} /> Compartir informe</button> : undefined}
      estado={bloqueado ? 'Guarda o descarta la edición antes de emitir el informe.'
        : definitivo ? 'Informe disponible para emisión.' : 'Vista provisional · Registros o cierre pendientes.'} />
    {!compartirPublico && vista && <div id="compartir-informe-verificado" hidden={qa && !compartirVerificado}>
      {(!qa || compartirVerificado) && <CompartirInforme contexto={contexto} firmas={elecciones} revision={vista.revision}
        disponible={definitivo && !bloqueado} canManage={canManage} abierto={qa} />}
    </div>}
  </>
}
