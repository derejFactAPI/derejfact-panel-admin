import { useCallback, useLayoutEffect, useRef, type ChangeEvent } from 'react'
import { MASCARAS } from '@/lib/mascaras'

const cuenta = (s: string) => s.replace(/[^\p{L}\d.+]/gu, '').length

/** Pone los separadores mientras se escribe sin mover el cursor de sitio. */
export function useMascara(tipo: keyof typeof MASCARAS, valor: string, alCambiar: (valor: string) => void, refExterna?: (el: HTMLInputElement | null) => void) {
  const entrada = useRef<HTMLInputElement>(null)
  const pendiente = useRef<number | null>(null)
  const { limpiar, mostrar } = MASCARAS[tipo]
  const value = mostrar(valor)

  useLayoutEffect(() => {
    const el = entrada.current
    const faltan = pendiente.current
    pendiente.current = null
    if (!el || faltan === null || document.activeElement !== el) return
    let i = 0
    while (i < el.value.length && cuenta(el.value.slice(0, i)) < faltan) i++
    el.setSelectionRange(i, i)
  })

  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    const { value: texto, selectionStart } = e.target
    const pos = selectionStart ?? texto.length
    pendiente.current = pos === texto.length ? Infinity : cuenta(texto.slice(0, pos))
    // La coma del teclado numérico es el punto decimal: «1500,50» no puede acabar siendo 150,050.
    const { data, inputType } = e.nativeEvent as InputEvent
    const conPunto = tipo === 'importe' && ((data === ',' && !texto.includes('.')) || (inputType === 'insertFromPaste' && /^\d+,\d{1,2}$/.test(texto)))
    const coma = data === ',' ? pos - 1 : texto.indexOf(',')
    alCambiar(limpiar(conPunto ? `${texto.slice(0, coma)}.${texto.slice(coma + 1)}` : texto))
  }
  const ref = useCallback((el: HTMLInputElement | null) => {
    entrada.current = el
    refExterna?.(el)
  }, [refExterna])
  return { ref, value, onChange }
}
