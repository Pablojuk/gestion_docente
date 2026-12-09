import { useEffect, useState } from 'react'
import type { Carga } from './PanelDocumento'

export function useDocumentoCompartido<T>(
  token: string,
  leer: (token: string, signal: AbortSignal) => Promise<T | null>,
  vencimiento: (datos: T) => string,
) {
  const [carga, setCarga] = useState<Carga<T | null>>({ estado: 'cargando' })
  const [intento, setIntento] = useState(0)

  useEffect(() => {
    setCarga({ estado: 'cargando' })
    let solicitud: AbortController | undefined
    let reloj: number | undefined
    let ultimaLectura = 0
    const verificar = () => {
      if (document.hidden || solicitud || Date.now() - ultimaLectura < 3000) return
      const actual = new AbortController()
      solicitud = actual
      ultimaLectura = Date.now()
      void leer(token, actual.signal).then(datos => {
        if (actual.signal.aborted) return
        const restante = datos ? Date.parse(vencimiento(datos)) - Date.now() : 0
        window.clearTimeout(reloj)
        setCarga({ estado: 'lista', datos: restante > 0 ? datos : null })
        if (restante > 0) reloj = window.setTimeout(() => setCarga({ estado: 'lista', datos: null }), restante)
      }, error => {
        if (actual.signal.aborted) return
        window.clearTimeout(reloj)
        setCarga({ estado: 'error', mensaje: error instanceof Error ? error.message : 'Intenta nuevamente.' })
      }).finally(() => { if (solicitud === actual) solicitud = undefined })
    }
    verificar()
    const intervalo = window.setInterval(verificar, 60_000)
    document.addEventListener('visibilitychange', verificar)
    window.addEventListener('focus', verificar)
    window.addEventListener('pageshow', verificar)
    return () => {
      solicitud?.abort()
      window.clearTimeout(reloj)
      window.clearInterval(intervalo)
      document.removeEventListener('visibilitychange', verificar)
      window.removeEventListener('focus', verificar)
      window.removeEventListener('pageshow', verificar)
    }
  }, [token, leer, vencimiento, intento])

  return { carga, reintentar: () => setIntento(n => n + 1) }
}
