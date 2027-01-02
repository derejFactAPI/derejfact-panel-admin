import { afterEach, expect, it } from 'vitest'
import { hasta, montar } from '@/pruebas/montar'

let cerrar = () => {}
afterEach(() => cerrar())

async function menuDe(correo: string) {
  cerrar = await montar(correo, '/perfil')
  const nav = await hasta(() => document.querySelector('nav[aria-label="Principal"]'))
  return [...nav.querySelectorAll('a')].map((a) => a.getAttribute('href'))
}

it('el superadministrador no tiene Compradores: la API le devuelve la lista vacía', async () => {
  const enlaces = await menuDe('demo@derejfact.com')
  expect(enlaces).toContain('/logs-dgii')
  expect(enlaces).not.toContain('/compradores')
}, 20_000)

it('el menú del administrador de empresa no cambia', async () => {
  expect(await menuDe('admin1@example.com')).toEqual(['/', '/comprobantes', '/atascados', '/secuenciales', '/logs-dgii', '/catalogos', '/recibidos', '/aprobaciones', '/paquetes', '/pagos'])
}, 20_000)

it('el menú del usuario de empresa no cambia', async () => {
  expect(await menuDe('admin6@example.com')).toEqual(['/', '/logs-dgii', '/catalogos'])
}, 20_000)
