import { createContext, useContext, useState } from 'react'

export type SalidaDocumento = 'print' | 'savePdf' | 'sharePdf' | 'saveExcel' | 'shareExcel'
export interface EntornoDocumento {
  limiteSesiones: number
  elecciones: Map<string, string>
  preparar(html: string): string
  exportar(accion: SalidaDocumento, nombre: string, html: string): Promise<string>
}

export const DocumentoEntorno = createContext<EntornoDocumento | null>(null)
export const useEntornoDocumento = () => useContext(DocumentoEntorno)

export function useEleccionDocumento(clave: string, inicial = '') {
  const entorno = useEntornoDocumento()
  const [valor, actualizar] = useState(() => entorno?.elecciones.get(clave) ?? inicial)
  function cambiar(siguiente: string) {
    entorno?.elecciones.set(clave, siguiente)
    actualizar(siguiente)
  }
  return [valor, cambiar] as const
}
