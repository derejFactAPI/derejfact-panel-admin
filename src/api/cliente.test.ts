import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError, cuandoCaduque, leerError, tokens } from './cliente'

const respuesta = (cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status })
const caducar = vi.fn()
const red = vi.fn<(url: string, init: RequestInit) => Promise<Response>>()
const token = (init: RequestInit) => new Headers(init.headers).get('Authorization')

beforeEach(() => {
  red.mockReset()
  caducar.mockReset()
  vi.stubGlobal('fetch', red)
  cuandoCaduque(caducar)
  tokens.guardar('viejo', 'refresco')
})

describe('sesión', () => {
  it('renueva una sola vez aunque fallen varias peticiones juntas', async () => {
    red.mockImplementation(async (url, init) => {
      if (url.includes('refresh')) return respuesta({ access: 'nuevo' })
      return token(init) === 'Bearer nuevo' ? respuesta({ ok: true }) : respuesta({}, 401)
    })
    await Promise.all([api.get('/a/'), api.get('/b/'), api.get('/c/')])
    expect(red.mock.calls.filter(([u]) => u.includes('refresh'))).toHaveLength(1)
    expect(caducar).not.toHaveBeenCalled()
  })

  it('no cierra la sesión si la ruta rechaza un token recién renovado', async () => {
    red.mockImplementation(async (url) => (url.includes('refresh') ? respuesta({ access: 'nuevo' }) : respuesta({ detail: 'Requiere API Key' }, 401)))
    await expect(api.get('/comprobantes/')).rejects.toMatchObject({ estado: 401, message: 'Requiere API Key' })
    expect(caducar).not.toHaveBeenCalled()
    expect(tokens.acceso()).toBe('nuevo')
  })

  it('cierra la sesión cuando el refresco caducó', async () => {
    red.mockImplementation(async () => respuesta({}, 401))
    await expect(api.get('/a/')).rejects.toBeInstanceOf(ApiError)
    expect(caducar).toHaveBeenCalledOnce()
    expect(tokens.acceso()).toBeNull()
  })

  it('guarda el refresh nuevo: el anterior queda anulado', async () => {
    red.mockImplementation(async (url, init) => {
      if (url.includes('refresh')) return respuesta({ access: 'nuevo', refresh: 'refresco-nuevo' })
      return token(init) === 'Bearer nuevo' ? respuesta({}) : respuesta({}, 401)
    })
    await api.get('/a/')
    expect(tokens.refresco()).toBe('refresco-nuevo')
  })

  it('no intenta renovar una sesión que la API ya cerró', async () => {
    red.mockImplementation(async () => respuesta({ detail: 'Tu sesión ya no es válida.', code: 'sesion_cerrada' }, 401))
    await expect(api.get('/a/')).rejects.toMatchObject({ message: 'Tu sesión ya no es válida.' })
    expect(red).toHaveBeenCalledOnce()
    expect(caducar).toHaveBeenCalledOnce()
  })

  it('un fallo del servidor al renovar no cierra la sesión', async () => {
    red.mockImplementation(async (url) => (url.includes('refresh') ? respuesta({}, 503) : respuesta({}, 401)))
    await expect(api.get('/a/')).rejects.toMatchObject({ estado: 503 })
    expect(caducar).not.toHaveBeenCalled()
  })
})

describe('listas y errores', () => {
  it('recorre todas las páginas', async () => {
    red.mockImplementation(async (url) => {
      const p = Number(new URL(url).searchParams.get('page') ?? 1)
      return respuesta({ count: 5, next: p < 3 ? 'x' : null, previous: null, results: p < 3 ? [p, p] : [p] })
    })
    expect(await api.todos('/empresas/')).toEqual([1, 1, 2, 2, 3])
  })
  it('separa los errores por campo', () => expect(leerError(400, { rnc: ['Ya existe.'] })).toMatchObject({ message: 'Ya existe.', campos: { rnc: 'Ya existe.' } }))
  it('entiende los errores con «detalle» y su código', () => expect(leerError(409, { codigo: 'plazo_vencido', detalle: 'Pasó el plazo.' })).toMatchObject({ message: 'Pasó el plazo.', codigo: 'plazo_vencido' }))
  it('un campo llamado «codigo» sigue siendo un error de campo', () => expect(leerError(400, { codigo: ['Ya existe.'] })).toMatchObject({ campos: { codigo: 'Ya existe.' } }))
  it('no enseña HTML de un error 500', () => expect(leerError(500, null).message).toBe('La API tuvo un error interno.'))
})
