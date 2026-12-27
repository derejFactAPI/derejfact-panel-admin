import { describe, expect, it } from 'vitest'
import { puedeVer, ROLES_ADMITIDOS } from './permisos'

describe('permisos por rol', () => {
  it('admite al superadministrador y al administrador de empresa', () => {
    expect(ROLES_ADMITIDOS).toEqual(['SUPERADMIN', 'ADMIN_EMPRESA'])
  })
  it('el superadministrador ve todo', () => {
    expect(puedeVer('SUPERADMIN', '/api-keys')).toBe(true)
  })
  it('el administrador de empresa ve solo sus pantallas', () => {
    for (const ruta of ['/', '/usuarios', '/usuarios/', '/compradores', '/perfil']) expect(puedeVer('ADMIN_EMPRESA', ruta)).toBe(true)
    for (const ruta of ['/empresas', '/empresas/nueva', '/api-keys', '/API-KEYS', '/pagos', '/planes', '/paquetes', '/suscripciones']) expect(puedeVer('ADMIN_EMPRESA', ruta)).toBe(false)
  })
})
