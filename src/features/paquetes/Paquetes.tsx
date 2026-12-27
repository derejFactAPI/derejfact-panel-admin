import { Pencil, Plus } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { z } from 'zod'
import { api } from '@/api/cliente'
import { ESTADOS_PAQUETE, ORIGENES_PAQUETE, textoDe } from '@/api/constantes'
import { useCambio, useEmpresas, useNombres, usePaquetes, usePlanes, useSuscripciones } from '@/api/consultas'
import type { Paquete, Suscripcion } from '@/api/tipos'
import { useSesion } from '@/app/sesion'
import { Boton, BotonIcono, Encabezado, Estado, Nota, Uso } from '@/components/basicos'
import { Dialogo } from '@/components/Dialogo'
import { Formulario, Lista, Texto, useFormulario } from '@/components/Formulario'
import { Filtro, Tabla, type Columna } from '@/components/Tabla'
import { aFechaInput, fecha, numero, siguienteCorte, sumarMeses } from '@/lib/formato'
import { diaOpcional, enCampo, entero, requerido } from '@/lib/validar'
import { documento } from '@/lib/mascaras'
import { Button } from '@/components/ui/button'
import { finDelDia, paqueteDePlan, sirve } from './vigentes'

export default function Paquetes() {
  const paquetes = usePaquetes()
  const suscripciones = useSuscripciones()
  const empresas = useEmpresas()
  const nombres = useNombres()
  const [q, setQ] = useSearchParams()
  const superadmin = useSesion().usuario?.rol === 'SUPERADMIN'
  const [editar, setEditar] = useState<Paquete | null>(null)
  /** Empresa elegida al abrir la ventana, o vacío para elegirla allí. */
  const [asignar, setAsignar] = useState<string | null>(q.has('nuevo') ? (q.get('empresa') ?? '') : null)
  const [estado, setEstado] = useState('')
  const columnas = useMemo<Columna<Paquete>[]>(
    () => [
      { titulo: 'Empresa', celda: (p) => nombres.empresa(p.empresa), orden: (p) => nombres.empresa(p.empresa) },
      { titulo: 'Plan', celda: (p) => nombres.plan(p.plan), orden: (p) => nombres.plan(p.plan) },
      { titulo: 'Viene de', celda: (p) => textoDe(ORIGENES_PAQUETE, p.origen), orden: (p) => p.origen },
      { titulo: 'Usados', celda: (p) => <Uso usado={p.comprobantes_usados} total={p.total_comprobantes} />, orden: (p) => p.comprobantes_usados / (p.total_comprobantes || 1) },
      { titulo: 'Vence', celda: (p) => (p.fecha_vencimiento ? fecha(p.fecha_vencimiento) : 'No vence'), orden: (p) => p.fecha_vencimiento ?? '9' },
      { titulo: 'Estado', celda: (p) => <Estado de={ESTADOS_PAQUETE} valor={p.estado} />, orden: (p) => p.estado },
    ],
    [nombres],
  )
  const sinPaquete = useMemo(() => {
    if (!paquetes.data || !suscripciones.data || !empresas.data) return []
    const facturan = new Set(empresas.data.filter((e) => e.activa && !['SUSPENDIDA', 'CANCELADA'].includes(e.estado)).map((e) => e.id))
    return suscripciones.data.filter((s) => s.esta_activa && facturan.has(s.empresa) && !paquetes.data.some((p) => p.empresa === s.empresa && sirve(p, s.dias_gracia)))
  }, [paquetes.data, suscripciones.data, empresas.data])
  const cerrar = () => {
    setAsignar(null)
    if (q.size) setQ({}, { replace: true })
  }
  return (
    <>
      <Encabezado titulo="Paquetes" texto={superadmin ? 'Asigna el primero cuando la empresa empieza. Después, cada pago confirmado le da otro paquete completo.' : 'Tus paquetes de comprobantes y cuánto llevas usado de cada uno.'}>
        {superadmin && <Boton icono={Plus} onClick={() => setAsignar('')}>Asignar paquete</Boton>}
      </Encabezado>
      {superadmin && sinPaquete.length > 0 && (
        <div className="mb-5">
          <Nota tono="aviso" titulo={sinPaquete.length === 1 ? 'Una empresa no puede facturar: no le quedan comprobantes' : `${sinPaquete.length} empresas no pueden facturar: no les quedan comprobantes`}>
            <ul>
              {sinPaquete.slice(0, 5).map((s) => (
                <li key={s.id} className="flex flex-wrap items-center gap-x-3">
                  {nombres.empresa(s.empresa)}
                  <Button type="button" variant="link" onClick={() => setAsignar(s.empresa)} className="h-8 p-0 text-current underline" aria-label={`Asignar paquete a ${nombres.empresa(s.empresa)}`}>Asignar paquete</Button>
                </li>
              ))}
            </ul>
            {sinPaquete.length > 5 && <p>Y {numero(sinPaquete.length - 5)} más.</p>}
          </Nota>
        </div>
      )}
      <Tabla
        consulta={{ ...paquetes, isPending: paquetes.isPending || nombres.cargando, data: paquetes.data?.filter((p) => !estado || p.estado === estado) }}
        columnas={superadmin ? columnas : columnas.filter((c) => c.titulo !== 'Empresa')}
        clave={(p) => p.id}
        buscar={(p) => `${nombres.empresa(p.empresa)} ${nombres.rnc(p.empresa)} ${nombres.plan(p.plan)}`}
        pista={superadmin ? 'Buscar por empresa, RNC o plan' : 'Buscar por plan'}
        filtros={<Filtro etiqueta="Estado" valor={estado} alCambiar={setEstado} opciones={ESTADOS_PAQUETE} todos="Todos los estados" />}
        vacio="No hay paquetes con este filtro."
        acciones={superadmin ? (p) => <BotonIcono etiqueta={`Editar el paquete de ${nombres.empresa(p.empresa)}`} icono={Pencil} onClick={() => setEditar(p)} /> : undefined}
      />
      {editar && <FormPaquete paquete={editar} alCerrar={() => setEditar(null)} />}
      {superadmin && asignar !== null && <FormPaquete empresa={asignar} alCerrar={cerrar} />}
    </>
  )
}

interface Valores { empresa: string; total_comprobantes: string; fecha_vencimiento: string }

/** Hasta cuándo admite la API que dure un paquete: un ciclo desde el inicio, o el día de cobro si es fijo. */
const limite = (s: Suscripcion) => {
  const meses = s.ciclo === 'ANUAL' ? 12 : 1
  return s.fecha_corte ? siguienteCorte(s.fecha_inicio, s.fecha_corte, meses) : sumarMeses(s.fecha_inicio, meses)
}

/** Solo se pide a quién y cuántos: la suscripción y el plan salen de la empresa. Viene ya relleno con lo de su plan. */
function FormPaquete({ paquete: p, empresa: inicial = '', alCerrar }: { paquete?: Paquete; empresa?: string; alCerrar: () => void }) {
  const hoy = aFechaInput(new Date())
  const paquetes = usePaquetes()
  const planes = usePlanes()
  const suscripciones = useSuscripciones()
  const nombres = useNombres()
  const vence = p?.fecha_vencimiento?.slice(0, 10) ?? ''
  const usados = p?.comprobantes_usados ?? 0
  const activas = (suscripciones.data ?? []).filter((s) => s.esta_activa)
  const suscripcionDe = (empresa: string) => (p ? suscripciones.data?.find((s) => s.id === p.suscripcion) : activas.find((s) => s.empresa === empresa))
  const planDe = (empresa: string) => planes.data?.find((x) => x.id === (p?.plan ?? suscripcionDe(empresa)?.plan))

  /** El máximo lo pone el plan, el mínimo lo que ya usó, y la fecha no puede pasar del periodo pagado. */
  const esquema = (v: Valores) => {
    const s = suscripcionDe(v.empresa)
    const max = s && limite(s)
    return z
      .object({
        empresa: requerido('Elige una empresa.'),
        total_comprobantes: entero(1, planDe(v.empresa)?.limite_comprobantes),
        // La que ya tenía vale aunque haya pasado.
        fecha_vencimiento: v.fecha_vencimiento === vence ? z.string() : diaOpcional({ min: hoy, max }),
      })
      .refine((x) => !x.total_comprobantes || !(Number(x.total_comprobantes) < usados), enCampo('total_comprobantes', `Ya usó ${numero(usados)}: no pueden ser menos.`, { falta: true }))
  }
  const form = useFormulario<Valores>({ esquema, inicial: { empresa: p?.empresa ?? inicial, total_comprobantes: String(p?.total_comprobantes ?? ''), fecha_vencimiento: vence } })
  const empresa = form.watch('empresa')
  const suscripcion = suscripcionDe(empresa)
  const plan = planDe(empresa)
  const quedan = p ? 0 : (paquetes.data ?? []).filter((x) => x.empresa === empresa && sirve(x, suscripcion?.dias_gracia)).reduce((t, x) => t + x.comprobantes_restantes, 0)

  // Al elegir la empresa se propone el paquete de su plan, hasta que le toque renovar.
  const { setValue } = form
  const cuantos = p ? undefined : plan?.limite_comprobantes
  const tope = suscripcion && [suscripcion.fecha_renovacion, limite(suscripcion)].sort()[0]!
  const hasta = p || !tope ? undefined : tope >= hoy ? tope : ''
  useEffect(() => {
    if (cuantos !== undefined) setValue('total_comprobantes', String(cuantos))
    if (hasta !== undefined) setValue('fecha_vencimiento', hasta)
  }, [empresa, cuantos, hasta, setValue])

  const guardar = useCambio((d: object) => (p ? api.patch(`/paquetes/${p.id}/`, d) : api.post('/paquetes/', d)), {
    rutas: ['/paquetes/'],
    exito: p ? 'Paquete actualizado' : 'Paquete asignado',
    alTerminar: alCerrar,
    silenciarError: true,
  })
  return (
    <Dialogo
      titulo={p ? 'Corregir paquete' : 'Asignar paquete'}
      texto={p ? nombres.empresa(p.empresa) : 'Es el que cubre el periodo actual. Para los siguientes, registra y confirma el pago en Pagos.'}
      alCerrar={alCerrar}
    >
      <Formulario
        form={form}
        alCancelar={alCerrar}
        alEnviar={(v) => {
          const datos = {
            total_comprobantes: Number(v.total_comprobantes),
            // Sin cambios no se envía, para no mover la hora que ya tenía.
            ...((!p || v.fecha_vencimiento !== vence) && { fecha_vencimiento: finDelDia(v.fecha_vencimiento) }),
          }
          return guardar.mutateAsync(p ? datos : { ...paqueteDePlan(suscripcion!, datos.total_comprobantes, v.fecha_vencimiento), ...(quedan > 0 && { origen: 'COMPRA_ADICIONAL' }) })
        }}
      >
        {!p && (
          <Lista
            nombre="empresa"
            etiqueta="Empresa"
            ancho
            vacio="Elige una empresa"
            consulta={{ ...suscripciones, isPending: suscripciones.isPending || nombres.cargando }}
            opciones={[...new Set(activas.map((s) => s.empresa))].map((id) => ({ valor: id, texto: `${nombres.empresa(id)} · ${documento(nombres.rnc(id))}` }))}
            ayuda={quedan > 0 ? <span className="text-aviso">Todavía le quedan {numero(quedan)}. Este paquete se suma como extra.</span> : 'Solo aparecen las que tienen una suscripción activa.'}
          />
        )}
        <Texto nombre="total_comprobantes" etiqueta="Cuántos comprobantes" formato="entero" ayuda={plan && `Su plan ${plan.nombre} incluye ${numero(plan.limite_comprobantes)}, que es el máximo.${p?.comprobantes_usados ? ` Ya usó ${numero(p.comprobantes_usados)}.` : ''}`} />
        <Texto nombre="fecha_vencimiento" etiqueta="Vencen el" type="date" opcional ayuda={suscripcion ? `Se renueva el ${fecha(suscripcion.fecha_renovacion)}. Vacío: no vencen.` : 'Vacío: no vencen.'} />
      </Formulario>
    </Dialogo>
  )
}
