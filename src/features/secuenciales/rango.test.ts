import { expect, it } from 'vitest'
import { leerRango } from './rango'

it('separa el tipo y el número de un e-NCF', () => {
  expect(leerRango(' e310000000501 ')).toEqual({ tipo: 31, numero: 501 })
  expect(leerRango('E3100000001')).toBeNull()
})
