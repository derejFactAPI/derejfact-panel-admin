import { resultadoLog } from '@/api/constantes'
import type { LogDgii } from '@/api/tipos'

const ACEPTADOS = ['ACEPTADO', 'ACEPTADO_CONDICIONAL']
const SIN_VEREDICTO = ['PENDIENTE', 'ENVIADO', 'EN_PROCESO']

/**
 * Resultado de los últimos envíos a la DGII. Un comprobante puede tener varias
 * consultas: solo cuenta la más reciente, y las que siguen sin veredicto no cuentan
 * como error. `logs` llega de la API del más nuevo al más antiguo.
 */
export function resumenDgii(logs: LogDgii[]) {
  const vistos = new Set<string>()
  let aceptados = 0
  let errores = 0
  for (const l of logs) {
    if (!l.comprobante || vistos.has(l.comprobante)) continue
    vistos.add(l.comprobante)
    const resultado = resultadoLog(l)
    if (ACEPTADOS.includes(resultado)) aceptados++
    else if (!SIN_VEREDICTO.includes(resultado)) errores++
  }
  const total = aceptados + errores
  return { aceptados, errores, aceptacion: total ? Math.round((aceptados / total) * 1000) / 10 : null, latencia: mediana(logs.flatMap((l) => l.duracion_ms ?? [])) }
}

export function mediana(valores: number[]): number | null {
  if (!valores.length) return null
  const orden = [...valores].sort((a, b) => a - b)
  return Math.round(orden[Math.floor(orden.length / 2)]!)
}

export interface Barra { texto: string; valor: number }

/** Cuenta por grupo, de mayor a menor. A partir del séptimo se suman en «Otros». */
export function contar<T>(lista: T[], grupo: (x: T) => string): Barra[] {
  const cuenta = new Map<string, number>()
  for (const x of lista) cuenta.set(grupo(x), (cuenta.get(grupo(x)) ?? 0) + 1)
  const orden = [...cuenta].map(([texto, valor]) => ({ texto, valor })).sort((a, b) => b.valor - a.valor)
  return orden.length <= 7 ? orden : [...orden.slice(0, 6), { texto: 'Otros', valor: orden.slice(6).reduce((t, b) => t + b.valor, 0) }]
}
