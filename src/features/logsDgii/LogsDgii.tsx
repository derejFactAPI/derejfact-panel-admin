import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ChevronDown, Eye, RotateCcw, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { api } from '@/api/cliente'
import { ESTADOS_LOG, FILTRO_RESULTADO_LOG, OPERACIONES_DGII, resultadoLog, textoDe } from '@/api/constantes'
import { useCambio, useEmpresas, useNombres } from '@/api/consultas'
import type { LogDgii, Pagina } from '@/api/tipos'
import { useSesion } from '@/app/sesion'
import { Boton, BotonIcono, Dato, Encabezado, Estado, Nota, SiNo } from '@/components/basicos'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Confirmar, Dialogo } from '@/components/Dialogo'
import { Periodo } from '@/components/Fechas'
import { Filtro, Paginas, Tabla, type Columna } from '@/components/Tabla'
import { bordeDelDia, fechaHora, numero } from '@/lib/formato'
import { documento } from '@/lib/mascaras'

const POR_PAGINA = 50
const FILTROS = ['empresa', 'estado', 'operacion', 'desde', 'hasta', 'comprobante'] as const

const motivo = (l: LogDgii) => l.mensaje_dgii || l.mensaje
const Resultado = ({ log }: { log: LogDgii }) => {
  const resultado = resultadoLog(log)
  return resultado ? <Estado de={ESTADOS_LOG} valor={resultado} /> : <SiNo valor={log.exitoso} si="Correcto" no="Falló" />
}

/** Cada comunicación con la DGII. Es el único sitio donde la API muestra el motivo de un rechazo. */
export default function LogsDgii() {
  const usuario = useSesion().usuario
  const superadmin = usuario?.rol === 'SUPERADMIN'
  const empresas = useEmpresas(superadmin)
  const nombres = useNombres()
  const [q, setQ] = useSearchParams()
  const [ver, setVer] = useState<LogDgii | null>(null)
  const f = Object.fromEntries(FILTROS.map((k) => [k, q.get(k) ?? ''])) as Record<(typeof FILTROS)[number], string>
  const pagina = Math.max(0, Number(q.get('pagina') ?? 1) - 1 || 0)
  const cambiar = (valores: Record<string, string>) =>
    setQ((antes) => {
      const n = new URLSearchParams(antes)
      n.delete('pagina')
      for (const [campo, valor] of Object.entries(valores)) {
        if (valor) n.set(campo, valor)
        else n.delete(campo)
      }
      return n
    }, { replace: true })
  const filtrar = (campo: string, valor: string) => cambiar({ [campo]: valor })

  const filtros = { empresa_id: f.empresa, estado: f.estado, tipo_operacion: f.operacion, comprobante_id: f.comprobante, fecha_desde: bordeDelDia(f.desde), fecha_hasta: bordeDelDia(f.hasta, true), page: pagina + 1 }
  const consulta = useQuery({
    queryKey: ['/dgii/logs/', filtros],
    queryFn: () => api.get<Pagina<LogDgii>>('/dgii/logs/', filtros),
    placeholderData: keepPreviousData,
  })
  const paginas = Math.ceil((consulta.data?.count ?? 0) / POR_PAGINA)
  const columnas = useMemo<Columna<LogDgii>[]>(
    () => [
      { titulo: 'Fecha', celda: (l) => fechaHora(l.creado_at) },
      { titulo: 'Empresa', celda: (l) => nombres.empresa(l.empresa) },
      { titulo: 'e-NCF', celda: (l) => l.comprobante_encf || '—' },
      { titulo: 'Operación', celda: (l) => textoDe(OPERACIONES_DGII, l.tipo_operacion) },
      { titulo: 'Resultado', celda: (l) => <Resultado log={l} /> },
      { titulo: 'Motivo', celda: (l) => <span className="line-clamp-2 max-w-80">{motivo(l) || '—'}</span> },
    ],
    [nombres],
  )
  const hayFiltros = FILTROS.some((k) => f[k])

  return (
    <>
      <Encabezado titulo="Logs DGII" texto="Lo que se envió a la DGII y lo que respondió. Aquí se ve por qué rechazó una factura." />
      {f.comprobante && (
        <div className="mb-4"><Nota>Solo se muestran las respuestas de un comprobante{consulta.data?.results[0]?.comprobante_encf && `: ${consulta.data.results[0].comprobante_encf}`}.</Nota></div>
      )}
      <Tabla
        consulta={{ ...consulta, isPending: consulta.isPending || nombres.cargando, data: consulta.data?.results } as never}
        columnas={superadmin ? columnas : columnas.filter((c) => c.titulo !== 'Empresa')}
        clave={(l) => l.id}
        filtros={
          <>
            {superadmin && <Filtro etiqueta="Empresa" valor={f.empresa} alCambiar={(v) => filtrar('empresa', v)} opciones={(empresas.data ?? []).map((e) => ({ valor: e.id, texto: `${e.razon_social} · ${documento(e.rnc)}` }))} todos="Todas las empresas" />}
            <Filtro etiqueta="Resultado" valor={f.estado} alCambiar={(v) => filtrar('estado', v)} opciones={FILTRO_RESULTADO_LOG} todos="Todos los resultados" />
            <Filtro etiqueta="Operación" valor={f.operacion} alCambiar={(v) => filtrar('operacion', v)} opciones={OPERACIONES_DGII} todos="Todas las operaciones" />
            <Periodo desde={f.desde} hasta={f.hasta} alCambiar={(desde, hasta) => cambiar({ desde, hasta })} />
            {hayFiltros && <Boton variante="suave" icono={X} onClick={() => setQ({}, { replace: true })}>Quitar filtros</Boton>}
          </>
        }
        vacio={hayFiltros ? 'No hay registros con estos filtros.' : 'Todavía no hay comunicación con la DGII.'}
        porPagina={POR_PAGINA}
        total={consulta.data?.count}
        alAbrir={setVer}
        acciones={(l) => <BotonIcono etiqueta={`Ver el registro del ${fechaHora(l.creado_at)}`} icono={Eye} onClick={() => setVer(l)} />}
      />
      {paginas > 1 && <div className="mt-3 flex justify-end text-tenue"><Paginas actual={pagina} total={paginas} ir={(p) => filtrar('pagina', p ? String(p + 1) : '')} /></div>}
      {ver && <Ficha log={ver} empresa={superadmin ? nombres.empresa(ver.empresa) : (usuario?.empresa_detalle?.razon_social ?? '')} alCerrar={() => setVer(null)} />}
    </>
  )
}

function Ficha({ log: l, empresa, alCerrar }: { log: LogDgii; empresa: string; alCerrar: () => void }) {
  // La DGII puede dar varios motivos: el primero también llega en `mensaje_dgii`.
  const mensajes = (l.respuesta_raw?.mensajes ?? []).filter((m) => m.valor)
  const superadmin = useSesion().usuario?.rol === 'SUPERADMIN'
  const [reponer, setReponer] = useState(false)
  const reponiendo = useCambio((motivo: string) => api.post('/paquetes/reponer/', { comprobante: l.comprobante, motivo }), {
    rutas: ['/paquetes/'],
    exito: 'Cuota repuesta',
    alTerminar: () => setReponer(false),
  })
  return (
    <Dialogo tipo="lateral" titulo={l.comprobante_encf || textoDe(OPERACIONES_DGII, l.tipo_operacion)} texto={empresa} alCerrar={alCerrar}>
      {(mensajes.length > 0 || motivo(l)) && (
        <div className="mb-5">
          <Nota tono={l.estado_respuesta === 'RECHAZADO' || (!l.exitoso && !resultadoLog(l)) ? 'mal' : 'marca'} titulo={l.estado_respuesta === 'RECHAZADO' ? 'Motivo del rechazo' : 'Mensaje'}>
            {mensajes.length ? (
              <ul className="space-y-1">{mensajes.map((m, i) => <li key={i}>{m.valor}{m.codigo && ` (código ${m.codigo})`}</li>)}</ul>
            ) : <p className="break-words">{motivo(l)}</p>}
          </Nota>
        </div>
      )}
      {superadmin && l.comprobante && l.estado_respuesta === 'RECHAZADO' && (
        <div className="mb-5"><Boton variante="borde" icono={RotateCcw} onClick={() => setReponer(true)}>Reponer cuota</Boton></div>
      )}
      {reponer && (
        <Confirmar
          titulo="Reponer cuota"
          texto={`La empresa recupera el comprobante que gastó ${l.comprobante_encf ?? 'este envío'}. Solo se puede una vez. Explica el motivo, con al menos 10 caracteres.`}
          motivo="Motivo"
          minimo={10}
          maximo={500}
          boton="Reponer"
          cargando={reponiendo.isPending}
          alConfirmar={(m) => reponiendo.mutate(m)}
          alCerrar={() => setReponer(false)}
        />
      )}
      <dl>
        <Dato nombre="Resultado"><Resultado log={l} /></Dato>
        <Dato nombre="Operación">{textoDe(OPERACIONES_DGII, l.tipo_operacion)}</Dato>
        <Dato nombre="Fecha">{fechaHora(l.creado_at)}</Dato>
        <Dato nombre="RNC de la empresa">{documento(l.empresa_rnc)}</Dato>
      </dl>
      <Collapsible className="mt-6">
        <CollapsibleTrigger asChild>
          <Button type="button" variant="outline" className="group">
            Datos técnicos<ChevronDown className="transition-transform group-data-[state=open]:rotate-180" aria-hidden />
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent>
        <dl className="mt-2">
          {/* En los envíos, la API guarda aquí el TrackId. */}
          <Dato nombre={l.tipo_operacion === 'ENVIO_ECF' ? 'Número de seguimiento (TrackId)' : 'Código de la DGII'}>{l.codigo_dgii || '—'}</Dato>
          {l.codigo_error && <Dato nombre="Código de error">{l.codigo_error}</Dato>}
          <Dato nombre="Ambiente">{l.ambiente}</Dato>
          <Dato nombre="Respuesta HTTP">{l.http_status ?? '—'}</Dato>
          <Dato nombre="Duración">{l.duracion_ms == null ? '—' : `${numero(l.duracion_ms)} ms`}</Dato>
          <Dato nombre="Dirección"><span className="break-all">{l.endpoint || '—'}</span></Dato>
        </dl>
        {l.respuesta_raw && <pre className="mt-2 overflow-x-auto rounded-lg bg-suave p-4 text-[13px]">{JSON.stringify(l.respuesta_raw, null, 2)}</pre>}
        </CollapsibleContent>
      </Collapsible>
    </Dialogo>
  )
}
