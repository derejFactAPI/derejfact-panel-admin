import { describe, expect, it } from 'vitest'
import { puedeVer, ROLES_ADMITIDOS } from './permisos'

describe('permisos por rol', () => {
  it('admite los tres roles', () => {
    expect(ROLES_ADMITIDOS).toEqual(['SUPERADMIN', 'ADMIN_EMPRESA', 'USUARIO_EMPRESA'])
  })
  it('el superadministrador ve todo', () => {
    expect(puedeVer('SUPERADMIN', '/api-keys')).toBe(true)
    for (const ruta of ['/atascados', '/recibidos', '/aprobaciones']) expect(puedeVer('SUPERADMIN', ruta)).toBe(false)
  })
  it('el administrador de empresa ve solo sus pantallas', () => {
    for (const ruta of ['/', '/paquetes', '/paquetes/', '/pagos', '/recibidos', '/aprobaciones', '/atascados', '/perfil']) expect(puedeVer('ADMIN_EMPRESA', ruta)).toBe(true)
    for (const ruta of ['/empresas', '/empresas/nueva', '/api-keys', '/API-KEYS', '/webhooks', '/suscripciones', '/planes', '/usuarios', '/usuarios/', '/compradores', '/metricas']) expect(puedeVer('ADMIN_EMPRESA', ruta)).toBe(false)
  })
  it('el usuario de empresa ve solo compradores, logs, catálogos y su perfil', () => {
    for (const ruta of ['/', '/logs-dgii', '/catalogos', '/perfil']) expect(puedeVer('USUARIO_EMPRESA', ruta)).toBe(true)
    for (const ruta of ['/compradores', '/usuarios', '/secuenciales', '/comprobantes', '/planes', '/paquetes', '/api-keys', '/empresas', '/metricas']) expect(puedeVer('USUARIO_EMPRESA', ruta)).toBe(false)
  })
})
