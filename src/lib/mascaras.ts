/**
 * Cómo se ve un valor mientras se escribe. El formulario guarda siempre el valor limpio, que es el que
 * espera la API; lo que no encaja se deja tal cual para que el campo explique qué está mal.
 */
export interface Mascara { limpiar: (texto: string) => string; mostrar: (valor: string) => string }

const miles = (s: string) => s.replace(/\B(?=(\d{3})+$)/g, ',')
/** Corta los dígitos en grupos: partir('130000001', [1, 2, 5, 1]) = 1-30-00000-1. */
const partir = (v: string, grupos: number[], union = '-') => {
  let i = 0
  return grupos.map((n) => v.slice(i, (i += n))).filter(Boolean).join(union)
}
const siDigitos = (v: string, max: number, dar: (v: string) => string) => (/^\d+$/.test(v) && v.length <= max ? dar(v) : v)

const fechaVisible = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v.split('-').reverse().join('/') : v)

export const MASCARAS = {
  /** 1,000 */
  entero: { limpiar: (t) => t.replace(/[,\s]/g, ''), mostrar: (v) => (/^\d+$/.test(v) ? miles(v) : v) },
  /** 1,500.00 */
  importe: {
    limpiar: (t) => t.replace(/RD\$|[,\s]/gi, ''),
    mostrar: (v) => {
      const partes = /^(\d+)(\.\d*)?$/.exec(v)
      return partes ? miles(partes[1]!) + (partes[2] ?? '') : v
    },
  },
  /** RNC 1-30-00000-1 o cédula 001-0000000-1 */
  documento: { limpiar: (t) => t.replace(/[-\s]/g, ''), mostrar: (v) => siDigitos(v, 11, (d) => partir(d, d.length > 9 ? [3, 7, 1] : [1, 2, 5, 1])) },
  /** 809-555-1234 */
  telefono: { limpiar: (t) => t.replace(/[-\s()]/g, '').replace(/^\+?1(?=\d{10}$)/, ''), mostrar: (v) => siDigitos(v, 10, (d) => partir(d, [3, 3, 4])) },
  /** 31/12/2026. Una fecha completa y real se guarda como AAAA-MM-DD; a medias, tal como va escrita. */
  fecha: {
    limpiar: (t) => {
      if (esDia(t.trim())) return t.trim()
      const conCeros = t.replace(/[^\d/]/g, '').replace(/^(\d)\//, '0$1/').replace(/^(\d\d)\/(\d)\//, (_, d: string, m: string) => `${d}/0${m}/`)
      const texto = partir(conCeros.replace(/\D/g, '').slice(0, 8), [2, 2, 4], '/')
      const iso = texto.split('/').reverse().join('-')
      return esDia(iso) ? iso : texto
    },
    mostrar: fechaVisible,
  },
} satisfies Record<string, Mascara>

/** AAAA-MM-DD que existe en el calendario: rechaza el 31 de febrero. */
export function esDia(v: string): boolean {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v)
  if (!partes) return false
  const [a, m, d] = partes.slice(1).map(Number) as [number, number, number]
  const f = new Date(a, m - 1, d)
  return a >= 1900 && f.getMonth() === m - 1 && f.getDate() === d
}

export const documento = (v?: string | null) => (v ? MASCARAS.documento.mostrar(MASCARAS.documento.limpiar(v)) : '—')
export const telefono = (v?: string | null) => (v ? MASCARAS.telefono.mostrar(MASCARAS.telefono.limpiar(v)) : '—')
