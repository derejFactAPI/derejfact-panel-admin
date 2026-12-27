import type { UseQueryResult } from '@tanstack/react-query'
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown, Inbox, Search } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import type { Opcion } from '@/api/constantes'
import { cn } from '@/lib/cn'
import { palabras, sinAcentos } from '@/lib/formato'
import { Aislar } from './Aislar'
import { Boton } from './basicos'
import { EsqueletoFilas, ErrorCarga } from './Cargas'
import { Elegir } from './Elegir'
import { Button } from './ui/button'
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from './ui/empty'
import { InputGroup, InputGroupAddon, InputGroupInput } from './ui/input-group'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs'

export interface Columna<T> {
  titulo: string
  celda: (fila: T) => ReactNode
  /** Si existe, la columna se puede ordenar por este valor. */
  orden?: (fila: T) => string | number
  derecha?: boolean
}

interface Props<T> {
  consulta: Pick<UseQueryResult<T[]>, 'data' | 'isPending' | 'error' | 'refetch'> & { isPlaceholderData?: boolean }
  columnas: Columna<T>[]
  clave: (fila: T) => string
  /** Texto en el que se busca. Sin él no aparece el buscador. */
  buscar?: (fila: T) => string
  pista?: string
  filtros?: ReactNode
  acciones?: (fila: T) => ReactNode
  alAbrir?: (fila: T) => void
  vacio: string
  porPagina?: number
  /** Total en la API cuando `consulta` trae solo una página. */
  total?: number
}

/** Un dato que rompa la búsqueda o el orden deja el aviso en el sitio de la tabla, no en toda la pantalla. */
export const Tabla = <T,>(p: Props<T>) => <Aislar que="la tabla"><Interior {...p} /></Aislar>

function Interior<T>({ consulta, columnas, clave, buscar, pista = 'Buscar', filtros, acciones, alAbrir, vacio, porPagina = 25, total }: Props<T>) {
  const [texto, setTexto] = useState('')
  const [pagina, setPagina] = useState(0)
  const [orden, setOrden] = useState<{ col: number; baja: boolean } | null>(null)

  const filas = useMemo(() => {
    const buscadas = palabras(texto)
    let r = consulta.data ?? []
    if (buscar && buscadas.length) {
      r = r.filter((f) => {
        const donde = sinAcentos(buscar(f))
        return buscadas.every((p) => donde.includes(p))
      })
    }
    const por = orden && columnas[orden.col]?.orden
    if (por) {
      const signo = orden.baja ? -1 : 1
      r = [...r].sort((a, b) => {
        const [x, y] = [por(a), por(b)]
        return signo * (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'es'))
      })
    }
    return r
  }, [consulta.data, texto, orden, buscar, columnas])

  const paginas = Math.max(1, Math.ceil(filas.length / porPagina))
  const actual = Math.min(pagina, paginas - 1)
  const visibles = filas.slice(actual * porPagina, (actual + 1) * porPagina)
  const ordenar = (col: number) => setOrden((o) => (o?.col !== col ? { col, baja: false } : o.baja ? null : { col, baja: true }))

  return (
    <section>
      {(buscar || filtros) && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {buscar && (
            <InputGroup className="flex-1 basis-64">
              <InputGroupInput
                type="search"
                aria-label={pista}
                placeholder={pista}
                value={texto}
                onChange={(e) => {
                  setTexto(e.target.value)
                  setPagina(0)
                }}
              />
              <InputGroupAddon><Search aria-hidden /></InputGroupAddon>
            </InputGroup>
          )}
          {filtros}
        </div>
      )}

      {consulta.error && consulta.data && (
        <div className="mb-3"><ErrorCarga titulo="No se pudo actualizar: estos datos son de antes" error={consulta.error} reintentar={consulta.refetch} /></div>
      )}
      {consulta.error && !consulta.data ? (
        <ErrorCarga error={consulta.error} reintentar={consulta.refetch} />
      ) : consulta.isPending || consulta.isPlaceholderData ? (
        <div className="md:overflow-hidden md:rounded-lg md:border">
          <div aria-hidden className="flex h-11 items-center border-b bg-muted text-[14px] font-semibold max-md:hidden">
            {columnas.map((c) => <span key={c.titulo} className="flex-1 truncate px-3">{c.titulo}</span>)}
          </div>
          <EsqueletoFilas columnas={columnas.length} />
        </div>
      ) : !filas.length ? (
        <Empty className="border border-linea">
          <EmptyHeader>
            <EmptyMedia variant="icon">{texto ? <Search aria-hidden /> : <Inbox aria-hidden />}</EmptyMedia>
            <EmptyTitle className="text-base">{texto ? `Nada coincide con «${texto}».` : vacio}</EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <div className="md:overflow-hidden md:rounded-lg md:border">
            <Table className="max-md:block">
              <TableHeader className="bg-muted max-md:sr-only">
                <TableRow className="hover:bg-transparent">
                  {columnas.map((c, i) => (
                    <TableHead
                      key={c.titulo}
                      scope="col"
                      aria-sort={orden?.col === i ? (orden.baja ? 'descending' : 'ascending') : undefined}
                      className={cn('h-11 px-3 text-[14px] font-semibold', c.derecha && 'text-right')}
                    >
                      {c.orden ? (
                        <Button type="button" variant="ghost" size="sm" onClick={() => ordenar(i)} className={cn('-mx-2 gap-1 px-2! text-[14px]', orden?.col === i && 'text-marca')}>
                          {c.titulo}
                          {orden?.col !== i ? <ChevronsUpDown className="size-3.5 opacity-40" aria-hidden /> : orden.baja ? <ArrowDown aria-hidden /> : <ArrowUp aria-hidden />}
                        </Button>
                      ) : (
                        c.titulo
                      )}
                    </TableHead>
                  ))}
                  {acciones && <TableHead scope="col" className="h-11 px-3 text-right text-[14px] font-semibold">Acciones</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody className="max-md:block">
                {visibles.map((f) => (
                  <Aislar key={clave(f)} alFallar={<TableRow className="max-md:block"><TableCell colSpan={columnas.length + 1} className="px-3 py-3 text-mal">Este registro llegó con datos que no se pueden mostrar.</TableCell></TableRow>}>
                    <Fila {...{ f, columnas, acciones, alAbrir }} />
                  </Aislar>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-tenue">
            <p>
              {total && total > filas.length ? `${filas.length.toLocaleString('es-DO')} de ${total.toLocaleString('es-DO')} resultados` : filas.length === 1 ? '1 resultado' : `${filas.length.toLocaleString('es-DO')} resultados`}
            </p>
            {paginas > 1 && <Paginas actual={actual} total={paginas} ir={setPagina} />}
          </div>
        </>
      )}
    </section>
  )
}

function Fila<T>({ f, columnas, acciones, alAbrir }: { f: T } & Pick<Props<T>, 'columnas' | 'acciones' | 'alAbrir'>) {
  return (
    <TableRow className="max-md:mb-3 max-md:block max-md:rounded-lg max-md:border! max-md:p-4">
      {columnas.map((c, i) => (
        <TableCell key={c.titulo} className={cn('px-3 py-3 whitespace-normal max-md:flex max-md:justify-between max-md:gap-4 max-md:px-0 max-md:py-1.5', c.derecha && 'md:text-right')}>
          <span className="shrink-0 text-[14px] text-tenue md:hidden">{c.titulo}</span>
          <div className="min-w-0 break-words max-md:text-right">
            {i === 0 && alAbrir ? (
              <Button type="button" variant="link" onClick={() => alAbrir(f)} className="h-auto p-0 text-left whitespace-normal max-md:text-right">
                {c.celda(f)}
              </Button>
            ) : (
              c.celda(f)
            )}
          </div>
        </TableCell>
      ))}
      {acciones && (
        <TableCell className="px-2 py-1 max-md:mt-2 max-md:block max-md:border-t max-md:px-0 max-md:pt-2 max-md:pb-0">
          <div className="flex justify-end">{acciones(f)}</div>
        </TableCell>
      )}
    </TableRow>
  )
}

export function Paginas({ actual, total, ir }: { actual: number; total: number; ir: (p: number) => void }) {
  return (
    <nav aria-label="Páginas" className="flex items-center gap-2">
      <Boton variante="borde" icono={ChevronLeft} aria-label="Página anterior" disabled={actual === 0} onClick={() => ir(actual - 1)} className="px-3" />
      <span>Página {actual + 1} de {total}</span>
      <Boton variante="borde" icono={ChevronRight} aria-label="Página siguiente" disabled={actual >= total - 1} onClick={() => ir(actual + 1)} className="px-3" />
    </nav>
  )
}

export function Filtro({ etiqueta, valor, alCambiar, opciones, todos }: { etiqueta: string; valor: string; alCambiar: (v: string) => void; opciones: Opcion[]; todos?: string }) {
  return <Elegir aria-label={etiqueta} valor={valor} alCambiar={alCambiar} opciones={opciones} vacio={todos} sePuedeVaciar={!!todos} className="w-56 max-w-full max-sm:w-full" />
}

/** `children` es el contenido de la pestaña elegida. */
export function Pestanas({ valor, alCambiar, opciones, children }: { valor: string; alCambiar: (v: string) => void; opciones: Opcion[]; children: ReactNode }) {
  return (
    <Tabs value={valor} onValueChange={alCambiar} className="gap-5">
      <div className="overflow-x-auto border-b pb-1">
        <TabsList variant="line">
          {opciones.map((o) => <TabsTrigger key={o.valor} value={o.valor} className="data-[state=active]:text-marca">{o.texto}</TabsTrigger>)}
        </TabsList>
      </div>
      <TabsContent value={valor}>{children}</TabsContent>
    </Tabs>
  )
}
