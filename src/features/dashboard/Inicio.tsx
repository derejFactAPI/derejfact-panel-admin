import { useQuery, useQueryClient } from '@tanstack/react-query'
import { RefreshCw, TriangleAlert } from 'lucide-react'
import { lazy, Suspense, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { api, latenciaMediana } from '@/api/cliente'
import { ESTADOS_EMPRESA, ESTADOS_PAGO, METODOS_PAGO, textoDe } from '@/api/constantes'
import { useApiKeys, useEmpresas, useNombres, usePagos, usePaquetes, usePlanes, useSecuenciales, useSuscripciones, useUsuarios } from '@/api/consultas'
import type { ApiKey, LogDgii, Pagina } from '@/api/tipos'
import { useSesion } from '@/app/sesion'
import { Aislar } from '@/components/Aislar'
import { Boton, Encabezado, Estado } from '@/components/basicos'
import { Carga, EsqueletoBarras, EsqueletoLista, type Consulta } from '@/components/Cargas'
import { useTodosLosPagos } from '@/features/pagos/todos'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/cn'
import { dinero, fecha, fechaHora, numero } from '@/lib/formato'
import { contar, resumenDgii, type Barra } from './resumen'

// La librería de gráficos pesa: se carga después de lo demás.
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
      <Aislar que="la conexión con la DGII"><Conexion /></Aislar>
      <div className="mt-6 empty:hidden"><Aislar que="la gráfica de facturas"><Envios /></Aislar></div>
      <Aislar que="los totales"><Contadores /></Aislar>
      <Aislar que="los avisos"><Atencion /></Aislar>
      <div className="grid gap-x-10 gap-y-8 lg:grid-cols-2">
        <Bloque titulo="Suscripciones por plan"><PorPlan /></Bloque>
        <Bloque titulo="Estado de las empresas"><PorEstado /></Bloque>
        <Bloque titulo="Métodos de pago"><PorMetodo /></Bloque>
        <Bloque titulo="Estado de las API Keys"><PorKey /></Bloque>
        <Bloque titulo="Últimas empresas" ruta="/empresas"><UltimasEmpresas /></Bloque>
        <Bloque titulo="Pagos recientes" ruta="/pagos?ver=TODOS"><PagosRecientes /></Bloque>
      </div>
    </>
  )
}

function Conexion() {
  const logs = useLogs()
  const dgii = logs.data ? resumenDgii(logs.data.results) : null
  const latencia = latenciaMediana()
  const fallo = logs.error && !logs.data
  return (
    <section aria-label="Conexión con la DGII" className="grid gap-px overflow-hidden rounded-2xl bg-white/20 text-white sm:grid-cols-3">
      <Medida titulo="Aceptación de la DGII" valor={dgii?.aceptacion == null ? null : `${dgii.aceptacion.toLocaleString('es-DO')}%`} cargando={logs.isPending}>
        {fallo ? (
          <>{logs.error.message} <button type="button" onClick={() => void logs.refetch()} className="font-semibold text-white underline">Volver a intentar</button></>
        ) : dgii && dgii.aceptacion !== null ? `${numero(dgii.aceptados)} aceptados y ${numero(dgii.errores)} con error, en los últimos ${numero(logs.data!.results.length)} registros` : 'Aparecerá con el primer envío a la DGII'}
      </Medida>
      <Medida titulo="Respuesta de la DGII" valor={dgii?.latencia == null ? null : `${numero(dgii.latencia)} ms`} cargando={logs.isPending}>
        Tiempo habitual de esos registros
      </Medida>
      <Medida titulo="Respuesta de la API" valor={latencia == null ? null : `${numero(latencia)} ms`} cargando={latencia == null && logs.isPending}>
        Medida desde este navegador
      </Medida>
    </section>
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

function Contadores() {
  const empresas = useEmpresas()
  const suscripciones = useSuscripciones()
  const paquetes = usePaquetes()
  const keys = useApiKeys()
  const usuarios = useUsuarios()
  const planes = usePlanes()
  const pendientes = usePagos('PENDIENTE')
  const secuenciales = useSecuenciales()
  return (
    <ul className="my-6 grid grid-cols-2 gap-x-6 sm:grid-cols-4">
      <Contador texto="Empresas activas" ruta="/empresas" consulta={empresas} valor={empresas.data?.filter((e) => e.activa && e.estado === 'ACTIVA').length} />
      <Contador texto="Suscripciones activas" ruta="/suscripciones" consulta={suscripciones} valor={suscripciones.data?.filter((s) => s.esta_activa).length} />
      <Contador texto="Paquetes activos" ruta="/paquetes" consulta={paquetes} valor={paquetes.data?.filter((p) => p.estado === 'ACTIVO').length} />
      <Contador texto="API Keys activas" ruta="/api-keys" consulta={keys} valor={keys.data?.filter((k) => k.activa && !k.revocado_at && !caducada(k)).length} />
      <Contador texto="Usuarios" ruta="/usuarios" consulta={usuarios} valor={usuarios.data?.length} />
      <Contador texto="Planes activos" ruta="/planes" consulta={planes} valor={planes.data?.filter((p) => p.activo).length} />
      <Contador texto="Pagos por confirmar" ruta="/pagos" consulta={pendientes} valor={pendientes.data?.length} />
      <Contador texto="Secuencias bloqueadas" ruta="/secuenciales?estado=bloqueado" consulta={secuenciales} valor={secuenciales.data?.filter((s) => s.bloqueado).length} />
    </ul>
  )
}

function Contador({ texto, ruta, consulta, valor }: { texto: string; ruta: string; consulta: Consulta; valor?: number }) {
  return (
    <li className="border-b border-linea">
      <Link to={ruta} className={cn('group block', consulta.error && valor == null ? 'pt-4' : 'py-4')}>
        <span className="flex h-9 items-center text-3xl font-bold tracking-tight group-hover:text-marca">
          {valor != null ? numero(valor) : consulta.error ? '—' : <Skeleton className="h-7 w-14" />}
        </span>
        <span className="text-tenue group-hover:text-marca">{texto}</span>
      </Link>
      {consulta.error && valor == null && <button type="button" onClick={() => void consulta.refetch()} className="mb-3 text-[14px] font-semibold text-mal underline">No cargó. Reintentar</button>}
    </li>
  )
}

/** Solo aparece cuando hay algo que hacer. Si una lista no llega, su contador ya lo dice. */
function Atencion() {
  const empresas = useEmpresas()
  const secuenciales = useSecuenciales()
  const nombres = useNombres()
  const sinCertificado = empresas.data?.filter((e) => e.estado === 'PENDIENTE_CERTIFICADO') ?? []
  const bloqueados = secuenciales.data?.filter((s) => s.bloqueado) ?? []
  const agotandose = secuenciales.data?.filter((s) => s.casi_agotado && !s.bloqueado) ?? []
  if (!sinCertificado.length && !bloqueados.length && !agotandose.length) return null
  return (
    <section className="mb-8 rounded-2xl bg-aviso-suave p-5">
      <h2 className="mb-2 flex items-center gap-2 text-lg font-bold text-aviso"><TriangleAlert className="size-5" aria-hidden />Necesita tu atención</h2>
      <ul className="space-y-1.5">
        {sinCertificado.length > 0 && (
          <Aviso ruta="/empresas?estado=PENDIENTE_CERTIFICADO" titulo={sinCertificado.length === 1 ? '1 empresa sin certificado digital' : `${sinCertificado.length} empresas sin certificado digital`} quienes={sinCertificado.map((e) => e.razon_social)} />
        )}
        {bloqueados.length > 0 && (
          <Aviso ruta="/secuenciales?estado=bloqueado" titulo={bloqueados.length === 1 ? '1 secuencia bloqueada' : `${bloqueados.length} secuencias bloqueadas`} quienes={bloqueados.map((s) => `${nombres.empresa(s.empresa)}, tipo ${s.tipo_ecf}`)} />
        )}
        {agotandose.length > 0 && (
          <Aviso ruta="/secuenciales?estado=agotandose" titulo={agotandose.length === 1 ? '1 secuencia casi agotada' : `${agotandose.length} secuencias casi agotadas`} quienes={agotandose.map((s) => `${nombres.empresa(s.empresa)}, tipo ${s.tipo_ecf}`)} />
        )}
      </ul>
    </section>
  )
}

function PorPlan() {
  const suscripciones = useSuscripciones()
  const planes = usePlanes()
  return (
    <Carga de={[suscripciones, planes]} esqueleto={<EsqueletoBarras />}>
      {() => {
        const nombre = new Map(planes.data!.map((p) => [p.id, p.nombre]))
        return <Barras datos={contar(suscripciones.data!.filter((s) => s.esta_activa), (s) => nombre.get(s.plan) ?? '—')} />
      }}
    </Carga>
  )
}

function PorEstado() {
  const empresas = useEmpresas()
  return <Carga de={empresas} esqueleto={<EsqueletoBarras />}>{() => <Barras datos={contar(empresas.data!, (e) => textoDe(ESTADOS_EMPRESA, e.estado))} />}</Carga>
}

function PorMetodo() {
  const pagos = usePagos('CONFIRMADO')
  return <Carga de={pagos} esqueleto={<EsqueletoBarras />}>{() => <Barras datos={contar(pagos.data!.filter((p) => p.metodo_pago), (p) => textoDe(METODOS_PAGO, p.metodo_pago))} />}</Carga>
}

function PorKey() {
  const keys = useApiKeys()
  return <Carga de={keys} esqueleto={<EsqueletoBarras />}>{() => <Barras datos={contar(keys.data!, (k) => (k.revocado_at ? 'Revocada' : !k.activa ? 'Inactiva' : caducada(k) ? 'Expirada' : 'Activa'))} />}</Carga>
}

const NADA = <p className="py-3 text-tenue">Todavía no hay nada.</p>

function UltimasEmpresas() {
  const empresas = useEmpresas()
  return (
    <Carga de={empresas} esqueleto={<EsqueletoLista filas={5} />}>
      {() => !empresas.data!.length ? NADA : (
        <ul>
          {[...empresas.data!].sort((a, b) => b.creado_at.localeCompare(a.creado_at)).slice(0, 5).map((e) => (
            <Linea key={e.id} ruta={`/empresas?ver=${e.id}`} titulo={e.razon_social} texto={fecha(e.creado_at)}><Estado de={ESTADOS_EMPRESA} valor={e.estado} /></Linea>
          ))}
        </ul>
      )}
    </Carga>
  )
}

function PagosRecientes() {
  const pagos = useTodosLosPagos()
  return (
    <Carga de={pagos} esqueleto={<EsqueletoLista filas={5} />}>
      {() => !pagos.data!.length ? NADA : (
        <ul>
          {pagos.data!.slice(0, 5).map((p) => (
            <Linea key={p.id} ruta={`/pagos?ver=${p.estado}`} titulo={p.empresa_nombre} texto={`${dinero(p.monto, p.moneda)}, ${fechaHora(p.creado_at)}`}><Estado de={ESTADOS_PAGO} valor={p.estado} /></Linea>
          ))}
        </ul>
      )}
    </Carga>
  )
}

function Medida({ titulo, valor, cargando, children }: { titulo: string; valor: string | null; cargando: boolean; children: ReactNode }) {
  return (
    <div className="bg-campo p-6">
      <h2 className="font-semibold">{titulo}</h2>
      <p className="my-1 flex h-10 items-center text-4xl font-bold tracking-tight">{cargando ? <Skeleton className="h-8 w-28 bg-white/20" /> : (valor ?? 'Sin datos')}</p>
      <div className="text-[14px] text-[#d5e2ff]">{cargando ? <Skeleton className="my-1 h-4 w-44 bg-white/15" /> : children}</div>
    </div>
  )
}

function Aviso({ ruta, titulo, quienes }: { ruta: string; titulo: string; quienes: string[] }) {
  return (
    <li>
      <Link to={ruta} className="font-semibold underline">{titulo}</Link>
      <span className="text-tenue">: {quienes.slice(0, 3).join('; ')}{quienes.length > 3 && ` y ${quienes.length - 3} más`}</span>
    </li>
  )
}

/** Barras de un solo color: comparan cantidades y cada una lleva su nombre y su cifra. */
function Barras({ datos }: { datos: Barra[] }) {
  const mayor = Math.max(1, ...datos.map((d) => d.valor))
  const total = datos.reduce((t, d) => t + d.valor, 0)
  if (!datos.length) return <p className="text-tenue">Todavía no hay datos.</p>
  return (
    <dl className="grid grid-cols-[minmax(0,auto)_1fr_auto] items-center gap-x-4 gap-y-2.5">
        {datos.map((d) => (
          <div key={d.texto} className="contents" title={`${d.texto}: ${numero(d.valor)} (${Math.round((d.valor / total) * 100)}%)`}>
            <dt className="max-w-44 truncate">{d.texto}</dt>
            <dd className="contents">
              <span aria-hidden className="block h-3.5 rounded-r bg-marca" style={{ width: `${(d.valor / mayor) * 100}%` }} />
              <span className="text-right">
                <strong>{numero(d.valor)}</strong>
                <span className="ml-2 inline-block w-9 text-[14px] text-tenue">{Math.round((d.valor / total) * 100)}%</span>
              </span>
            </dd>
          </div>
        ))}
    </dl>
  )
}

function Bloque({ titulo, ruta, children }: { titulo: string; ruta?: string; children: ReactNode }) {
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h2 className="text-lg font-bold">{titulo}</h2>
        {ruta && <Link to={ruta} className="font-semibold text-marca underline">Ver todo</Link>}
      </div>
      <Aislar que="este bloque">{children}</Aislar>
    </section>
  )
}

function Linea({ ruta, titulo, texto, children }: { ruta: string; titulo: string; texto: string; children: ReactNode }) {
  return (
    <li className="border-b border-linea last:border-0">
      <Link to={ruta} className="flex items-center justify-between gap-4 py-2.5 hover:text-marca">
        <span className="min-w-0">
          <span className="block truncate font-medium">{titulo}</span>
          <span className="block text-[14px] text-tenue">{texto}</span>
        </span>
        {children}
      </Link>
    </li>
  )
}
