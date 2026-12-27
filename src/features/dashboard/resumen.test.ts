import { describe, expect, it } from 'vitest'
import type { LogDgii } from '@/api/tipos'
import { porEstadoDgii, acumulado, enPeriodo, porSemana, variacion, contar, resumenDgii } from './resumen'

const log = (comprobante: string | null, estado_respuesta: string, duracion_ms: number | null = null) => ({ comprobante, estado_respuesta, duracion_ms }) as LogDgii

it('cuenta solo el último resultado de cada comprobante', () => {
  const r = resumenDgii([log('a', 'ACEPTADO', 300), log('a', 'TIMEOUT', 900), log('b', 'RECHAZADO', 500), log('c', 'PENDIENTE'), log(null, 'ERROR_RED')])
  expect(r).toEqual({ aceptados: 1, errores: 1, aceptacion: 50, latencia: 500 })
})
it('un envío sin veredicto no es un error y el aceptado condicional cuenta', () => {
  const r = resumenDgii([log('a', 'ACEPTADO_CONDICIONAL'), log('b', 'EN_PROCESO'), log('c', 'ENVIADO')])
  expect([r.aceptados, r.errores]).toEqual([1, 0])
})
it('un envío recibido por la DGII y sin consultar no es un error', () => {
  const envio = (comprobante: string, codigo_dgii: string) => ({ ...log(comprobante, ''), tipo_operacion: 'ENVIO_ECF', codigo_dgii, exitoso: false }) as LogDgii
  const r = resumenDgii([envio('a', 'track-1'), envio('b', ''), log('c', 'ACEPTADO')])
  expect([r.aceptados, r.errores]).toEqual([1, 1])
})
it('sin registros no inventa cifras', () => expect(resumenDgii([])).toEqual({ aceptados: 0, errores: 0, aceptacion: null, latencia: null }))
it('agrupa a partir del séptimo sin perder a nadie', () => {
  const r = contar([...'aabcdefghi'], (x) => x)
  expect(r).toHaveLength(7)
  expect(r.reduce((t, b) => t + b.valor, 0)).toBe(10)
})

describe('tendencias', () => {
  const ahora = Date.parse('2026-03-31T12:00:00Z')
  const fechas = ['2026-01-01', '2026-03-11', '2026-03-30']

  it('cuenta por periodo, por semana y acumulado', () => {
    expect(enPeriodo(fechas, ahora, 30)).toBe(2)
    expect(enPeriodo(fechas, ahora, 30, 30)).toBe(0)
    expect(acumulado(fechas, ahora, 4)).toEqual([1, 2, 2, 3])
    expect(porSemana(fechas, ahora, 4)).toEqual([0, 1, 0, 1])
    expect(enPeriodo(fechas, ahora, 30, 0, [100, 500, 250])).toBe(750)
    expect(porSemana(fechas, ahora, 4, [100, 500, 250])).toEqual([0, 500, 0, 250])
  })

  it('no inventa un porcentaje sin un valor anterior', () => {
    expect(variacion(3, 0)).toBeNull()
    expect(variacion(3, 2)).toBe(50)
    expect(variacion(1, 2)).toBe(-50)
  })
})

describe('porEstadoDgii', () => {
  const log = (comprobante: string | null, estado_respuesta: string) => ({ comprobante, estado_respuesta, tipo_operacion: 'CONSULTA_ESTADO', codigo_dgii: '' }) as never

  it('cuenta cada comprobante una vez, con su último estado conocido', () => {
    const r = porEstadoDgii([log('a', ''), log('a', 'ACEPTADO'), log('b', 'RECHAZADO'), log('b', 'EN_PROCESO'), log('c', 'ERROR_RED'), log(null, 'ACEPTADO')])
    expect(r.total).toBe(3)
    expect(r.grupos.map((g) => g.valor)).toEqual([1, 0, 1, 0, 1])
  })
})
