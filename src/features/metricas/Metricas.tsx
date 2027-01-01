import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { ESTADOS_EMPRESA } from '@/api/constantes'
import { useApiKeys, useEmpresas, useNombres, usePaquetes, useSecuenciales, useSuscripciones, useUsuarios } from '@/api/consultas'
import type { Empresa } from '@/api/tipos'
import { Encabezado, Estado, Etiqueta, Nota, Uso } from '@/components/basicos'
import { Filtro, Tabla, type Columna } from '@/components/Tabla'
import { useTodosLosPagos } from '@/features/pagos/todos'
import { dinero, fecha, numero } from '@/lib/formato'
import { documento } from '@/lib/mascaras'
import { alertas, claves, cobros, cuota, suscripcionDe, usuariosDe } from './calculos'
import { useCertificados } from './consultas'
import DetalleEmpresa from './DetalleEmpresa'

const CON_ALERTAS = [{ valor: 'si', texto: 'Con alertas' }, { valor: 'graves', texto: 'Con alertas graves' }]

export default function Metricas() {
  const [q] = useSearchParams()
  const ver = q.get('ver')
  return ver ? <DetalleEmpresa key={ver} id={ver} /> : <Comparacion />
}

function Comparacion() {
  const [, setQ] = useSearchParams()
  const empresas = useEmpresas()
  const suscripciones = useSuscripciones()
  const paquetes = usePaquetes()
  const secuenciales = useSecuenciales()
  const keys = useApiKeys()
  const usuarios = useUsuarios()
  const pagos = useTodosLosPagos()
  const certificados = useCertificados(empresas.data ?? [])
  const nombres = useNombres()
  const [filtro, setFiltro] = useState('')
  const [ahora] = useState(() => Date.now())

  // La tabla espera a todo: una cifra a medias se leería como un cero.
  const listas = [empresas, suscripciones, paquetes, secuenciales, keys, usuarios, pagos]
  const error = listas.find((c) => c.error)?.error ?? null
  const listo = listas.every((c) => c.data) && !nombres.cargando
  const filas = useMemo(() => {
    if (!listo) return undefined
    const datos = { suscripciones: suscripciones.data!, paquetes: paquetes.data!, secuenciales: secuenciales.data! }
    return empresas.data!.map((e) => {
      const s = suscripcionDe(e.id, datos.suscripciones)
      const certificado = certificados.get(e.id)
      return {
        ...e,
        suscripcion: s,
        cuota: cuota(e.id, datos.paquetes, s?.dias_gracia),
        cobros: cobros(e.id, pagos.data!),
        claves: claves(e.id, keys.data!, ahora),
        usuarios: usuariosDe(e.id, usuarios.data!).length,
        certificado,
        alertas: alertas(e, datos, certificado?.fecha, ahora),
      }
    })
  }, [listo, empresas.data, suscripciones.data, paquetes.data, secuenciales.data, keys.data, usuarios.data, pagos.data, certificados, ahora])

  type Fila = NonNullable<typeof filas>[number]
  const columnas = useMemo<Columna<Fila>[]>(() => {
    const graves = (f: Fila) => f.alertas.filter((a) => a.tono === 'mal').length
    return [
      {
        titulo: 'Empresa',
        celda: (f) => (
          <span className="flex flex-col items-start gap-1 max-md:items-end">
            {f.razon_social}
            <span className="text-xs whitespace-nowrap text-tenue">{documento(f.rnc)}</span>
            {f.estado !== 'ACTIVA' && <Estado de={ESTADOS_EMPRESA} valor={f.estado} />}
          </span>
        ),
        orden: (f) => f.razon_social,
      },
      {
        titulo: 'Alertas',
        celda: (f) => f.alertas.length ? <span className="flex flex-wrap gap-1 max-md:justify-end">{f.alertas.map((a) => <Etiqueta key={a.texto} tono={a.tono}>{a.texto}</Etiqueta>)}</span> : <Etiqueta tono="ok">Al día</Etiqueta>,
        orden: (f) => graves(f) * 100 + f.alertas.length,
      },
      {
        titulo: 'Plan',
        celda: (f) => f.suscripcion ? <>{nombres.plan(f.suscripcion.plan)}<span className="block text-xs text-tenue">Renueva {fecha(f.suscripcion.fecha_renovacion)}</span></> : 'Sin plan',
        orden: (f) => f.suscripcion?.fecha_renovacion ?? '',
      },
      { titulo: 'Cuota usada', celda: (f) => (f.cuota.total ? <Uso usado={f.cuota.usados} total={f.cuota.total} /> : '—'), orden: (f) => (f.cuota.total ? f.cuota.usados / f.cuota.total : -1) },
      {
        titulo: 'Pagos',
        celda: (f) => <>{f.cobros.pagado.length ? f.cobros.pagado.map(([m, v]) => dinero(v, m)).join(' + ') : '—'}{f.cobros.pendientes > 0 && <span className="block text-xs text-tenue">{f.cobros.pendientes} por confirmar</span>}</>,
        orden: (f) => f.cobros.pagado.reduce((t, [, v]) => t + v, 0),
        derecha: true,
      },
      {
        titulo: 'Certificado',
        celda: (f) => f.certificado?.fecha ? fecha(f.certificado.fecha) : f.certificado?.fecha === null ? 'Sin cargar' : f.certificado?.error ? <span className="text-mal">No cargó</span> : 'Consultando…',
        orden: (f) => f.certificado?.fecha ?? '',
      },
      {
        titulo: 'Integración',
        celda: (f) => (
          <span className="whitespace-nowrap">
            {f.claves.activas === 1 ? '1 clave' : `${numero(f.claves.activas)} claves`}, {f.usuarios === 1 ? '1 usuario' : `${numero(f.usuarios)} usuarios`}
            <span className="block text-xs text-tenue">{f.claves.ultimoUso ? `Usada el ${fecha(f.claves.ultimoUso)}` : 'Sin uso'}</span>
          </span>
        ),
        orden: (f) => f.claves.ultimoUso ?? '',
      },
    ]
  }, [nombres])

  const visibles = filas?.filter((f) => (filtro === 'si' ? f.alertas.length : filtro === 'graves' ? f.alertas.some((a) => a.tono === 'mal') : true))
  const conAlertas = filas?.filter((f) => f.alertas.length).length

  return (
    <>
      <Encabezado titulo="Métricas por empresa" texto="Cómo va cada empresa: plan, cuota, pagos y lo que necesita atención. Pulsa un nombre para ver su actividad." />
      {!!conAlertas && (
        <div className="mb-4"><Nota tono="aviso">{conAlertas === 1 ? '1 empresa tiene alertas.' : `${numero(conAlertas)} empresas tienen alertas.`} Ordena por «Alertas» para ver primero las más graves.</Nota></div>
      )}
      <Tabla
        consulta={{ data: visibles, isPending: !listo && !error, error, refetch: (() => Promise.all(listas.map((c) => c.refetch()))) as never }}
        columnas={columnas}
        clave={(f: Empresa) => f.id}
        buscar={(f) => `${f.razon_social} ${f.nombre_comercial} ${f.rnc}`}
        pista="Buscar por nombre o RNC"
        filtros={<Filtro etiqueta="Alertas" valor={filtro} alCambiar={setFiltro} opciones={CON_ALERTAS} todos="Todas las empresas" />}
        alAbrir={(f) => setQ({ ver: f.id })}
        vacio="No hay empresas con este filtro."
      />
    </>
  )
}
