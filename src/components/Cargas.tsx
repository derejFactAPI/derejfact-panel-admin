import type { ReactNode } from 'react'
import { ApiError } from '@/api/cliente'
import { cn } from '@/lib/cn'
import { Nota } from './basicos'
import { Button } from './ui/button'
import { Skeleton } from './ui/skeleton'

/** Lo que hace falta saber de una consulta para dibujarla mientras carga o si falla. */
export interface Consulta { data?: unknown; isPending: boolean; error: Error | null; refetch: () => unknown }

/** Los esqueletos ocupan lo mismo que lo que viene después, para que nada salte al llegar los datos. */
const Cargando = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div role="status" className={className}>
    <span className="sr-only">Cargando</span>
    {children}
  </div>
)

const ANCHOS = ['w-2/3', 'w-1/2', 'w-3/4', 'w-2/5']
const ancho = (i: number) => ANCHOS[i % ANCHOS.length]
/** Escritas enteras: Tailwind no genera las clases que se arman por partes. */
const ANCHOS_MD = ['md:w-2/3', 'md:w-1/2', 'md:w-3/4', 'md:w-2/5']

/** Lista de nombre y valor, como las fichas. */
export const EsqueletoDatos = ({ filas = 3 }: { filas?: number }) => (
  <Cargando>
    {Array.from({ length: filas }, (_, i) => (
      <div key={i} className="flex h-11 items-center justify-between gap-6 border-b border-linea last:border-0">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-4 w-20" />
      </div>
    ))}
  </Cargando>
)

/** Lista de dos líneas con una etiqueta al final. */
export const EsqueletoLista = ({ filas = 3 }: { filas?: number }) => (
  <Cargando>
    {Array.from({ length: filas }, (_, i) => (
      <div key={i} className="flex items-center justify-between gap-4 border-b border-linea py-3 last:border-0">
        <div className="flex-1 space-y-2">
          <Skeleton className={cn('h-4', ancho(i))} />
          <Skeleton className="h-3 w-24" />
        </div>
        <Skeleton className="h-6 w-16 rounded-full" />
      </div>
    ))}
  </Cargando>
)

export const EsqueletoBarras = () => (
  <Cargando className="space-y-3">
    {ANCHOS.slice(0, 3).map((a) => (
      <div key={a} className="flex items-center gap-4">
        <Skeleton className="h-4 w-24" />
        <div className="flex-1"><Skeleton className={cn('h-3.5', a)} /></div>
        <Skeleton className="h-4 w-12" />
      </div>
    ))}
  </Cargando>
)

/** Filas de una tabla; en el teléfono, tarjetas. La cabecera es la de verdad cuando ya se conoce. */
export const EsqueletoFilas = ({ columnas, filas = 8 }: { columnas: number; filas?: number }) => (
  <Cargando>
    {Array.from({ length: filas }, (_, f) => (
      <div key={f} className="border-b last:border-0 max-md:mb-3 max-md:space-y-3 max-md:rounded-lg max-md:border! max-md:p-4 md:flex md:h-13 md:items-center">
        {Array.from({ length: columnas }, (_, c) => (
          <div key={c} className="flex-1 px-3 max-md:flex max-md:justify-between max-md:px-0">
            <Skeleton className="h-4 w-20 md:hidden" />
            <Skeleton className={cn('h-4 max-md:w-28', ANCHOS_MD[(f + c) % ANCHOS_MD.length])} />
          </div>
        ))}
      </div>
    ))}
  </Cargando>
)

/** Pantalla entera, mientras se descarga su código. */
export const EsqueletoPantalla = () => (
  <Cargando>
    <Skeleton className="h-9 w-52" />
    <Skeleton className="mt-3 h-4 w-80 max-w-full" />
    <div className="mt-8 mb-4 flex gap-2">
      <Skeleton className="h-10 flex-1" />
      <Skeleton className="h-10 w-40 max-sm:hidden" />
    </div>
    <div className="space-y-2">{Array.from({ length: 7 }, (_, i) => <Skeleton key={i} className="h-12" />)}</div>
  </Cargando>
)

/** El armazón del panel, mientras se comprueba la sesión. */
export const EsqueletoMarco = () => (
  <div className="min-h-dvh lg:pl-64">
    <div aria-hidden className="fixed inset-y-0 left-0 w-64 space-y-3 bg-campo p-5 max-lg:hidden">
      <Skeleton className="mb-6 h-9 w-40 bg-white/20" />
      {Array.from({ length: 12 }, (_, i) => <Skeleton key={i} className="h-7 bg-white/12" />)}
    </div>
    <div aria-hidden className="h-14 bg-campo lg:hidden" />
    <div className="mx-auto max-w-[1320px] px-4 py-6 sm:px-8 sm:py-8"><EsqueletoPantalla /></div>
  </div>
)

export function ErrorCarga({ error, reintentar, titulo = 'No se pudo cargar' }: { error: Error; reintentar: () => unknown; titulo?: string }) {
  return (
    <Nota tono="mal" titulo={titulo}>
      <p>{error.message}</p>
      {!(error instanceof ApiError && error.estado === 403) && (
        <Button type="button" variant="link" onClick={() => void reintentar()} className="mt-1 h-auto p-0 text-current underline">Volver a intentar</Button>
      )}
    </Nota>
  )
}

/**
 * Enseña el esqueleto mientras algo carga y el error si no llegó, solo en su sitio.
 * Con datos de antes se siguen viendo aunque falle al actualizarlos.
 */
export function Carga({ de, esqueleto, children }: { de: Consulta | Consulta[]; esqueleto: ReactNode; children: () => ReactNode }) {
  const consultas = [de].flat()
  const fallidas = consultas.filter((c) => c.error && !c.data)
  if (fallidas.length) return <ErrorCarga error={fallidas[0]!.error!} reintentar={() => fallidas.forEach((c) => c.refetch())} />
  if (consultas.some((c) => c.isPending)) return esqueleto
  return <Dibujar>{children}</Dibujar>
}
/** Como componente aparte, un fallo al dibujar cae en el <Aislar> más cercano. */
const Dibujar = ({ children }: { children: () => ReactNode }) => children()
