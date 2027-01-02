import type { UseQueryResult } from '@tanstack/react-query'
import { flexRender, getCoreRowModel, getPaginationRowModel, getSortedRowModel, useReactTable, type ColumnDef, type PaginationState, type Row, type SortingState, type VisibilityState } from '@tanstack/react-table'
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown, Columns3, Inbox, Search } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import type { Opcion } from '@/api/constantes'
import { cn } from '@/lib/cn'
import { palabras, sinAcentos } from '@/lib/formato'
import { Aislar } from './Aislar'
import { Boton } from './basicos'
import { EsqueletoFilas, ErrorCarga } from './Cargas'
import { Elegir } from './Elegir'
import { MenuAcciones, type Accion } from './MenuAcciones'
import { Button } from './ui/button'
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from './ui/dropdown-menu'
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
  /** Opciones del menú de tres puntos de cada fila. */
  acciones?: (fila: T) => Accion[]
  alAbrir?: (fila: T) => void
  vacio: string
  porPagina?: number
  /** Total en la API cuando `consulta` trae solo una página. */
  total?: number
}

/** Un dato que rompa la búsqueda o el orden deja el aviso en el sitio de la tabla, no en toda la pantalla. */
export const Tabla = <T,>(p: Props<T>) => <Aislar que="la tabla"><Interior {...p} /></Aislar>

/** La columna del panel, en la forma que entiende TanStack Table. */
const definir = <T,>({ titulo, celda, orden }: Columna<T>, i: number): ColumnDef<T> => ({
  id: titulo,
  accessorFn: (f) => orden?.(f) ?? '',
  header: titulo,
  cell: ({ row }) => celda(row.original),
  enableSorting: !!orden,
  // La primera identifica la fila: no se puede ocultar.
  enableHiding: i > 0,
  sortDescFirst: false,
  sortingFn: (a, b, id) => {
    const [x, y] = [a.getValue(id), b.getValue(id)]
    return typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'es')
  },
})

function Interior<T>({ consulta, columnas, clave, buscar, pista = 'Buscar', filtros, acciones, alAbrir, vacio, porPagina = 25, total }: Props<T>) {
  const [texto, setTexto] = useState('')
  const [paginacion, setPaginacion] = useState<PaginationState>({ pageIndex: 0, pageSize: porPagina })
  const [orden, setOrden] = useState<SortingState>([])
  const [visibles, setVisibles] = useState<VisibilityState>({})

  const filas = useMemo(() => {
    const todas = consulta.data ?? []
    const buscadas = palabras(texto)
    if (!buscar || !buscadas.length) return todas
    return todas.filter((f) => {
      const donde = sinAcentos(buscar(f))
      return buscadas.every((p) => donde.includes(p))
    })
  }, [consulta.data, texto, buscar])
  const definiciones = useMemo(() => columnas.map(definir), [columnas])

  // eslint-disable-next-line react-hooks/incompatible-library
  const tabla = useReactTable({
    data: filas,
    columns: definiciones,
    state: { sorting: orden, pagination: paginacion, columnVisibility: visibles },
    onSortingChange: setOrden,
    onPaginationChange: setPaginacion,
    onColumnVisibilityChange: setVisibles,
    getRowId: clave,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    autoResetPageIndex: false,
  })

  const paginas = Math.max(1, tabla.getPageCount())
  const actual = Math.min(paginacion.pageIndex, paginas - 1)
  // Si al borrar o filtrar la página deja de existir, se vuelve a la última.
  if (actual !== paginacion.pageIndex) setPaginacion((p) => ({ ...p, pageIndex: actual }))
  const ocultables = tabla.getAllLeafColumns().filter((c) => c.getCanHide())
  const mostradas = tabla.getVisibleLeafColumns().length + (acciones ? 1 : 0)

  return (
    <section>
      {(buscar || filtros || ocultables.length > 1) && (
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
                  setPaginacion((p) => ({ ...p, pageIndex: 0 }))
                }}
              />
              <InputGroupAddon><Search aria-hidden /></InputGroupAddon>
            </InputGroup>
          )}
          {filtros}
          {/* En el móvil cada fila es una tarjeta: no hay columnas que elegir. */}
          {ocultables.length > 1 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="outline" className="ml-auto max-md:hidden"><Columns3 aria-hidden />Columnas</Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {ocultables.map((c) => (
                  <DropdownMenuCheckboxItem key={c.id} checked={c.getIsVisible()} onCheckedChange={(v) => c.toggleVisibility(!!v)} onSelect={(e) => e.preventDefault()}>
                    {c.id}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      )}

      {consulta.error && consulta.data && (
        <div className="mb-3"><ErrorCarga titulo="No se pudo actualizar: estos datos son de antes" error={consulta.error} reintentar={consulta.refetch} /></div>
      )}
      {consulta.error && !consulta.data ? (
        <ErrorCarga error={consulta.error} reintentar={consulta.refetch} />
      ) : consulta.isPending || consulta.isPlaceholderData ? (
        <div className="md:overflow-hidden md:rounded-lg md:border">
          <div aria-hidden className="flex h-10 items-center border-b bg-muted font-medium max-md:hidden">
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
                {tabla.getHeaderGroups().map((grupo) => (
                  <TableRow key={grupo.id} className="hover:bg-transparent">
                    {grupo.headers.map((h) => {
                      const sentido = h.column.getIsSorted()
                      return (
                        <TableHead
                          key={h.id}
                          scope="col"
                          aria-sort={sentido ? (sentido === 'desc' ? 'descending' : 'ascending') : undefined}
                          className={cn('h-10 px-3 font-medium', columnas.find((c) => c.titulo === h.column.id)?.derecha && 'text-right')}
                        >
                          {h.column.getCanSort() ? (
                            <Button type="button" variant="ghost" size="sm" onClick={h.column.getToggleSortingHandler()} className={cn('-mx-2 gap-1 px-2!', sentido && 'text-marca')}>
                              {flexRender(h.column.columnDef.header, h.getContext())}
                              {!sentido ? <ChevronsUpDown className="size-3.5 opacity-40" aria-hidden /> : sentido === 'desc' ? <ArrowDown aria-hidden /> : <ArrowUp aria-hidden />}
                            </Button>
                          ) : (
                            flexRender(h.column.columnDef.header, h.getContext())
                          )}
                        </TableHead>
                      )
                    })}
                    {acciones && <TableHead scope="col" className="h-10 px-3 text-right font-medium">Acciones</TableHead>}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody className="max-md:block">
                {tabla.getRowModel().rows.map((fila) => (
                  <Aislar key={fila.id} alFallar={<TableRow className="max-md:block"><TableCell colSpan={mostradas} className="px-3 py-3 text-mal">Este registro llegó con datos que no se pueden mostrar.</TableCell></TableRow>}>
                    <Fila {...{ fila, columnas, acciones, alAbrir }} />
                  </Aislar>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-tenue">
            <p>
              {total && total > filas.length ? `${filas.length.toLocaleString('es-DO')} de ${total.toLocaleString('es-DO')} resultados` : filas.length === 1 ? '1 resultado' : `${filas.length.toLocaleString('es-DO')} resultados`}
            </p>
            {paginas > 1 && <Paginas actual={actual} total={paginas} ir={tabla.setPageIndex} />}
          </div>
        </>
      )}
    </section>
  )
}

function Fila<T>({ fila, columnas, acciones, alAbrir }: { fila: Row<T> } & Pick<Props<T>, 'columnas' | 'acciones' | 'alAbrir'>) {
  const f = fila.original
  return (
    <TableRow className="max-md:mb-3 max-md:block max-md:rounded-lg max-md:border! max-md:p-4">
      {fila.getVisibleCells().map((celda) => {
        // Por título y no por posición: la posición cambia al ocultar columnas.
        const c = columnas.find((x) => x.titulo === celda.column.id)!
        const contenido = flexRender(celda.column.columnDef.cell, celda.getContext())
        return (
          <TableCell key={celda.id} className={cn('px-3 py-3 whitespace-normal max-md:flex max-md:justify-between max-md:gap-4 max-md:px-0 max-md:py-1.5', c.derecha && 'md:text-right')}>
            <span className="shrink-0 text-[14px] text-tenue md:hidden">{c.titulo}</span>
            <div className="min-w-0 break-words max-md:text-right">
              {c === columnas[0] && alAbrir ? (
                <Button type="button" variant="link" onClick={() => alAbrir(f)} className="h-auto p-0 text-left whitespace-normal max-md:text-right">
                  {contenido}
                </Button>
              ) : (
                contenido
              )}
            </div>
          </TableCell>
        )
      })}
      {acciones && (
        <TableCell className="px-2 py-1 max-md:mt-2 max-md:block max-md:border-t max-md:px-0 max-md:pt-2 max-md:pb-0">
          <div className="flex justify-end"><MenuAcciones acciones={acciones(f)} /></div>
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
