import { CircleCheck, CircleX, FileDown, Plus, Receipt } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useSesion } from '@/app/sesion'
import { api } from '@/api/cliente'
import { ESTADOS_PAGO, METODOS_PAGO, textoDe } from '@/api/constantes'
import { useCambio, useHistorial } from '@/api/consultas'
import type { HistorialPago, Pago } from '@/api/tipos'
import { Boton, BotonIcono, Encabezado, Estado } from '@/components/basicos'
import { Confirmar } from '@/components/Dialogo'
import { Filtro, Pestanas, Tabla, type Columna } from '@/components/Tabla'
import { dinero, fecha, numero, periodo } from '@/lib/formato'
import { ConfirmarPago, NuevoPago } from './FormPago'
import { RUTAS_PAGO } from './rutas'
import { useTodosLosPagos } from './todos'

type TipoPdf = 'a4' | '80mm'

const COLUMNAS: Columna<Pago>[] = [
  { titulo: 'Empresa', celda: (p) => p.empresa_nombre, orden: (p) => p.empresa_nombre },
  { titulo: 'Plan', celda: (p) => p.plan_nombre, orden: (p) => p.plan_nombre },
  { titulo: 'Método', celda: (p) => textoDe(METODOS_PAGO, p.metodo_pago), orden: (p) => p.metodo_pago ?? '' },
  { titulo: 'Referencia', celda: (p) => p.referencia || '—' },
  { titulo: 'Fecha', celda: (p) => fecha(p.fecha_pago || p.creado_at), orden: (p) => p.creado_at },
  { titulo: 'Importe', celda: (p) => <strong>{dinero(p.monto, p.moneda)}</strong>, orden: (p) => Number(p.monto), derecha: true },
  { titulo: 'Estado', celda: (p) => <Estado de={ESTADOS_PAGO} valor={p.estado} />, orden: (p) => p.estado },
]

export default function Pagos() {
  /** La empresa solo consulta: registrar, confirmar y rechazar es del superadministrador. */
  const superadmin = useSesion().usuario?.rol === 'SUPERADMIN'
  const [q, setQ] = useSearchParams()
  const pestana = q.get('ver') ?? 'PENDIENTE'
  const [empresa, setEmpresa] = useState('')
  const [nuevo, setNuevo] = useState(false)
  const [confirmar, setConfirmar] = useState<Pago | null>(null)
  const [rechazar, setRechazar] = useState<Pago | null>(null)
  const pagos = useTodosLosPagos()
  const historial = useHistorial()

  const rechazando = useCambio(() => api.post(`/pagos/${rechazar!.id}/rechazar/`), { rutas: RUTAS_PAGO, exito: 'Pago rechazado', alTerminar: () => setRechazar(null) })
  const pdf = useCambio(({ id, tipo }: { id: string; tipo: TipoPdf }) => api.descargar(`/pagos/${id}/pdf/${tipo}/`, `recibo-${id.slice(-8)}-${tipo}.pdf`), { rutas: [], exito: 'Recibo descargado. Búscalo en tus descargas.' })
  const botonesPdf = (id: string, de: string) => (
    <>
      <BotonIcono etiqueta={`Recibo A4 de ${de}`} icono={FileDown} onClick={() => pdf.mutate({ id, tipo: 'a4' })} />
      <BotonIcono etiqueta={`Recibo de 80 mm de ${de}`} icono={Receipt} onClick={() => pdf.mutate({ id, tipo: '80mm' })} />
    </>
  )

  const empresas = useMemo(
    () => [...new Map(pagos.data?.map((p) => [p.empresa, p.empresa_nombre]))].map(([valor, texto]) => ({ valor, texto })).sort((a, b) => a.texto.localeCompare(b.texto, 'es')),
    [pagos.data],
  )
  const columnasHistorial = useMemo<Columna<HistorialPago>[]>(() => {
    const pago = new Map(pagos.data?.map((p) => [p.id, p]))
    return [
      { titulo: 'Empresa', celda: (h) => h.empresa_nombre, orden: (h) => h.empresa_nombre },
      { titulo: 'Periodo', celda: (h) => periodo(h.periodo_mes, h.periodo_ano), orden: (h) => h.periodo_ano * 100 + h.periodo_mes },
      { titulo: 'Plan', celda: (h) => h.plan_nombre, orden: (h) => h.plan_nombre },
      { titulo: 'Comprobantes', celda: (h) => numero(h.comprobantes_asignados), orden: (h) => h.comprobantes_asignados, derecha: true },
      { titulo: 'Importe', celda: (h) => <strong>{dinero(h.monto_pagado, pago.get(h.pago)?.moneda)}</strong>, orden: (h) => Number(h.monto_pagado), derecha: true },
      { titulo: 'Confirmado', celda: (h) => fecha(h.creado_at), orden: (h) => h.creado_at },
    ]
  }, [pagos.data])
  const lista = pagos.porEstado[pestana] ?? pagos
  const pendientes = pagos.porEstado.PENDIENTE?.data?.length
  const filtro = superadmin && <Filtro etiqueta="Empresa" valor={empresa} alCambiar={setEmpresa} opciones={empresas} todos="Todas las empresas" />
  const sinEmpresa = <T,>(columnas: Columna<T>[]) => (superadmin ? columnas : columnas.filter((c) => c.titulo !== 'Empresa'))

  return (
    <>
      <Encabezado titulo={superadmin ? 'Pagos' : 'Pagos y recibos'} texto={superadmin ? 'Al confirmar un pago, la empresa recibe otro paquete de su plan y se renueva.' : 'Tus pagos y sus recibos. El recibo se puede descargar cuando el pago está confirmado.'}>
        {superadmin && <Boton icono={Plus} onClick={() => setNuevo(true)}>Registrar pago</Boton>}
      </Encabezado>
      <Pestanas
        valor={pestana}
        alCambiar={(v) => setQ({ ver: v }, { replace: true })}
        opciones={[
          { valor: 'PENDIENTE', texto: pendientes ? `Por confirmar (${pendientes})` : 'Por confirmar' },
          { valor: 'CONFIRMADO', texto: 'Confirmados' },
          { valor: 'RECHAZADO', texto: 'Rechazados' },
          { valor: 'TODOS', texto: 'Todos' },
          { valor: 'HISTORIAL', texto: 'Historial por periodo' },
        ]}
      >
      {pestana === 'HISTORIAL' ? (
        <Tabla
          key="historial"
          consulta={{ ...historial, data: historial.data?.filter((h) => !empresa || h.empresa === empresa) }}
          columnas={sinEmpresa(columnasHistorial)}
          clave={(h) => h.id}
          buscar={(h) => `${h.empresa_nombre} ${h.empresa_rnc} ${h.plan_nombre} ${periodo(h.periodo_mes, h.periodo_ano)}`}
          pista="Buscar por empresa, RNC, plan o mes"
          filtros={filtro}
          vacio="Aquí aparecerá cada pago confirmado."
          acciones={(h) => botonesPdf(h.pago, h.empresa_nombre)}
        />
      ) : (
        <Tabla
          key={pestana}
          consulta={{ isPending: lista.isPending, error: lista.error, refetch: lista.refetch, data: lista.data?.filter((p) => !empresa || p.empresa === empresa) } as never}
          columnas={sinEmpresa(COLUMNAS)}
          clave={(p) => p.id}
          buscar={(p) => `${p.empresa_nombre} ${p.plan_nombre} ${p.referencia ?? ''} ${p.monto}`}
          pista="Buscar por empresa, plan o referencia"
          filtros={filtro}
          vacio={pestana === 'PENDIENTE' ? 'No hay pagos por confirmar.' : 'No hay pagos con este filtro.'}
          acciones={(p) => (
            <>
              {superadmin && p.estado === 'PENDIENTE' && (
                <>
                  <Boton variante="suave" icono={CircleCheck} aria-label={`Confirmar el pago de ${p.empresa_nombre}`} className="px-2" onClick={() => setConfirmar(p)}>Confirmar</Boton>
                  <BotonIcono etiqueta={`Rechazar el pago de ${p.empresa_nombre}`} icono={CircleX} peligro onClick={() => setRechazar(p)} />
                </>
              )}
              {/* A la empresa la API solo le da el recibo de lo confirmado. */}
              {(superadmin || p.estado === 'CONFIRMADO') && botonesPdf(p.id, p.empresa_nombre)}
            </>
          )}
        />
      )}
      </Pestanas>
      {nuevo && <NuevoPago alCerrar={() => setNuevo(false)} />}
      {confirmar && <ConfirmarPago pago={confirmar} alCerrar={() => setConfirmar(null)} />}
      {rechazar && (
        <Confirmar
          titulo="Rechazar pago"
          texto={`${rechazar.empresa_nombre}, ${dinero(rechazar.monto, rechazar.moneda)}. No recibirá comprobantes por este pago.`}
          boton="Rechazar pago"
          peligro
          cargando={rechazando.isPending}
          alConfirmar={() => rechazando.mutate(undefined)}
          alCerrar={() => setRechazar(null)}
        />
      )}
    </>
  )
}
