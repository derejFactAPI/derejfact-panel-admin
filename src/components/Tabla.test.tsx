import { afterEach, expect, it } from 'vitest'
import { abrirMenu, elegir, hasta, montar } from '@/pruebas/montar'

let cerrar = () => {}
afterEach(() => cerrar())

it('junta las acciones de cada fila en un menú de tres puntos', async () => {
  cerrar = await montar('demo@derejfact.com', '/api-keys')
  expect((await abrirMenu()).map((o) => o.textContent)).toEqual(['Ver', 'Cambiar permisos', 'Rotar clave', 'Revocar clave'])
}, 20_000)

it('la opción elegida abre su ventana', async () => {
  cerrar = await montar('demo@derejfact.com', '/api-keys')
  await elegir('Rotar clave')
  await hasta(() => document.querySelector('[role="dialog"], [role="alertdialog"]')?.textContent?.includes('Se crea una clave nueva'))
}, 20_000)
