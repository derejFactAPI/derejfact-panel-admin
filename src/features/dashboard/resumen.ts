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

const DIA = 86_400_000

/** Cuántas fechas caen en los `dias` que terminan `hace` días atrás. Con `pesos`, suma lo que vale cada una. */
export function enPeriodo(fechas: string[], ahora: number, dias: number, hace = 0, pesos?: number[]) {
  const fin = ahora - hace * DIA
  return fechas.reduce((total, f, i) => { const t = Date.parse(f); return t <= fin && t > fin - dias * DIA ? total + (pesos?.[i] ?? 1) : total }, 0)
}

/** Total acumulado al final de cada una de las últimas `semanas`, de la más antigua a la de ahora. */
export const acumulado = (fechas: string[], ahora: number, semanas = 12) =>
  Array.from({ length: semanas }, (_, i) => fechas.filter((f) => Date.parse(f) <= ahora - (semanas - 1 - i) * 7 * DIA).length)

/** Lo que hubo en cada una de las últimas `semanas`. */
export const porSemana = (fechas: string[], ahora: number, semanas = 12, pesos?: number[]) =>
  Array.from({ length: semanas }, (_, i) => enPeriodo(fechas, ahora, 7, (semanas - 1 - i) * 7, pesos))

/** Variación en porcentaje. Sin un valor anterior no hay con qué comparar. */
export const variacion = (actual: number, anterior: number) => (anterior ? Math.round(((actual - anterior) / anterior) * 100) : null)

/** Porcentaje de aceptación de cada día con respuesta, del más antiguo al más reciente. */
export function aceptacionPorDia(logs: LogDgii[]) {
  const dias = new Map<string, LogDgii[]>()
  const vistos = new Set<string>()
  for (const l of logs) {
    // Como en el resumen: de cada comprobante cuenta solo su respuesta más reciente.
    if (!l.comprobante || vistos.has(l.comprobante)) continue
    vistos.add(l.comprobante)
    const dia = l.creado_at.slice(0, 10)
    dias.set(dia, [...(dias.get(dia) ?? []), l])
  }
  return [...dias].sort(([a], [b]) => a.localeCompare(b)).flatMap(([, l]) => resumenDgii(l).aceptacion ?? []).slice(-14)
}

/** Tiempo habitual de respuesta de la DGII en cada día, del más antiguo al más reciente. */
export function latenciaPorDia(logs: LogDgii[]) {
  const dias = new Map<string, number[]>()
  for (const l of logs) {
    if (l.duracion_ms == null) continue
    const dia = l.creado_at.slice(0, 10)
    dias.set(dia, [...(dias.get(dia) ?? []), l.duracion_ms])
  }
  return [...dias].sort(([a], [b]) => a.localeCompare(b)).map(([, v]) => mediana(v)!).slice(-14)
}

const GRUPOS = [
  { texto: 'Aceptados', tono: 'ok', estados: ['ACEPTADO'] },
  { texto: 'Aceptados condicionales', tono: 'ok', estados: ['ACEPTADO_CONDICIONAL'] },
  { texto: 'Rechazados', tono: 'mal', estados: ['RECHAZADO'] },
  { texto: 'En proceso', tono: 'marca', estados: SIN_VEREDICTO },
] as const

/**
 * Cuántos comprobantes hay en cada estado según su respuesta más reciente de la DGII.
 * Los cuatro grupos principales salen siempre, aunque estén en cero; el resto, solo si hay.
 * `logs` llega del más nuevo al más antiguo.
 */
export function porEstadoDgii(logs: LogDgii[]) {
  const ultimo = new Map<string, string>()
  for (const l of logs) {
    // Una consulta que no trajo estado no borra el que ya se sabía.
    if (l.comprobante && !ultimo.get(l.comprobante)) ultimo.set(l.comprobante, resultadoLog(l))
  }
  const estados = [...ultimo.values()]
  const principales = GRUPOS.map((g) => ({ texto: g.texto as string, tono: g.tono as string, valor: estados.filter((e) => (g.estados as readonly string[]).includes(e)).length }))
  const resto = estados.length - principales.reduce((t, g) => t + g.valor, 0)
  return { total: estados.length, grupos: resto ? [...principales, { texto: 'Con error u otro estado', tono: 'aviso', valor: resto }] : principales }
}
