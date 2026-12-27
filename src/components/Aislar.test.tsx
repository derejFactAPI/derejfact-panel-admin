import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { Aislar } from './Aislar'
import { Carga, type Consulta } from './Cargas'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const dibujar = async (hijos: ReactNode) => {
  const caja = document.createElement('div')
  const raiz = createRoot(caja, { onCaughtError: () => {} })
  await act(async () => raiz.render(<QueryClientProvider client={new QueryClient()}>{hijos}</QueryClientProvider>))
  return caja
}
const consulta = (c: Partial<Consulta>): Consulta => ({ isPending: false, error: null, refetch: () => {}, ...c })

it('un fallo solo quita su parte, y se puede volver a intentar', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  let roto = true
  const Parte = () => {
    if (roto) throw new Error('dato inesperado')
    return <p>recuperada</p>
  }
  const caja = await dibujar(<><p>vecina</p><Aislar que="la gráfica"><Parte /></Aislar></>)
  expect(caja.textContent).toContain('vecina')
  expect(caja.textContent).toContain('No se pudo mostrar la gráfica')
  roto = false
  await act(async () => caja.querySelector('button')!.click())
  expect(caja.textContent).toBe('vecinarecuperada')
})

it('enseña el esqueleto, el error o los datos que ya tenía', async () => {
  const con = async (c: Partial<Consulta>) => (await dibujar(<Carga de={consulta(c)} esqueleto="esqueleto">{() => 'datos'}</Carga>)).textContent
  expect(await con({ isPending: true })).toBe('esqueleto')
  expect(await con({ error: new Error('sin red') })).toContain('sin red')
  expect(await con({ error: new Error('sin red'), data: [1] })).toBe('datos')
})
