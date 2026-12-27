import { z } from 'zod'
import { api } from '@/api/cliente'
import { useCambio } from '@/api/consultas'
import { Dialogo } from '@/components/Dialogo'
import { Formulario, Texto, useFormulario } from '@/components/Formulario'
import { aFechaInput } from '@/lib/formato'
import { dia, diaOpcional, enCampo } from '@/lib/validar'
import { leerRango } from './rango'

interface Valores { desde: string; hasta: string; fecha_vencimiento_secuencia: string }

const encf = z.string().regex(/^\s*[Ee]\d{12}\s*$/, 'Son una E y 12 números, como E310000000001.')

const esquema = (v: Valores) => {
  const hoy = aFechaInput(new Date())
  return z
    .object({
      desde: encf,
      hasta: encf,
      fecha_vencimiento_secuencia: leerRango(v.desde)?.tipo === 31 ? dia({ min: hoy }) : diaOpcional({ min: hoy }),
    })
    .refine((x) => {
      const [a, b] = [leerRango(x.desde), leerRango(x.hasta)]
      return !a || !b || a.tipo === b.tipo
    }, enCampo('hasta', 'Tiene que ser del mismo tipo que el primero.'))
    .refine((x) => {
      const [a, b] = [leerRango(x.desde), leerRango(x.hasta)]
      return !a || !b || a.tipo !== b.tipo || b.numero >= a.numero
    }, enCampo('hasta', 'Tiene que ser igual o mayor que el primero.'))
}

/** Alta del rango autorizado por la DGII. La API valida además la suscripción y el límite del plan. */
export function FormRango({ alCerrar }: { alCerrar: () => void }) {
  const form = useFormulario<Valores>({ esquema, inicial: { desde: '', hasta: '', fecha_vencimiento_secuencia: '' } })
  const guardar = useCambio((d: object) => api.post('/secuencias/', d), {
    rutas: ['/secuenciales/'],
    exito: 'Secuencia registrada',
    alTerminar: alCerrar,
    silenciarError: true,
  })
  const conFecha = leerRango(form.watch('desde'))?.tipo === 31
  return (
    <Dialogo titulo="Registrar secuencia" texto="Copia los e-NCF de la autorización de la DGII. Después el rango no se puede cambiar." alCerrar={alCerrar}>
      <Formulario
        form={form}
        boton="Registrar"
        alCancelar={alCerrar}
        alEnviar={(v) =>
          guardar.mutateAsync({
            secuencias: [{ desde: v.desde.trim().toUpperCase(), hasta: v.hasta.trim().toUpperCase(), fecha_vencimiento_secuencia: v.fecha_vencimiento_secuencia || null }],
          })
        }
      >
        <Texto nombre="desde" etiqueta="Desde" placeholder="E310000000001" autoComplete="off" maxLength={13} />
        <Texto nombre="hasta" etiqueta="Hasta" placeholder="E310000000500" autoComplete="off" maxLength={13} />
        <Texto nombre="fecha_vencimiento_secuencia" etiqueta="Vencimiento" type="date" min={aFechaInput(new Date())} ancho opcional={!conFecha} ayuda="Obligatoria para facturas de crédito fiscal (E31)." />
      </Formulario>
    </Dialogo>
  )
}
