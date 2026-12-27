import { Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { z } from 'zod'
import { api } from '@/api/cliente'
import { CICLOS_PLAN, tiposParaElegir } from '@/api/constantes'
import { useCambio, usePlanes } from '@/api/consultas'
import type { Plan } from '@/api/tipos'
import { useSesion } from '@/app/sesion'
import { Boton, BotonIcono, Encabezado, SiNo } from '@/components/basicos'
import { Dialogo } from '@/components/Dialogo'
import { Casilla, Formulario, Grupo, Lista, Texto, useFormulario } from '@/components/Formulario'
import { Tabla, type Columna } from '@/components/Tabla'
import { dinero, numero } from '@/lib/formato'
import { enCampo, entero, importeOpcional, requerido } from '@/lib/validar'

const COLUMNAS: Columna<Plan>[] = [
  { titulo: 'Plan', celda: (p) => p.nombre, orden: (p) => p.nombre },
  { titulo: 'Comprobantes', celda: (p) => numero(p.limite_comprobantes), orden: (p) => p.limite_comprobantes, derecha: true },
  { titulo: 'Mensual', celda: (p) => (p.ciclo_disponible === 'ANUAL' ? 'No se ofrece' : dinero(p.precio_mensual)), orden: (p) => Number(p.precio_mensual ?? 0), derecha: true },
  { titulo: 'Anual', celda: (p) => (p.ciclo_disponible === 'MENSUAL' ? 'No se ofrece' : dinero(p.precio_anual)), orden: (p) => Number(p.precio_anual ?? 0), derecha: true },
  { titulo: 'Días de gracia', celda: (p) => p.dias_gracia, orden: (p) => p.dias_gracia, derecha: true },
  { titulo: 'Estado', celda: (p) => <SiNo valor={p.activo} si="En venta" no="Retirado" />, orden: (p) => Number(p.activo) },
]

export default function Planes() {
  const planes = usePlanes()
  const [editar, setEditar] = useState<Plan | 'nuevo' | null>(null)
  const superadmin = useSesion().usuario?.rol === 'SUPERADMIN'
  return (
    <>
      <Encabezado titulo="Planes" texto={superadmin ? 'Precio y cantidad de comprobantes que se ofrecen a las empresas.' : 'Planes disponibles. Para cambiar el tuyo, pídelo al soporte de DerejFact.'}>
        {superadmin && <Boton icono={Plus} onClick={() => setEditar('nuevo')}>Nuevo plan</Boton>}
      </Encabezado>
      <Tabla
        consulta={planes}
        columnas={superadmin ? COLUMNAS : COLUMNAS.filter((c) => c.titulo !== 'Estado')}
        clave={(p) => p.id}
        buscar={(p) => p.nombre}
        pista="Buscar plan"
        vacio={superadmin ? 'Crea el primer plan para poder suscribir empresas.' : 'No hay planes a la venta.'}
        acciones={superadmin ? (p) => <BotonIcono etiqueta={`Editar ${p.nombre}`} icono={Pencil} onClick={() => setEditar(p)} /> : undefined}
      />
      {editar && <FormPlan plan={editar === 'nuevo' ? undefined : editar} orden={planes.data?.length ?? 0} alCerrar={() => setEditar(null)} />}
    </>
  )
}

const esquema = (yaExiste: (nombre: string) => boolean) =>
  z
    .object({
      nombre: requerido(undefined, 100),
      limite_comprobantes: entero(1),
      ciclo_disponible: z.string(),
      precio_mensual: importeOpcional,
      precio_anual: importeOpcional,
      dias_gracia: entero(0, 15),
      tipos: z.array(z.string()),
      activo: z.boolean(),
    })
    .refine((v) => !yaExiste(v.nombre), enCampo('nombre', 'Ya hay un plan con este nombre.'))
    .refine((v) => v.ciclo_disponible === 'ANUAL' || Number(v.precio_mensual) !== 0, enCampo('precio_mensual', 'Escribe un precio mayor que cero.', { falta: true }))
    .refine((v) => v.ciclo_disponible === 'MENSUAL' || Number(v.precio_anual) !== 0, enCampo('precio_anual', 'Escribe un precio mayor que cero.', { falta: true }))

function FormPlan({ plan, orden, alCerrar }: { plan?: Plan; orden: number; alCerrar: () => void }) {
  const planes = usePlanes()
  const form = useFormulario({
    esquema: esquema((nombre) => !!planes.data?.some((p) => p.nombre.trim() === nombre.trim() && p.id !== plan?.id)),
    inicial: {
      nombre: plan?.nombre ?? '',
      limite_comprobantes: String(plan?.limite_comprobantes ?? ''),
      ciclo_disponible: plan?.ciclo_disponible ?? 'AMBOS',
      precio_mensual: plan?.precio_mensual ?? '',
      precio_anual: plan?.precio_anual ?? '',
      dias_gracia: String(plan?.dias_gracia ?? 0),
      tipos: plan?.tipos_ecf_permitidos?.map(String) ?? [],
      activo: plan?.activo ?? true,
    },
  })
  const guardar = useCambio((d: object) => (plan ? api.patch(`/planes/${plan.id}/`, d) : api.post('/planes/', d)), {
    rutas: ['/planes/'],
    exito: plan ? 'Plan actualizado' : 'Plan creado',
    alTerminar: alCerrar,
    silenciarError: true,
  })
  const ciclo = form.watch('ciclo_disponible')
  return (
    <Dialogo titulo={plan ? `Editar ${plan.nombre}` : 'Nuevo plan'} alCerrar={alCerrar} ancho="sm:max-w-2xl">
      <Formulario
        form={form}
        alCancelar={alCerrar}
        alEnviar={({ tipos, ...v }) =>
          guardar.mutateAsync({
            ...v,
            limite_comprobantes: Number(v.limite_comprobantes),
            dias_gracia: Number(v.dias_gracia),
            ...(!plan && { orden }),
            precio_mensual: ciclo === 'ANUAL' ? null : v.precio_mensual,
            precio_anual: ciclo === 'MENSUAL' ? null : v.precio_anual,
            tipos_ecf_permitidos: tipos.length ? tipos.map(Number) : null,
          })
        }
      >
        <Texto nombre="nombre" etiqueta="Nombre" />
        <Texto nombre="limite_comprobantes" etiqueta="Comprobantes incluidos" formato="entero" ayuda="Los que recibe con cada pago." />
        <Lista nombre="ciclo_disponible" etiqueta="Se puede pagar" opciones={CICLOS_PLAN} ancho />
        {ciclo !== 'ANUAL' && <Texto nombre="precio_mensual" etiqueta="Precio mensual (RD$)" formato="importe" placeholder="1,500.00" />}
        {ciclo !== 'MENSUAL' && <Texto nombre="precio_anual" etiqueta="Precio anual (RD$)" formato="importe" placeholder="15,000.00" />}
        <Texto nombre="dias_gracia" etiqueta="Días de gracia" formato="entero" ancho ayuda="De 0 a 15. Días que puede seguir facturando después de vencer, sin haber pagado." />
        <Grupo nombre="tipos" titulo="Facturas que puede emitir" extra={<p className="mb-2 text-[14px] text-tenue">Sin marcar ninguna, puede emitir todas.</p>}>
          {tiposParaElegir(plan?.tipos_ecf_permitidos ?? []).map((t) => <Casilla key={t.valor} nombre="tipos" valor={t.valor} etiqueta={t.texto} />)}
        </Grupo>
        {plan && (
          <div className="sm:col-span-2">
            <Casilla nombre="activo" etiqueta="En venta" ayuda="Si lo retiras, nadie puede contratarlo ni renovarlo. Los comprobantes ya pagados siguen valiendo." />
          </div>
        )}
      </Formulario>
    </Dialogo>
  )
}
