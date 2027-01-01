import { useQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { Link } from 'react-router'
import { api } from '@/api/cliente'
import { CICLOS, ESTADOS_EMPRESA, ESTADOS_PAGO, ESTADOS_SUSCRIPCION, textoDe, type Opcion } from '@/api/constantes'
import { useApiKeys, useEmpresas, useLista, useNombres, usePaquetes, useSecuenciales, useSuscripciones, useUsuarios } from '@/api/consultas'
import type { Empresa, LogDgii, Pagina, Webhook, WebhookEntrega } from '@/api/tipos'
import { Aislar } from '@/components/Aislar'
import { Dato, Encabezado, Estado, Etiqueta, Nota, Seccion, Uso } from '@/components/basicos'
import { Carga, EsqueletoBarras, EsqueletoDatos } from '@/components/Cargas'
import { Elegir } from '@/components/Elegir'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Indicador } from '@/features/dashboard/piezas'
import { aceptacionPorDia, contar, latenciaPorDia, porEstadoDgii, resumenDgii, variacion } from '@/features/dashboard/resumen'
import { useTodosLosPagos } from '@/features/pagos/todos'
import { dinero, fecha, fechaHora, numero } from '@/lib/formato'
import { documento } from '@/lib/mascaras'
import { alertas, claves, cuota, diasDeCuota, entre, fallosDeConexion, motivosDeRechazo, suscripcionDe, usuariosDe } from './calculos'
import { useCertificados } from './consultas'

const Barras = lazy(() => import('@/features/dashboard/Barras').then((m) => ({ default: m.Barras })))
const EnviosPorDia = lazy(() => import('@/features/dashboard/EnviosPorDia').then((m) => ({ default: m.EnviosPorDia })))

const PERIODOS: Opcion[] = [
  { valor: '7', texto: 'Últimos 7 días' },
  { valor: '30', texto: 'Últimos 30 días' },
  { valor: '90', texto: 'Últimos 90 días' },
]
const DIA = 86_400_000

const volver = <Button asChild variant="outline"><Link to="/metricas"><ArrowLeft aria-hidden />Todas las empresas</Link></Button>

export default function DetalleEmpresa({ id }: { id: string }) {
  const empresas = useEmpresas()
  const empresa = empresas.data?.find((e) => e.id === id)
  if (empresa) return <Detalle empresa={empresa} />
  return (
    <>
      <Encabezado titulo="Métricas de la empresa" texto="">{volver}</Encabezado>
      <Carga de={empresas} esqueleto={<EsqueletoDatos filas={5} />}>{() => <Nota tono="aviso">Esta empresa no está en la lista.</Nota>}</Carga>
    </>
  )
}

function Detalle({ empresa }: { empresa: Empresa }) {
  const [dias, setDias] = useState('30')
  return (
    <>
      <Encabezado titulo={empresa.razon_social} texto={`RNC ${documento(empresa.rnc)} · ${textoDe(ESTADOS_EMPRESA, empresa.estado)}`}>
        <Elegir aria-label="Periodo" valor={dias} alCambiar={setDias} opciones={PERIODOS} className="w-48" />
        {volver}
      </Encabezado>
      <div className="flex flex-col gap-4 md:gap-6">
        <Aislar que="las alertas"><Alertas empresa={empresa} /></Aislar>
        <Aislar que="la actividad"><Actividad empresa={empresa.id} dias={Number(dias)} /></Aislar>
        <div className="grid gap-4 md:gap-6 lg:grid-cols-2">
          <Bloque titulo="Plan y cuota"><Plan empresa={empresa.id} /></Bloque>
          <Bloque titulo="Pagos" ruta="/pagos?ver=TODOS"><Pagos empresa={empresa.id} /></Bloque>
          <Bloque titulo="Certificado y secuencias" ruta="/secuenciales"><Riesgos empresa={empresa} /></Bloque>
          <Bloque titulo="API Keys y usuarios" ruta="/api-keys"><Integracion empresa={empresa.id} /></Bloque>
          <Bloque titulo="Webhooks"><Webhooks empresa={empresa.id} /></Bloque>
        </div>
      </div>
    </>
  )
}

function Bloque({ titulo, ruta, children }: { titulo: string; ruta?: string; children: React.ReactNode }) {
  return (
    <Seccion titulo={titulo} accion={ruta && <Button asChild variant="link" className="h-auto p-0"><Link to={ruta}>Ver todo</Link></Button>}>
      <Aislar que="este bloque">{children}</Aislar>
    </Seccion>
  )
}

function Alertas({ empresa }: { empresa: Empresa }) {
  const suscripciones = useSuscripciones()
  const paquetes = usePaquetes()
  const secuenciales = useSecuenciales()
  const certificado = useCertificados([empresa]).get(empresa.id)?.fecha
  const [ahora] = useState(() => Date.now())
  if (!suscripciones.data || !paquetes.data || !secuenciales.data) return null
  const lista = alertas(empresa, { suscripciones: suscripciones.data, paquetes: paquetes.data, secuenciales: secuenciales.data }, certificado, ahora)
  if (!lista.length) return null
  return (
    <div className="flex flex-wrap gap-2" aria-label="Alertas">
      {lista.map((a) => <Etiqueta key={a.texto} tono={a.tono}>{a.texto}</Etiqueta>)}
    </div>
  )
}

/** Los registros de la empresa desde `desde`, del más nuevo al más antiguo. */
const useActividad = (empresa: string, desde: string) =>
  useQuery({
    queryKey: ['/dgii/logs/', 'empresa', empresa, desde],
    queryFn: () => api.todos<LogDgii>('/dgii/logs/', { empresa_id: empresa, fecha_desde: desde, page_size: 200 }),
  })

function Actividad({ empresa, dias }: { empresa: string; dias: number }) {
  const [ahora] = useState(() => Date.now())
  // Se pide también el periodo anterior, para comparar, y 30 días como mínimo para estimar la cuota.
  const logs = useActividad(empresa, new Date(ahora - Math.max(dias * 2, 30) * DIA).toISOString())
  // El último envío puede ser anterior al periodo.
  const recientes = useQuery({ queryKey: ['/dgii/logs/', 'ultimo', empresa], queryFn: () => api.get<Pagina<LogDgii>>('/dgii/logs/', { empresa_id: empresa }) })
  const suscripciones = useSuscripciones()
  const paquetes = usePaquetes()
  const [elegido, setElegido] = useState('')

  // Pruebas y producción no se mezclan: por defecto, el ambiente de la actividad más reciente.
  const ambientes = [...new Set((logs.data ?? []).map((l) => l.ambiente))]
  const ambiente = ambientes.includes(elegido) ? elegido : (ambientes[0] ?? '')
  const propios = logs.data?.filter((l) => l.ambiente === ambiente)
  const corte = ahora - dias * DIA
  const actual = propios && entre(propios, corte)
  const antes = propios && entre(propios, corte - dias * DIA, corte)

  const conteo = actual && porEstadoDgii(actual)
  const resumen = actual && resumenDgii(actual)
  const previo = antes && resumenDgii(antes)
  const enviadosAntes = antes && porEstadoDgii(antes).total
  const rechazados = (l: LogDgii[]) => porEstadoDgii(l).grupos.find((g) => g.texto === 'Rechazados')!.valor
  const ultimo = recientes.data?.results.find((l) => l.comprobante)
  const sinEnviar = ultimo && Math.floor((ahora - Date.parse(ultimo.creado_at)) / DIA)

  const s = suscripciones.data && suscripcionDe(empresa, suscripciones.data)
  const restantes = paquetes.data && suscripciones.data ? cuota(empresa, paquetes.data, s?.dias_gracia).restantes : undefined
  const enviados30 = logs.data && porEstadoDgii(entre(logs.data, ahora - 30 * DIA)).total
  const duracion = restantes === undefined || enviados30 === undefined ? undefined : diasDeCuota(restantes, enviados30)

  const informe = `/logs-dgii?empresa=${empresa}`
  const tiempos = actual ? latenciaPorDia(actual) : []
  return (
    <section aria-label="Actividad ante la DGII" className="flex flex-col gap-4 md:gap-6">
      {ambientes.length > 1 && (
        <Elegir aria-label="Ambiente" valor={ambiente} alCambiar={setElegido} opciones={ambientes.map((a) => ({ valor: a, texto: `Ambiente ${a}` }))} className="w-56" />
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Indicador titulo="Comprobantes enviados" ruta={informe} consulta={logs} valor={conteo && numero(conteo.total)} cambio={conteo && variacion(conteo.total, enviadosAntes!)} contra="vs. el periodo anterior" />
        <Indicador
          titulo="Aceptación de la DGII"
          ruta={informe}
          consulta={logs}
          valor={resumen && (resumen.aceptacion === null ? 'Sin datos' : `${resumen.aceptacion.toLocaleString('es-DO')}%`)}
          serie={actual && aceptacionPorDia(actual)}
          cambio={resumen && (resumen.aceptacion === null || previo!.aceptacion === null ? null : Math.round(resumen.aceptacion - previo!.aceptacion))}
          unidad=" pts"
          contra="vs. el periodo anterior"
        />
        <Indicador titulo="Rechazados" ruta={`${informe}&estado=RECHAZADO`} consulta={logs} valor={actual && numero(rechazados(actual))} cambio={actual && variacion(rechazados(actual), rechazados(antes!))} contra="vs. el periodo anterior" menosEsMejor />
        <Indicador titulo="Último envío" ruta={informe} consulta={recientes} valor={recientes.data && (ultimo ? (sinEnviar ? `Hace ${numero(sinEnviar)} d` : 'Hoy') : 'Nunca')} nota={recientes.data && (ultimo ? fechaHora(ultimo.creado_at) : 'Sin comprobantes enviados')} />
        <Indicador titulo="Comprobantes disponibles" ruta="/paquetes" consulta={paquetes} valor={restantes === undefined ? undefined : numero(restantes)} nota={duracion === undefined ? 'Calculando…' : duracion === null ? 'Sin envíos en 30 días para estimar' : `Alcanzan para unos ${numero(duracion)} días`} />
        <Indicador titulo="Respuesta de la DGII" ruta={informe} consulta={logs} valor={resumen && (resumen.latencia === null ? 'Sin datos' : `${numero(resumen.latencia)} ms`)} serie={actual && tiempos} nota={actual && 'Tiempo habitual en el periodo'} />
        <Indicador titulo="Fallos de conexión" ruta={informe} consulta={logs} valor={actual && numero(fallosDeConexion(actual))} cambio={actual && variacion(fallosDeConexion(actual), fallosDeConexion(antes!))} contra="vs. el periodo anterior" menosEsMejor />
      </div>

      <div className="grid gap-4 md:gap-6 xl:grid-cols-2">
        <Seccion titulo="Estado de los comprobantes">
          <Carga de={logs} esqueleto={<EsqueletoBarras />}>
            {() => !conteo!.total ? <p className="text-tenue">No hay envíos en este periodo.</p> : (
              <dl>{conteo!.grupos.map((g) => <Dato key={g.texto} nombre={g.texto}>{numero(g.valor)}</Dato>)}</dl>
            )}
          </Carga>
        </Seccion>
        <Seccion titulo="Motivos de rechazo">
          <Carga de={logs} esqueleto={<EsqueletoBarras />}>
            {() => {
              const motivos = contar(motivosDeRechazo(actual!), (m) => m)
              return motivos.length ? <Suspense fallback={<EsqueletoBarras />}><Barras datos={motivos} /></Suspense> : <p className="text-tenue">No hay rechazos en este periodo.</p>
            }}
          </Carga>
        </Seccion>
      </div>
      {actual && <Suspense fallback={<Skeleton className="h-76 rounded-xl" />}><EnviosPorDia logs={actual} /></Suspense>}
    </section>
  )
}

function Plan({ empresa }: { empresa: string }) {
  const suscripciones = useSuscripciones()
  const paquetes = usePaquetes()
  const nombres = useNombres()
  return (
    <Carga de={[suscripciones, paquetes]} esqueleto={<EsqueletoDatos filas={4} />}>
      {() => {
        const s = suscripcionDe(empresa, suscripciones.data!)
        if (!s) return <p className="text-tenue">No tiene suscripción.</p>
        const c = cuota(empresa, paquetes.data!, s.dias_gracia)
        return (
          <dl>
            <Dato nombre="Plan">{nombres.plan(s.plan)}</Dato>
            <Dato nombre="Suscripción"><Estado de={ESTADOS_SUSCRIPCION} valor={s.estado} /></Dato>
            <Dato nombre="Ciclo">{textoDe(CICLOS, s.ciclo)}</Dato>
            <Dato nombre="Renueva">{fecha(s.fecha_renovacion)}</Dato>
            <Dato nombre="Cuota usada">{c.total ? <Uso usado={c.usados} total={c.total} /> : 'Sin paquete vigente'}</Dato>
          </dl>
        )
      }}
    </Carga>
  )
}

function Pagos({ empresa }: { empresa: string }) {
  const pagos = useTodosLosPagos()
  return (
    <Carga de={pagos} esqueleto={<EsqueletoDatos filas={4} />}>
      {() => {
        const propios = pagos.data!.filter((p) => p.empresa === empresa)
        return !propios.length ? <p className="text-tenue">No hay pagos registrados.</p> : (
          <dl>
            {propios.slice(0, 6).map((p) => (
              <Dato key={p.id} nombre={`${fecha(p.fecha_pago)} · ${p.plan_nombre}`}>
                <span className="mr-2">{dinero(p.monto, p.moneda)}</span><Estado de={ESTADOS_PAGO} valor={p.estado} />
              </Dato>
            ))}
          </dl>
        )
      }}
    </Carga>
  )
}

function Riesgos({ empresa }: { empresa: Empresa }) {
  const certificado = useCertificados([empresa]).get(empresa.id)
  const secuenciales = useSecuenciales()
  return (
    <Carga de={secuenciales} esqueleto={<EsqueletoDatos filas={3} />}>
      {() => {
        const propias = secuenciales.data!.filter((s) => s.empresa === empresa.id)
        return (
          <dl>
            <Dato nombre="Certificado vence">{certificado?.fecha ? fecha(certificado.fecha) : certificado?.fecha === null ? 'Sin cargar' : certificado?.error ? 'No se pudo consultar' : 'Consultando…'}</Dato>
            {!propias.length && <Dato nombre="Secuencias">Sin registrar</Dato>}
            {propias.map((s) => (
              <Dato key={s.id} nombre={`Tipo ${s.tipo_ecf}${s.fecha_vencimiento_secuencia ? ` · vence ${fecha(s.fecha_vencimiento_secuencia)}` : ''}`}>
                {s.bloqueado ? <Etiqueta tono="mal">Bloqueada</Etiqueta> : <span className={s.casi_agotado ? 'text-mal' : undefined}>{Math.round(s.porcentaje_uso)}% usada</span>}
              </Dato>
            ))}
          </dl>
        )
      }}
    </Carga>
  )
}

function Integracion({ empresa }: { empresa: string }) {
  const keys = useApiKeys()
  const usuarios = useUsuarios()
  const [ahora] = useState(() => Date.now())
  return (
    <Carga de={[keys, usuarios]} esqueleto={<EsqueletoDatos filas={3} />}>
      {() => {
        const c = claves(empresa, keys.data!, ahora)
        const personas = usuariosDe(empresa, usuarios.data!)
        return (
          <dl>
            <Dato nombre="API Keys activas">{numero(c.activas)}</Dato>
            <Dato nombre="Último uso de una clave">{c.ultimoUso ? fechaHora(c.ultimoUso) : 'Sin uso'}</Dato>
            <Dato nombre="Usuarios">{numero(personas.length)}</Dato>
            <Dato nombre="Usuarios activos">{numero(personas.filter((u) => u.is_active).length)}</Dato>
          </dl>
        )
      }}
    </Carga>
  )
}

function Webhooks({ empresa }: { empresa: string }) {
  const webhooks = useLista<Webhook>('/webhooks/', { empresa })
  return (
    <Carga de={webhooks} esqueleto={<EsqueletoDatos filas={2} />}>
      {() => !webhooks.data!.length ? <p className="text-tenue">No tiene webhooks.</p> : <dl>{webhooks.data!.map((w) => <UnWebhook key={w.id} webhook={w} />)}</dl>}
    </Carga>
  )
}

const ESTADOS_WEBHOOK: Opcion[] = [
  { valor: 'ACTIVO', texto: 'Activo', tono: 'ok' },
  { valor: 'FALLANDO', texto: 'Fallando', tono: 'aviso' },
  { valor: 'ABANDONADO', texto: 'Abandonado', tono: 'mal' },
  { valor: 'INACTIVO', texto: 'Inactivo', tono: 'neutro' },
]

function UnWebhook({ webhook: w }: { webhook: Webhook }) {
  // Solo la primera página: las 50 entregas más recientes.
  const entregas = useQuery({ queryKey: ['/webhooks/', w.id, 'entregas'], queryFn: () => api.get<Pagina<WebhookEntrega>>(`/webhooks/${w.id}/entregas/`) })
  const fallidas = entregas.data?.results.filter((e) => e.estado === 'FALLIDO').length
  return (
    <Dato nombre={w.nombre}>
      <Estado de={ESTADOS_WEBHOOK} valor={w.estado} />
      <span className="mt-1 block text-xs font-normal text-tenue">
        {entregas.error ? 'No se pudieron consultar las entregas' : fallidas === undefined ? 'Consultando…' : `${numero(fallidas)} fallidas de las últimas ${numero(entregas.data!.results.length)}`}
      </span>
    </Dato>
  )
}
