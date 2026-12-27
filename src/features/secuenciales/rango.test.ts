import { expect, it } from 'vitest'
import { armarEncf } from './rango'

it('completa el e-NCF con ceros hasta los 13 caracteres', () => {
  expect(armarEncf('31', '1')).toBe('E310000000001')
  expect(armarEncf('32', ' 500 ')).toBe('E320000000500')
  expect(armarEncf('34', '9999999999')).toBe('E349999999999')
})
