import { useSyncExternalStore } from 'react'

const CONSULTA = '(max-width: 767px)'

const suscribir = (avisar: () => void) => {
  const m = window.matchMedia?.(CONSULTA)
  m?.addEventListener('change', avisar)
  return () => m?.removeEventListener('change', avisar)
}

/** Por debajo de este ancho el menú se abre por encima de la pantalla. */
export const useIsMobile = () => useSyncExternalStore(suscribir, () => !!window.matchMedia?.(CONSULTA).matches)
