import { describe, expect, it } from 'vitest'
import { aHoraInput, bordeDelDia, deHoraInput, dinero, fecha, primeraRenovacion, sumarMeses } from './formato'

describe('formato', () => {
  it('no mueve de día una fecha sin hora', () => expect(fecha('2026-03-01')).toBe('01/03/2026'))
  it('muestra guion si falta el dato', () => expect([fecha(null), dinero('')]).toEqual(['—', '—']))
  it('distingue pesos y dólares', () => expect([dinero('1500'), dinero(20, 'USD')]).toEqual(['RD$\u00a01,500.00', 'US$\u00a020.00']))
  it('suma meses sin saltarse febrero', () => expect([sumarMeses('2026-01-31', 1), sumarMeses('2024-02-29', 12)]).toEqual(['2026-02-28', '2025-02-28']))
  it('la primera renovación cae en el día de cobro', () =>
    expect([['2026-12-27', null], ['2026-12-27', 15], ['2026-12-05', 15], ['2026-12-15', 15], ['2027-01-31', 30]].map(([d, c]) => primeraRenovacion(d as string, 'MENSUAL', c as number | null))).toEqual([
      '2027-01-27', '2027-01-15', '2026-12-15', '2027-01-15', '2027-02-28',
    ]))
  it('un día completo dura 24 horas', () => expect([Date.parse(bordeDelDia('2026-05-04', true)) - Date.parse(bordeDelDia('2026-05-04')), bordeDelDia('')]).toEqual([86_399_999, '']))
  it('ida y vuelta de fecha con hora', () => expect(aHoraInput(deHoraInput('2026-05-04T13:30'))).toBe('2026-05-04T13:30'))
})
