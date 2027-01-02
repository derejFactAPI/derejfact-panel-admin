import { afterEach, expect, it, vi } from 'vitest'
import { abrirMenu, elegir, hasta, montar, pulsar } from '@/pruebas/montar'

let cerrar = () => {}
afterEach(() => cerrar())

const boton = (texto: string) => [...document.querySelectorAll('button')].find((b) => b.textContent === texto)
const casilla = (texto: string) => [...document.querySelectorAll('[role="dialog"] label')].find((l) => l.textContent?.startsWith(texto))?.querySelector('[role="checkbox"]')

it('cambia los permisos de una clave ya creada enviando todos los marcados', async () => {
  cerrar = await montar('demo@derejfact.com', '/api-keys')
  const espia = vi.spyOn(window, 'fetch')
  await elegir('Cambiar permisos')
  // Llega marcado lo que ya tenía.
  const nuevo = await hasta(() => casilla('Consultar e-CF recibidos'))
  expect(casilla('Crear comprobantes')?.getAttribute('aria-checked')).toBe('true')
  expect(nuevo.getAttribute('aria-checked')).toBe('false')

  await pulsar(nuevo)
  await pulsar(boton('Guardar permisos')!)
  const [url, init] = await hasta(() => espia.mock.calls.find(([, i]) => i?.method === 'PATCH'))
  expect(String(url)).toMatch(/\/api-keys\/[^/]+\/$/)
  expect(JSON.parse(String(init!.body))).toEqual({ scopes: ['comprobantes:crear', 'comprobantes:consultar', 'comprobantes:emitir', 'secuenciales:consultar', 'recepcion:consultar'] })
}, 20_000)

it('no deja cambiar los de una clave revocada', async () => {
  cerrar = await montar('demo@derejfact.com', '/api-keys')
  const revocada = await hasta(() => [...document.querySelectorAll('tbody tr')].find((f) => f.textContent?.includes('Revocada')))
  const opcion = (await abrirMenu(revocada)).find((o) => o.textContent === 'Cambiar permisos')
  expect(opcion?.getAttribute('aria-disabled')).toBe('true')
}, 20_000)
