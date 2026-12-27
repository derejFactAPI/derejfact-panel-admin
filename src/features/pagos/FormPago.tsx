import { z } from 'zod'
import { api } from '@/api/cliente'
import { CICLOS, METODOS_PAGO, textoDe, TIPOS_PAGO } from '@/api/constantes'
import { useCambio, useEmpresas, useNombres, usePlanes, useSuscripciones } from '@/api/consultas'
import type { Pago } from '@/api/tipos'
import { Nota } from '@/components/basicos'
import { Dialogo } from '@/components/Dialogo'
import { Formulario, Lista, Texto, useFormulario } from '@/components/Formulario'
import { dinero, fecha, numero } from '@/lib/formato'
import { enCampo, opcional, requerido } from '@/lib/validar'
import { RUTAS_PAGO } from './rutas'

const esquemaNuevo = (enVenta: (suscripcion: string) => boolean) =>
  z
    .object({ suscripcion: requerido('Elige una empresa.'), tipo_pago: z.string() })
    .refine((v) => !v.suscripcion || enVenta(v.suscripcion), enCampo('suscripcion', 'Su plan está retirado y no admite pagos. Cámbiale el plan en Suscripciones.'))

/** La forma de pago y la referencia se piden al confirmar, que es cuando se sabe que el dinero llegó. */
export function NuevoPago({ alCerrar }: { alCerrar: () => void }) {
  const suscripciones = useSuscripciones()
  const planes = usePlanes()
  const empresas = useEmpresas()
  const nombres = useNombres()
  const planDe = (id: string) => planes.data?.find((p) => p.id === suscripciones.data?.find((s) => s.id === id)?.plan)
  const form = useFormulario({ esquema: esquemaNuevo((s) => planDe(s)?.activo !== false), inicial: { suscripcion: '', tipo_pago: 'RENOVACION' } })
  const [id, tipo] = form.watch(['suscripcion', 'tipo_pago'])
  const elegida = suscripciones.data?.find((s) => s.id === id)
  const plan = planDe(id)
  // La API no admite pagos de empresas suspendidas o canceladas, ni de suscripciones canceladas.
  const puedePagar = (empresa: string) => !['SUSPENDIDA', 'CANCELADA'].includes(empresas.data?.find((e) => e.id === empresa)?.estado ?? '')

  const crear = useCambio((d: object) => api.post('/pagos/', d), { rutas: RUTAS_PAGO, exito: 'Pago registrado. Falta confirmarlo.', alTerminar: alCerrar, silenciarError: true })
  const precio = elegida?.ciclo === 'ANUAL' ? plan?.precio_anual : plan?.precio_mensual
  return (
    <Dialogo titulo="Registrar pago" texto="Queda por confirmar hasta que compruebes que el dinero llegó." alCerrar={alCerrar}>
      <Formulario
        form={form}
        boton="Registrar pago"
        alCancelar={alCerrar}
        // El importe lo calcula la API, y el plan tiene que ser el de la suscripción.
        alEnviar={(v) => crear.mutateAsync({ ...v, empresa: elegida!.empresa, plan: elegida!.plan })}
      >
        <Lista
          nombre="suscripcion"
          etiqueta="Quién paga"
          ancho
          vacio="Elige una empresa"
          consulta={{ ...suscripciones, isPending: suscripciones.isPending || nombres.cargando }}
          opciones={(suscripciones.data ?? []).filter((s) => s.estado !== 'CANCELADA' && puedePagar(s.empresa)).map((s) => ({ valor: s.id, texto: `${nombres.empresa(s.empresa)} · ${nombres.plan(s.plan)}, ${textoDe(CICLOS, s.ciclo).toLowerCase()}` }))}
        />
        <Lista nombre="tipo_pago" etiqueta="Qué paga" ancho opciones={TIPOS_PAGO} ayuda={tipo === 'RENOVACION' ? elegida ? `Cubre el periodo que empieza el ${fecha(elegida.fecha_renovacion)}. Al confirmarlo recibe otro paquete completo.` : 'Al confirmarlo recibe otro paquete completo y se mueve su fecha de renovación.' : 'Recibe otro paquete como el de su plan. La fecha de renovación no cambia.'} />
        {plan && elegida && (
          <div className="sm:col-span-2">
            <Nota>
              <strong>{dinero(precio)}</strong> por {numero(plan.limite_comprobantes)} comprobantes.{tipo === 'RENOVACION' && elegida.fecha_corte && ' Si es su primer pago, la API cobra solo los días que faltan hasta su día de cobro.'}
            </Nota>
          </div>
        )}
      </Formulario>
    </Dialogo>
  )
}

const esquemaConfirmar = z
  .object({ metodo_pago: requerido('Elige cómo pagó.'), referencia: opcional(100) })
  .refine((v) => v.metodo_pago === 'EFECTIVO' || v.referencia, enCampo('referencia', 'Escribe la referencia.', { falta: true }))

export function ConfirmarPago({ pago, alCerrar }: { pago: Pago; alCerrar: () => void }) {
  const form = useFormulario({
    esquema: esquemaConfirmar,
    inicial: { metodo_pago: pago.metodo_pago ?? '', referencia: pago.referencia ?? '' },
  })
  const efectivo = form.watch('metodo_pago') === 'EFECTIVO'
  const confirmar = useCambio((d: object) => api.patch(`/pagos/${pago.id}/actualizar_confirmacion/`, d), {
    rutas: RUTAS_PAGO,
    exito: 'Pago confirmado. La empresa ya tiene sus comprobantes.',
    alTerminar: alCerrar,
    silenciarError: true,
  })
  return (
    <Dialogo titulo="Confirmar pago" texto={`${pago.empresa_nombre} · ${pago.plan_nombre}`} alCerrar={alCerrar}>
      <p className="mb-5 text-3xl font-semibold tracking-tight">{dinero(pago.monto, pago.moneda)}</p>
      <Formulario form={form} boton="Confirmar pago" alCancelar={alCerrar} alEnviar={(v) => confirmar.mutateAsync(efectivo ? { ...v, referencia: '' } : v)}>
        <Lista nombre="metodo_pago" etiqueta="Cómo pagó" vacio="Elige una opción" opciones={METODOS_PAGO} ancho={efectivo} />
        {!efectivo && <Texto nombre="referencia" etiqueta="Referencia" ayuda="El número de la transferencia, el depósito o el cheque. Sale en el recibo." />}
      </Formulario>
    </Dialogo>
  )
}
