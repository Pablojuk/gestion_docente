import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { cargarLogos, guardarLogo, logosOriginales, type Logos, type TipoLogo } from '../lib/logos'

const LogosContext = createContext<{
  logos: Logos
  cambiarLogo: (tipo: TipoLogo, archivo: File) => Promise<void>
}>({ logos: logosOriginales, cambiarLogo: async () => {} })

export function LogosProvider({ children }: { children: ReactNode }) {
  const [logos, setLogos] = useState(logosOriginales)
  useEffect(() => {
    const solicitud = new AbortController()
    void cargarLogos(solicitud.signal).then(actuales => {
      if (!solicitud.signal.aborted) setLogos(vigentes => ({
        institucional: vigentes.institucional === logosOriginales.institucional ? actuales.institucional : vigentes.institucional,
        mineduc: vigentes.mineduc === logosOriginales.mineduc ? actuales.mineduc : vigentes.mineduc,
      }))
    }).catch(() => {})
    return () => solicitud.abort()
  }, [])

  async function cambiarLogo(tipo: TipoLogo, archivo: File) {
    const url = await guardarLogo(tipo, archivo)
    setLogos(actuales => ({ ...actuales, [tipo]: url }))
  }

  return <LogosContext.Provider value={{ logos, cambiarLogo }}>{children}</LogosContext.Provider>
}

export const useLogos = () => useContext(LogosContext)

export function LogosDeConsulta({ logos, children }: {logos: Logos; children: ReactNode}) {
  return <LogosContext.Provider value={{logos, cambiarLogo: async () => {}}}>{children}</LogosContext.Provider>
}
