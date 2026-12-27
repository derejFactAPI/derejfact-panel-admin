import { useQuery } from '@tanstack/react-query'
import { ArrowDown, ArrowUp, EllipsisVertical, Minus, RefreshCw } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { Link } from 'react-router'
import { api } from '@/api/cliente'
import type { LogDgii, Pagina } from '@/api/tipos'
import { Seccion } from '@/components/basicos'
import { Carga, EsqueletoBarras, type Consulta } from '@/components/Cargas'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/cn'
import { numero } from '@/lib/formato'
import { porEstadoDgii } from './resumen'

// La librería de gráficos pesa: se carga después de lo demás.
const Tendencia = lazy(() => import('./Tendencia').then((m) => ({ default: m.Tendencia })))
const EnviosPorDia = lazy(() => import('./EnviosPorDia').then((m) => ({ default: m.EnviosPorDia })))

export const useLogs = () => useQuery({ queryKey: ['/dgii/logs/', 'resumen'], queryFn: () => api.get<Pagina<LogDgii>>('/dgii/logs/', { page_size: 200 }) })
/** Cifra con su tendencia: cuánto cambió, la curva y el paso al detalle. */
export function Indicador({ titulo, ruta, consulta, valor, serie, cambio, unidad = '%', contra, nota, menosEsMejor }: { titulo: string; ruta: string; consulta: Consulta; valor?: string; serie?: number[]; cambio?: number | null; unidad?: string; contra?: string; nota?: string; menosEsMejor?: boolean }) {
  const fallo = consulta.error && valor == null
  const sube = !!cambio && cambio > 0
  const baja = !!cambio && cambio < 0
  const Flecha = sube ? ArrowUp : baja ? ArrowDown : Minus
  const bien = menosEsMejor ? baja : sube
  const mal = menosEsMejor ? sube : baja
  return (
    <Card className="h-full gap-3 pt-4 pb-0">
      <CardHeader className="px-4">
        <CardTitle><h2 className="text-sm font-medium">{titulo}</h2></CardTitle>
        <CardAction>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="ghost" size="icon-sm" className="-mt-2 -mr-2" aria-label={`Opciones de ${titulo}`}><EllipsisVertical aria-hidden /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => void consulta.refetch()}><RefreshCw />Actualizar</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-1 items-end justify-between gap-2 px-4">
        <div className="min-w-0">
          <div className="text-3xl font-semibold tracking-tight tabular-nums">{valor ?? (consulta.error ? '—' : <Skeleton className="h-9 w-20" />)}</div>
          {fallo ? (
            <Button type="button" variant="link" onClick={() => void consulta.refetch()} className="h-auto p-0 text-mal">No cargó. Reintentar</Button>
          ) : nota ? (
            <p className="mt-1 text-xs text-muted-foreground">{nota}</p>
          ) : cambio === undefined ? (
            <Skeleton className="mt-1 h-4 w-24" />
          ) : (
            <p className="mt-1 text-xs text-muted-foreground">
              {cambio === null ? 'Sin datos para comparar' : (
                <>
                  <span className={cn('mr-1 inline-flex items-center gap-0.5 font-medium', bien && 'text-ok', mal && 'text-mal')}>
                    <Flecha className="size-3" aria-label={sube ? 'Subió' : baja ? 'Bajó' : 'Sin cambios'} />{numero(Math.abs(cambio))}{unidad}
                  </span>
                  <span className="block">{contra}</span>
                </>
              )}
            </p>
          )}
        </div>
        {serie && serie.length > 1 && (
          <Suspense fallback={<Skeleton className="h-14 w-24 shrink-0" />}>
            <Tendencia valores={serie} color={mal ? 'var(--mal)' : bien ? 'var(--ok)' : 'var(--grafica)'} />
          </Suspense>
        )}
      </CardContent>
      <CardFooter className="justify-end border-t px-4 py-2 [.border-t]:pt-2">
        <Button asChild variant="link" className="h-auto p-0"><Link to={ruta}>Ver informe</Link></Button>
      </CardFooter>
    </Card>
  )
}

const PUNTO: Record<string, string> = { ok: 'bg-ok', mal: 'bg-mal', marca: 'bg-grafica', aviso: 'bg-aviso' }

/**
 * Cuenta todos los registros de la DGII, no solo los últimos: son totales.
 * La lista de comprobantes no se puede pedir desde el panel, solo con API Key.
 */
export function Comprobantes() {
  const logs = useQuery({ queryKey: ['/dgii/logs/', 'conteo'], queryFn: () => api.todos<LogDgii>('/dgii/logs/', { page_size: 200 }) })
  return (
    <Seccion
      titulo="Comprobantes enviados a la DGII"
      accion={<Button asChild variant="link" className="h-auto p-0"><Link to="/logs-dgii">Ver informe</Link></Button>}
    >
      <Carga de={logs} esqueleto={<EsqueletoBarras />}>
        {() => {
          const { total, grupos } = porEstadoDgii(logs.data!)
          return (
            <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:flex">
              {[{ texto: 'Total', tono: '', valor: total }, ...grupos].map((g) => (
                <div key={g.texto} className="flex flex-col justify-between gap-1 rounded-md border p-3 xl:flex-1">
                  <dt className="flex items-center gap-2 text-muted-foreground">
                    {g.tono && <span aria-hidden className={cn('size-2 shrink-0 rounded-full', PUNTO[g.tono])} />}
                    {g.texto}
                  </dt>
                  <dd className="text-2xl font-semibold tabular-nums">{numero(g.valor)}</dd>
                </div>
              ))}
            </dl>
          )
        }}
      </Carga>
    </Seccion>
  )
}

export function Envios() {
  const logs = useLogs()
  const esqueleto = <Skeleton className="h-76 rounded-xl" />
  // Si falla, ya lo dice el bloque de arriba, que usa los mismos registros.
  if (logs.error && !logs.data) return null
  return logs.data ? <Suspense fallback={esqueleto}><EnviosPorDia logs={logs.data.results} /></Suspense> : esqueleto
}
