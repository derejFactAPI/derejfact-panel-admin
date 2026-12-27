import { useEffect, useState } from 'react'

/** Distinta de la del panel anterior (df_theme), para no heredar su tema oscuro en la misma dirección. */
export const CLAVE = 'df_tema'
const leer = () => {
  const guardado = localStorage.getItem(CLAVE)
  return guardado === 'dark' || guardado === 'light' ? guardado : 'light'
}

export function useTema() {
  const [tema, setTema] = useState<'light' | 'dark'>(leer)
  useEffect(() => {
    document.documentElement.dataset.theme = tema
    localStorage.setItem(CLAVE, tema)
  }, [tema])
  return { tema, cambiar: () => setTema(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark') }
}
