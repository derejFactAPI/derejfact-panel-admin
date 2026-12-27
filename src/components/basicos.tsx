import { CircleAlert, CircleCheck, Info, TriangleAlert, type LucideIcon } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { textoDe, type Opcion, type Tono } from '@/api/constantes'
import { cn } from '@/lib/cn'
import { Alert, AlertDescription, AlertTitle } from './ui/alert'
import { Avatar, AvatarFallback } from './ui/avatar'
import { Badge } from './ui/badge'
import { Button } from './ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from './ui/card'
import { Progress } from './ui/progress'
import { Spinner } from './ui/spinner'
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip'

const VARIANTES = { principal: 'default', borde: 'outline', suave: 'ghost', peligro: 'destructive' } as const

interface BotonProps extends Omit<ComponentProps<typeof Button>, 'variant'> {
  variante?: keyof typeof VARIANTES
  icono?: LucideIcon
  cargando?: boolean
}

export function Boton({ variante = 'principal', icono: Icono, cargando, className, children, disabled, type = 'button', ...resto }: BotonProps) {
  return (
    <Button type={type} variant={VARIANTES[variante]} disabled={disabled || cargando} className={cn(variante === 'suave' && 'text-marca', className)} {...resto}>
      {cargando ? <Spinner aria-label="Guardando" /> : Icono && <Icono aria-hidden />}
      {children}
    </Button>
  )
}

/** Botón de solo icono: la etiqueta es obligatoria y se muestra al pasar el ratón. */
export function BotonIcono({ etiqueta, icono: Icono, peligro, ...resto }: { etiqueta: string; icono: LucideIcon; peligro?: boolean } & ComponentProps<typeof Button>) {
  return (
    <Tooltip>
      {/* Al cerrar una ventana el foco vuelve aquí: la ayuda solo se abre si se navega con el teclado. */}
      <TooltipTrigger asChild onFocus={(e) => !e.currentTarget.matches(':focus-visible') && e.preventDefault()}>
        <Button type="button" variant="ghost" size="icon" aria-label={etiqueta} className={peligro ? 'text-mal hover:bg-mal-suave hover:text-mal' : 'text-tenue'} {...resto}>
          <Icono aria-hidden />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{etiqueta}</TooltipContent>
    </Tooltip>
  )
}

export const Etiqueta = ({ tono = 'neutro', children }: { tono?: Tono; children: ReactNode }) => <Badge variant={tono}>{children}</Badge>

export function Estado({ de, valor }: { de: Opcion[]; valor: string }) {
  return <Etiqueta tono={de.find((o) => o.valor === valor)?.tono}>{textoDe(de, valor)}</Etiqueta>
}

export const SiNo = ({ valor, si = 'Activo', no = 'Inactivo' }: { valor: boolean; si?: string; no?: string }) => (
  <Etiqueta tono={valor ? 'ok' : 'neutro'}>{valor ? si : no}</Etiqueta>
)

export function Encabezado({ titulo, texto, children }: { titulo: string; texto: string; children?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{titulo}</h1>
        <p className="mt-1 max-w-[80ch] text-muted-foreground">{texto}</p>
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  )
}

/** Un bloque de pantalla: tarjeta con su título y, si hace falta, una acción a la derecha. */
export function Seccion({ titulo, accion, nivel = 2, className, children }: { titulo: string; accion?: ReactNode; nivel?: 2 | 3; className?: string; children: ReactNode }) {
  const Titulo = `h${nivel}` as const
  return (
    <section className="min-w-0">
      <Card className={cn('h-full gap-4', className)}>
        <CardHeader>
          <CardTitle><Titulo className="text-base leading-snug font-semibold break-words">{titulo}</Titulo></CardTitle>
          {accion && <CardAction>{accion}</CardAction>}
        </CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
    </section>
  )
}

/** La API no guarda fotos: se muestran las iniciales. El nombre va escrito al lado, así que no se lee dos veces. */
export function Iniciales({ nombre, className }: { nombre: string; className?: string }) {
  const [primera = '', segunda = ''] = nombre.trim().split(/\s+/)
  return (
    <Avatar size="lg" aria-hidden>
      <AvatarFallback className={cn('bg-marca-suave font-semibold text-marca-fuerte', className)}>{(primera.charAt(0) + segunda.charAt(0)).toUpperCase()}</AvatarFallback>
    </Avatar>
  )
}

const ICONOS: Record<Tono, LucideIcon> = { ok: CircleCheck, aviso: TriangleAlert, mal: CircleAlert, marca: Info, neutro: Info }

export function Nota({ tono = 'marca', titulo, children }: { tono?: Tono; titulo?: string; children: ReactNode }) {
  const Icono = ICONOS[tono]
  return (
    <Alert role="note" variant={tono}>
      <Icono aria-hidden />
      {titulo && <AlertTitle>{titulo}</AlertTitle>}
      <AlertDescription className="block">{children}</AlertDescription>
    </Alert>
  )
}

export function Dato({ nombre, children }: { nombre: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-6 gap-y-1 border-b border-linea py-2.5 last:border-0">
      <dt className="text-tenue">{nombre}</dt>
      <dd className="min-w-0 text-right font-medium break-words">{children}</dd>
    </div>
  )
}

export function Uso({ usado, total }: { usado: number; total: number }) {
  const pct = total ? Math.min(100, Math.round((usado / total) * 100)) : 0
  return (
    <div className="min-w-32">
      <div className="mb-1 flex justify-between gap-3 text-[13px]">
        <span>{usado.toLocaleString('es-DO')} de {total.toLocaleString('es-DO')}</span>
        <span className="text-tenue">{pct}%</span>
      </div>
      <Progress value={pct} aria-label="Uso" className={cn('h-1.5', pct >= 90 && 'bg-mal/20 *:bg-mal')} />
    </div>
  )
}
