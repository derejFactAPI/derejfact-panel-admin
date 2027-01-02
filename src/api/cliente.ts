import type { Pagina } from './tipos'

export const API_URL: string = (import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000/api/v1').replace(/\/$/, '')

const ACCESO = 'df_access'
const REFRESCO = 'df_refresh'

export const tokens = {
  acceso: () => sessionStorage.getItem(ACCESO),
  refresco: () => sessionStorage.getItem(REFRESCO),
  guardar(acceso: string, refresco?: string) {
    sessionStorage.setItem(ACCESO, acceso)
    if (refresco) sessionStorage.setItem(REFRESCO, refresco)
  },
  borrar() {
    sessionStorage.removeItem(ACCESO)
    sessionStorage.removeItem(REFRESCO)
  },
}

export class ApiError extends Error {
  constructor(
    readonly estado: number,
    mensaje: string,
    readonly campos: Record<string, string> = {},
    /** Lo que la API manda para distinguir el caso, como `titular_sin_confirmar`. */
    readonly codigo = '',
    readonly cuerpo: Record<string, unknown> = {},
  ) {
    super(mensaje)
  }
}

const POR_ESTADO: Record<number, string> = {
  0: 'No hay conexión con la API. Comprueba que esté encendida y vuelve a intentarlo.',
  401: 'La API no aceptó la sesión.',
  403: 'No tienes permiso para hacer esto.',
  404: 'La API no encontró lo que se pidió.',
  429: 'Se alcanzó el límite de peticiones. Espera unos minutos.',
}

const aTexto = (v: unknown): string =>
  Array.isArray(v) ? v.map(aTexto).join(' ') : v && typeof v === 'object' ? Object.values(v).map(aTexto).join(' ') : String(v)

/** La API responde {detail}, {detalle}, {error}, {non_field_errors} o {campo: [...]}. */
export function leerError(estado: number, cuerpo: unknown): ApiError {
  const general = POR_ESTADO[estado] ?? (estado >= 500 ? 'La API tuvo un error interno.' : 'La API rechazó los datos.')
  if (!cuerpo || typeof cuerpo !== 'object') return new ApiError(estado, general)
  const { detail, detalle, error, non_field_errors, ...resto } = cuerpo as Record<string, unknown>
  const principal = detail ?? detalle ?? error ?? non_field_errors
  // Como texto es el código del caso; como lista sería el error de un campo llamado «codigo».
  const codigo = typeof resto.codigo === 'string' ? resto.codigo : (cuerpo as { code?: unknown }).code
  if (principal != null) return new ApiError(estado, aTexto(principal), {}, typeof codigo === 'string' ? codigo : '', cuerpo as Record<string, unknown>)
  const campos = Object.fromEntries(Object.entries(resto).map(([k, v]) => [k, aTexto(v)]))
  return new ApiError(estado, Object.values(campos)[0] ?? general, campos)
}

let alCaducar: () => void = () => {}
export const cuandoCaduque = (fn: () => void) => {
  alCaducar = fn
}

/** Últimos tiempos de respuesta medidos en este navegador. Alimenta «Latencia de la API». */
const tiempos: number[] = []
export function latenciaMediana(): number | null {
  if (!tiempos.length) return null
  const orden = [...tiempos].sort((a, b) => a - b)
  return Math.round(orden[Math.floor(orden.length / 2)]!)
}

/** Pasado este tiempo una pantalla deja de esperar y ofrece volver a intentarlo. */
const ESPERA = 30_000
const sinRespuesta = (e: unknown) => new ApiError(0, (e as Error).name === 'TimeoutError' ? 'La API tardó demasiado en responder.' : POR_ESTADO[0]!)

async function pedir(ruta: string, init: RequestInit, conToken: boolean): Promise<Response> {
  const cabeceras = new Headers(init.headers)
  const acceso = tokens.acceso()
  if (conToken && acceso) cabeceras.set('Authorization', `Bearer ${acceso}`)
  const inicio = performance.now()
  try {
    // Solo las lecturas: cortar un cambio a medias dejaría la duda de si se hizo.
    const signal = init.method ? undefined : AbortSignal.timeout(ESPERA)
    const res = await fetch(API_URL + ruta, { ...init, headers: cabeceras, signal })
    tiempos.push(performance.now() - inicio)
    if (tiempos.length > 50) tiempos.shift()
    return res
  } catch (e) {
    throw sinRespuesta(e)
  }
}

let renovando: Promise<boolean> | null = null
/** Varias respuestas 401 a la vez comparten una sola renovación. */
function renovar(): Promise<boolean> {
  renovando ??= (async () => {
    const refresh = tokens.refresco()
    if (!refresh) return false
    const res = await pedir('/auth/token/refresh/', cuerpoJson('POST', { refresh }), false)
    // Solo un rechazo expreso cierra la sesión; un 500 o un 429 no significan que haya caducado.
    if (res.status === 401 || res.status === 400) return false
    if (!res.ok) throw leerError(res.status, null)
    // La API entrega también un refresh nuevo y anula el anterior: hay que guardar los dos.
    const nuevos = (await res.json()) as { access: string; refresh?: string }
    tokens.guardar(nuevos.access, nuevos.refresh)
    return true
  })().finally(() => {
    renovando = null
  })
  return renovando
}

const cuerpoJson = (method: string, datos?: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: datos === undefined ? undefined : JSON.stringify(datos),
})

/** Con estos códigos renovar no sirve: la API ya dio la sesión por cerrada. */
const SIN_VUELTA = ['sesion_cerrada', 'empresa_no_habilitada']

async function enviar(ruta: string, init: RequestInit = {}, conToken = true): Promise<Response> {
  const usado = tokens.acceso()
  let res = await pedir(ruta, init, conToken)
  if (res.status === 401 && conToken) {
    const rechazo = leerError(401, await res.clone().json().catch(() => null))
    if (SIN_VUELTA.includes(rechazo.codigo)) {
      tokens.borrar()
      alCaducar()
      throw rechazo
    }
    const yaRenovado = tokens.acceso() !== usado
    if (!yaRenovado && !(await renovar())) {
      tokens.borrar()
      alCaducar()
      throw new ApiError(401, 'Tu sesión terminó. Vuelve a entrar.')
    }
    // Si aún responde 401 con un token recién renovado, la ruta no admite la sesión del panel.
    res = await pedir(ruta, init, conToken)
  }
  if (!res.ok) throw leerError(res.status, await res.json().catch(() => null))
  return res
}

async function json<T>(p: Promise<Response>): Promise<T> {
  const res = await p
  if (res.status === 204) return undefined as T
  try {
    return (await res.json()) as T
  } catch (e) {
    throw e instanceof SyntaxError ? new ApiError(res.status, 'La API respondió algo que no se entiende.') : sinRespuesta(e)
  }
}

export type Filtros = Record<string, string | number | undefined>

export function conFiltros(ruta: string, filtros: Filtros): string {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(filtros)) if (v !== undefined && v !== '') q.set(k, String(v))
  return q.size ? `${ruta}?${q}` : ruta
}

export const api = {
  get: <T>(ruta: string, filtros: Filtros = {}) => json<T>(enviar(conFiltros(ruta, filtros))),
  post: <T>(ruta: string, datos?: unknown) => json<T>(enviar(ruta, cuerpoJson('POST', datos))),
  patch: <T>(ruta: string, datos: unknown) => json<T>(enviar(ruta, cuerpoJson('PATCH', datos))),
  /** Formularios con archivo: el navegador pone la cabecera multipart. */
  subir: <T>(ruta: string, datos: FormData) => json<T>(enviar(ruta, { method: 'POST', body: datos })),
  borrar: (ruta: string) => json<void>(enviar(ruta, { method: 'DELETE' })),
  publico: <T>(ruta: string, datos: unknown) => json<T>(enviar(ruta, cuerpoJson('POST', datos), false)),

  /** «caida»: la API responde, pero su base de datos no. «apagada»: no hay respuesta. */
  async salud(): Promise<'bien' | 'caida' | 'apagada'> {
    try {
      return (await pedir('/health/?simple=1', {}, false)).ok ? 'bien' : 'caida'
    } catch {
      return 'apagada'
    }
  },

  /** Recorre todas las páginas de una lista: la API entrega 50 por página. */
  async todos<T>(ruta: string, filtros: Filtros = {}): Promise<T[]> {
    const primera = await api.get<Pagina<T> | T[]>(ruta, filtros)
    if (Array.isArray(primera)) return primera
    const lista = [...primera.results]
    if (!primera.next || !primera.results.length) return lista
    const paginas = Math.ceil(primera.count / primera.results.length)
    for (let page = 2; page <= paginas; page++) {
      lista.push(...(await api.get<Pagina<T>>(ruta, { ...filtros, page })).results)
    }
    return lista
  },

  /** Los PDF exigen la cabecera Authorization, así que no sirve un enlace directo. */
  async descargar(ruta: string, nombre: string) {
    const url = URL.createObjectURL(await (await enviar(ruta)).blob())
    const a = document.createElement('a')
    a.href = url
    a.download = nombre
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  },
}
