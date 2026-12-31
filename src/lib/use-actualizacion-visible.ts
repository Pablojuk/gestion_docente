import { useEffect, useLayoutEffect, useRef } from 'react'

export function useActualizacionVisible(ambito: string, disponible: boolean,
  actualizar: (signal: AbortSignal, vigente: () => boolean) => Promise<void>, intervalo: number) {
  const accion = useRef(actualizar)
  const habilitado = useRef(disponible)
  useLayoutEffect(() => {
    accion.current = actualizar
    habilitado.current = disponible
  }, [actualizar, disponible])

  useEffect(() => {
    if (!disponible) return
    let solicitud: AbortController | undefined
    let ultimoInicio = -Infinity
    const consultar = () => {
      if (!habilitado.current || document.visibilityState !== 'visible' || !navigator.onLine || solicitud ||
          performance.now() - ultimoInicio < 4_000) return
      ultimoInicio = performance.now()
      const actual = new AbortController()
      solicitud = actual
      const vigente = () => solicitud === actual && !actual.signal.aborted && habilitado.current
      void accion.current(actual.signal, vigente).catch(() => {
        // La consulta inicial y el reintento manual presentan sus propios errores.
      }).finally(() => { if (solicitud === actual) solicitud = undefined })
    }
    const visibilidad = () => {
      if (document.visibilityState === 'visible') consultar()
      else { solicitud?.abort(); solicitud = undefined }
    }
    const temporizador = window.setInterval(consultar, intervalo)
    window.addEventListener('focus', consultar)
    window.addEventListener('online', consultar)
    document.addEventListener('visibilitychange', visibilidad)
    return () => {
      solicitud?.abort()
      window.clearInterval(temporizador)
      window.removeEventListener('focus', consultar)
      window.removeEventListener('online', consultar)
      document.removeEventListener('visibilitychange', visibilidad)
    }
  }, [ambito, disponible, intervalo])
}
