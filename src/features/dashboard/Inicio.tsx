import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowDown, ArrowUp, EllipsisVertical, Minus, RefreshCw, TriangleAlert } from 'lucide-react'
import { lazy, Suspense, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { api, latenciaMediana } from '@/api/cliente'
import { ESTADOS_EMPRESA, ESTADOS_PAGO, METODOS_PAGO, textoDe } from '@/api/constantes'
import { useApiKeys, useEmpresas, useNombres, usePagos, usePaquetes, usePlanes, useSecuenciales, useSuscripciones, useUsuarios } from '@/api/consultas'
import type { ApiKey, LogDgii, Pagina } from '@/api/tipos'
import { useSesion } from '@/app/sesion'
import { Aislar } from '@/components/Aislar'
import { Boton, Encabezado, Estado, Seccion } from '@/components/basicos'
import { Carga, EsqueletoBarras, EsqueletoLista, type Consulta } from '@/components/Cargas'
import { useTodosLosPagos } from '@/features/pagos/todos'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle } from '@/components/ui/item'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/cn'
import { dinero, fecha, fechaHora, numero } from '@/lib/formato'
import { acumulado, aceptacionPorDia, contar, enPeriodo, latenciaPorDia, porEstadoDgii, porSemana, resumenDgii, variacion, type Barra } from './resumen'

// La librería de gráficos pesa: se carga después de lo demás.
const Barras = lazy(() => import('./Barras').then((m) => ({ default: m.Barras })))
const Tendencia = lazy(() => import('./Tendencia').then((m) => ({ default: m.Tendencia })))
const EnviosPorDia = lazy(() => import('./EnviosPorDia').then((m) => ({ default: m.EnviosPorDia })))

const useLogs = () => useQuery({ queryKey: ['/dgii/logs/', 'resumen'], queryFn: () => api.get<Pagina<LogDgii>>('/dgii/logs/', { page_size: 200 }) })

/** Cada bloque pide lo suyo: si uno falla o tarda, los demás se ven igual. Las peticiones repetidas se comparten. */
export default function Inicio() {
  const { usuario } = useSesion()
  const cache = useQueryClient()
  const [actualizando, setActualizando] = useState(false)
  return (
    <>
      <Encabezado titulo={usuario?.nombre ? `Hola, ${usuario.nombre}` : 'Panel general'} texto="Así está DerejFact ahora mismo.">
        <Boton
          variante="borde"
          icono={RefreshCw}
          cargando={actualizando}
          onClick={async () => {
            setActualizando(true)
            await cache.invalidateQueries()
            setActualizando(false)
          }}
        >
          Actualizar
        </Boton>
      </Encabezado>
      <div className="flex flex-col gap-4 md:gap-6">
        <Aislar que="las cifras principales"><Principales /></Aislar>
        <Aislar que="el conteo de comprobantes"><Comprobantes /></Aislar>
        <div className="grid gap-4 md:gap-6 xl:grid-cols-3">
          <div className="min-w-0 empty:hidden xl:col-span-2"><Aislar que="la gráfica de facturas"><Envios /></Aislar></div>
          <div className="min-w-0"><Aislar que="los avisos"><Atencion /></Aislar></div>
        </div>
        <Aislar que="los totales"><Totales /></Aislar>
        <div className="grid gap-4 md:gap-6 lg:grid-cols-2">
          <Bloque titulo="Pagos recientes" ruta="/pagos?ver=TODOS"><PagosRecientes /></Bloque>
          <Bloque titulo="Últimas empresas" ruta="/empresas"><UltimasEmpresas /></Bloque>
          <Bloque titulo="Suscripciones por plan"><PorPlan /></Bloque>
          <Bloque titulo="Estado de las empresas"><PorEstado /></Bloque>
          <Bloque titulo="Métodos de pago"><PorMetodo /></Bloque>
          <Bloque titulo="Estado de las API Keys"><PorKey /></Bloque>
        </div>
      </div>
    </>
  )
}

/** Lo que se mira primero: clientes, cobros pendientes y si la DGII está aceptando. */
function Principales() {
  const empresas = useEmpresas()
  const suscripciones = useSuscripciones()
  const pendientes = usePagos('PENDIENTE')
  const pagos = useTodosLosPagos()
  const logs = useLogs()
  const [ahora] = useState(() => Date.now())
  const dgii = logs.data ? resumenDgii(logs.data.results) : null
  const dias = logs.data ? aceptacionPorDia(logs.data.results) : []
  const altas = empresas.data?.map((e) => e.creado_at)
  const inicios = suscripciones.data?.map((s) => s.fecha_inicio)
  const cobros = pagos.data?.map((p) => p.creado_at)
  return (
    <section aria-label="Cifras principales" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Indicador
        titulo="Empresas activas"
        ruta="/empresas"
        consulta={empresas}
        valor={empresas.data && numero(empresas.data.filter((e) => e.activa && e.estado === 'ACTIVA').length)}
        serie={altas && acumulado(altas, ahora)}
        cambio={altas && variacion(altas.length, altas.length - enPeriodo(altas, ahora, 30))}
        contra="registradas, vs. hace un mes"
      />
      <Indicador
        titulo="Suscripciones activas"
        ruta="/suscripciones"
        consulta={suscripciones}
        valor={suscripciones.data && numero(suscripciones.data.filter((s) => s.esta_activa).length)}
        serie={inicios && acumulado(inicios, ahora)}
        cambio={inicios && variacion(inicios.length, inicios.length - enPeriodo(inicios, ahora, 30))}
        contra="iniciadas, vs. hace un mes"
      />
      <Indicador
        titulo="Pagos por confirmar"
        ruta="/pagos"
        consulta={pendientes}
        valor={pendientes.data && numero(pendientes.data.length)}
        serie={cobros && porSemana(cobros, ahora)}
        cambio={cobros && variacion(enPeriodo(cobros, ahora, 30), enPeriodo(cobros, ahora, 30, 30))}
        contra="pagos registrados, vs. mes anterior"
      />
      <Indicador
        titulo="Aceptación de la DGII"
        ruta="/logs-dgii"
        consulta={logs}
        valor={dgii ? (dgii.aceptacion === null ? 'Sin datos' : `${dgii.aceptacion.toLocaleString('es-DO')}%`) : undefined}
        serie={logs.data && dias}
        cambio={logs.data && (dias.length > 1 ? Math.round(dias.at(-1)! - dias.at(-2)!) : null)}
        unidad=" pts"
        contra="último día, vs. el anterior"
      />
    </section>
  )
}

/** Cifra con su tendencia: cuánto cambió, la curva y el paso al detalle. */
function Indicador({ titulo, ruta, consulta, valor, serie, cambio, unidad = '%', contra, nota, menosEsMejor }: { titulo: string; ruta: string; consulta: Consulta; valor?: string; serie?: number[]; cambio?: number | null; unidad?: string; contra?: string; nota?: string; menosEsMejor?: boolean }) {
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
function Comprobantes() {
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

function Envios() {
  const logs = useLogs()
  const esqueleto = <Skeleton className="h-76 rounded-xl" />
  // Si falla, ya lo dice el bloque de arriba, que usa los mismos registros.
  if (logs.error && !logs.data) return null
  return logs.data ? <Suspense fallback={esqueleto}><EnviosPorDia logs={logs.data.results} /></Suspense> : esqueleto
}

const caducada = (k: ApiKey) => !!k.expira_at && new Date(k.expira_at) < new Date()

function Totales() {
  const paquetes = usePaquetes()
  const keys = useApiKeys()
  const usuarios = useUsuarios()
  const planes = usePlanes()
  const secuenciales = useSecuenciales()
  const logs = useLogs()
  const [ahora] = useState(() => Date.now())
  const dgii = logs.data ? resumenDgii(logs.data.results) : null
  const latencia = latenciaMediana()
  const tiempos = logs.data ? latenciaPorDia(logs.data.results) : []
  const milisegundos = (v: number | null) => (v === null ? 'Sin datos' : `${numero(v)} ms`)

  const activos = paquetes.data?.filter((p) => p.estado === 'ACTIVO')
  const compras = paquetes.data?.map((p) => p.fecha_compra)
  const comprados = paquetes.data?.map((p) => p.total_comprobantes)
  const claves = keys.data?.map((k) => k.creado_at)
  const personas = usuarios.data?.map((u) => u.creado_at)
  return (
    <section aria-label="Actividad y sistema" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Indicador
        titulo="Comprobantes sin usar"
        ruta="/paquetes"
        consulta={paquetes}
        valor={activos && numero(activos.reduce((t, p) => t + p.comprobantes_restantes, 0))}
        serie={compras && porSemana(compras, ahora, 12, comprados)}
        cambio={compras && variacion(enPeriodo(compras, ahora, 30, 0, comprados), enPeriodo(compras, ahora, 30, 30, comprados))}
        contra="asignados, vs. mes anterior"
      />
      <Indicador
        titulo="Paquetes activos"
        ruta="/paquetes"
        consulta={paquetes}
        valor={activos && numero(activos.length)}
        serie={compras && porSemana(compras, ahora)}
        cambio={compras && variacion(enPeriodo(compras, ahora, 30), enPeriodo(compras, ahora, 30, 30))}
        contra="paquetes nuevos, vs. mes anterior"
      />
      <Indicador
        titulo="API Keys activas"
        ruta="/api-keys"
        consulta={keys}
        valor={keys.data && numero(keys.data.filter((k) => k.activa && !k.revocado_at && !caducada(k)).length)}
        serie={claves && acumulado(claves, ahora)}
        cambio={claves && variacion(claves.length, claves.length - enPeriodo(claves, ahora, 30))}
        contra="creadas, vs. hace un mes"
      />
      <Indicador
        titulo="Usuarios"
        ruta="/usuarios"
        consulta={usuarios}
        valor={personas && numero(personas.length)}
        serie={personas && acumulado(personas, ahora)}
        cambio={personas && variacion(personas.length, personas.length - enPeriodo(personas, ahora, 30))}
        contra="registrados, vs. hace un mes"
      />
      <Indicador titulo="Planes activos" ruta="/planes" consulta={planes} valor={planes.data && numero(planes.data.filter((p) => p.activo).length)} nota={planes.data && `de ${numero(planes.data.length)} en el catálogo`} />
      <Indicador titulo="Secuencias bloqueadas" ruta="/secuenciales?estado=bloqueado" consulta={secuenciales} valor={secuenciales.data && numero(secuenciales.data.filter((s) => s.bloqueado).length)} nota={secuenciales.data && `de ${numero(secuenciales.data.length)} secuencias registradas`} />
      <Indicador
        titulo="Respuesta de la DGII"
        ruta="/logs-dgii"
        consulta={logs}
        valor={dgii ? milisegundos(dgii.latencia) : undefined}
        serie={logs.data && tiempos}
        cambio={logs.data && (tiempos.length > 1 ? variacion(tiempos.at(-1)!, tiempos.at(-2)!) : null)}
        menosEsMejor
        contra="último día, vs. el anterior"
      />
      <Indicador titulo="Respuesta de la API" ruta="/logs-dgii" consulta={logs} valor={latencia === null ? undefined : milisegundos(latencia)} nota="Medida desde este navegador" />
    </section>
  )
}

/** Lo que hay que hacer. Si una lista no llega, su cifra ya lo dice. */
function Atencion() {
  const empresas = useEmpresas()
  const secuenciales = useSecuenciales()
  const nombres = useNombres()
  const sinCertificado = empresas.data?.filter((e) => e.estado === 'PENDIENTE_CERTIFICADO') ?? []
  const bloqueados = secuenciales.data?.filter((s) => s.bloqueado) ?? []
  const agotandose = secuenciales.data?.filter((s) => s.casi_agotado && !s.bloqueado) ?? []
  const listo = !!empresas.data && !!secuenciales.data
  const nada = !sinCertificado.length && !bloqueados.length && !agotandose.length
  return (
    <Card className="h-full gap-4">
      <CardHeader>
        <CardTitle>
          <h2 className="flex items-center gap-2 text-base font-semibold"><TriangleAlert className="size-4 text-aviso" aria-hidden />Necesita tu atención</h2>
        </CardTitle>
        <CardDescription>Lo que puede impedir que una empresa facture.</CardDescription>
      </CardHeader>
      <CardContent>
        {nada ? (
          listo ? <p className="text-muted-foreground">Todo al día.</p> : <Skeleton className="h-20" />
        ) : (
          <ItemGroup className="gap-2">
            {sinCertificado.length > 0 && (
              <Aviso ruta="/empresas?estado=PENDIENTE_CERTIFICADO" titulo={sinCertificado.length === 1 ? '1 empresa sin certificado digital' : `${sinCertificado.length} empresas sin certificado digital`} quienes={sinCertificado.map((e) => e.razon_social)} />
            )}
            {bloqueados.length > 0 && (
              <Aviso ruta="/secuenciales?estado=bloqueado" titulo={bloqueados.length === 1 ? '1 secuencia bloqueada' : `${bloqueados.length} secuencias bloqueadas`} quienes={bloqueados.map((s) => `${nombres.empresa(s.empresa)}, tipo ${s.tipo_ecf}`)} />
            )}
            {agotandose.length > 0 && (
              <Aviso ruta="/secuenciales?estado=agotandose" titulo={agotandose.length === 1 ? '1 secuencia casi agotada' : `${agotandose.length} secuencias casi agotadas`} quienes={agotandose.map((s) => `${nombres.empresa(s.empresa)}, tipo ${s.tipo_ecf}`)} />
            )}
          </ItemGroup>
        )}
      </CardContent>
    </Card>
  )
}

function PorPlan() {
  const suscripciones = useSuscripciones()
  const planes = usePlanes()
  return (
    <Carga de={[suscripciones, planes]} esqueleto={<EsqueletoBarras />}>
      {() => {
        const nombre = new Map(planes.data!.map((p) => [p.id, p.nombre]))
        return <Grafica datos={contar(suscripciones.data!.filter((s) => s.esta_activa), (s) => nombre.get(s.plan) ?? '—')} />
      }}
    </Carga>
  )
}

function PorEstado() {
  const empresas = useEmpresas()
  return <Carga de={empresas} esqueleto={<EsqueletoBarras />}>{() => <Grafica datos={contar(empresas.data!, (e) => textoDe(ESTADOS_EMPRESA, e.estado))} />}</Carga>
}

function PorMetodo() {
  const pagos = usePagos('CONFIRMADO')
  return <Carga de={pagos} esqueleto={<EsqueletoBarras />}>{() => <Grafica datos={contar(pagos.data!.filter((p) => p.metodo_pago), (p) => textoDe(METODOS_PAGO, p.metodo_pago))} />}</Carga>
}

function PorKey() {
  const keys = useApiKeys()
  return <Carga de={keys} esqueleto={<EsqueletoBarras />}>{() => <Grafica datos={contar(keys.data!, (k) => (k.revocado_at ? 'Revocada' : !k.activa ? 'Inactiva' : caducada(k) ? 'Expirada' : 'Activa'))} />}</Carga>
}

const NADA = <p className="py-3 text-tenue">Todavía no hay nada.</p>

function UltimasEmpresas() {
  const empresas = useEmpresas()
  return (
    <Carga de={empresas} esqueleto={<EsqueletoLista filas={5} />}>
      {() => !empresas.data!.length ? NADA : (
        <ItemGroup>
          {[...empresas.data!].sort((a, b) => b.creado_at.localeCompare(a.creado_at)).slice(0, 5).map((e) => (
            <Linea key={e.id} ruta={`/empresas?ver=${e.id}`} titulo={e.razon_social} texto={fecha(e.creado_at)}><Estado de={ESTADOS_EMPRESA} valor={e.estado} /></Linea>
          ))}
        </ItemGroup>
      )}
    </Carga>
  )
}

function PagosRecientes() {
  const pagos = useTodosLosPagos()
  return (
    <Carga de={pagos} esqueleto={<EsqueletoLista filas={5} />}>
      {() => !pagos.data!.length ? NADA : (
        <ItemGroup>
          {pagos.data!.slice(0, 5).map((p) => (
            <Linea key={p.id} ruta={`/pagos?ver=${p.estado}`} titulo={p.empresa_nombre} texto={`${dinero(p.monto, p.moneda)}, ${fechaHora(p.creado_at)}`}><Estado de={ESTADOS_PAGO} valor={p.estado} /></Linea>
          ))}
        </ItemGroup>
      )}
    </Carga>
  )
}

function Aviso({ ruta, titulo, quienes }: { ruta: string; titulo: string; quienes: string[] }) {
  return (
    <div role="listitem">
      <Item asChild variant="outline" size="sm">
        <Link to={ruta}>
          <ItemContent>
            <ItemTitle>{titulo}</ItemTitle>
            <ItemDescription>{quienes.slice(0, 3).join('; ')}{quienes.length > 3 && ` y ${quienes.length - 3} más`}</ItemDescription>
          </ItemContent>
        </Link>
      </Item>
    </div>
  )
}

function Grafica({ datos }: { datos: Barra[] }) {
  if (!datos.length) return <p className="text-tenue">Todavía no hay datos.</p>
  return <Suspense fallback={<EsqueletoBarras />}><Barras datos={datos} /></Suspense>
}

function Bloque({ titulo, ruta, children }: { titulo: string; ruta?: string; children: ReactNode }) {
  return (
    <Seccion titulo={titulo} accion={ruta && <Button asChild variant="link" className="h-auto p-0"><Link to={ruta}>Ver todo</Link></Button>}>
      <Aislar que="este bloque">{children}</Aislar>
    </Seccion>
  )
}

function Linea({ ruta, titulo, texto, children }: { ruta: string; titulo: string; texto: string; children: ReactNode }) {
  return (
    <div role="listitem" className="border-b border-linea last:border-0">
      <Item asChild size="sm" className="flex-nowrap px-1">
        <Link to={ruta}>
          <ItemContent>
            <ItemTitle><span className="truncate">{titulo}</span></ItemTitle>
            <ItemDescription>{texto}</ItemDescription>
          </ItemContent>
          <ItemActions>{children}</ItemActions>
        </Link>
      </Item>
    </div>
  )
}
