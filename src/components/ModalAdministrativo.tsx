import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'

export function ModalAdministrativo({ className, tituloId, ocupado, cerrar, retorno, children }: {
  className: string
  tituloId: string
  ocupado: boolean
  cerrar: () => void
  retorno?: RefObject<HTMLButtonElement | null>
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)

  useLayoutEffect(() => {
    const dialogo = ref.current
    if (!dialogo) return
    const origen = document.activeElement instanceof HTMLElement ? document.activeElement : null
    dialogo.showModal()
    return () => {
      if (dialogo.open) dialogo.close()
      if (!document.querySelector('dialog[open]')) {
        const destino = origen?.isConnected ? origen : retorno?.current
        destino?.focus({ preventScroll: true })
      }
    }
  }, [retorno])

  return <dialog ref={ref} className={`${className} modal-administrativo`} aria-labelledby={tituloId}
    onCancel={evento => { evento.preventDefault(); if (!ocupado) cerrar() }}>
    {children}
  </dialog>
}
