import { z } from 'zod'
import { api } from '@/api/cliente'
import { tiposParaElegir, TIPOS_CON_VENCIMIENTO } from '@/api/constantes'
import { useCambio } from '@/api/consultas'
import { Dialogo } from '@/components/Dialogo'
import { Formulario, Lista, Texto, useFormulario } from '@/components/Formulario'
import { aFechaInput, numero } from '@/lib/formato'
import { dia, diaOpcional, enCampo, entero, requerido } from '@/lib/validar'
import { armarEncf } from './rango'

interface Valores { tipo: string; desde: string; hasta: string; fecha_vencimiento_secuencia: string }

/** El e-NCF tiene 10 dígitos para el número. */
const MAYOR = 9_999_999_999
const esNumero = (v: string) => /^\d{1,10}$/.test(v.trim()) && Number(v) >= 1

const esquema = (v: Valores) => {
  const hoy = aFechaInput(new Date())
  return z
    .object({
      tipo: requerido('Elige el tipo.'),
      desde: entero(1, MAYOR),
      hasta: entero(1, MAYOR),
      fecha_vencimiento_secuencia: TIPOS_CON_VENCIMIENTO.includes(v.tipo) ? dia({ min: hoy }) : diaOpcional({ min: hoy }),
    })
    .refine((x) => !esNumero(x.desde) || !esNumero(x.hasta) || Number(x.hasta) >= Number(x.desde), enCampo('hasta', 'Tiene que ser igual o mayor que el primero.', { falta: true }))
}

/** Alta del rango autorizado por la DGII. La API valida además la suscripción y el límite del plan. */
export function FormRango({ alCerrar }: { alCerrar: () => void }) {
  const form = useFormulario<Valores>({ esquema, inicial: { tipo: '', desde: '1', hasta: '', fecha_vencimiento_secuencia: '' } })
  const guardar = useCambio((d: object) => api.post('/secuencias/', d), {
    rutas: ['/secuenciales/'],
    exito: 'Secuencia registrada',
    alTerminar: alCerrar,
    silenciarError: true,
  })
  const [tipo, desde = '', hasta = ''] = form.watch(['tipo', 'desde', 'hasta'])
  const completo = tipo && esNumero(desde) && esNumero(hasta) && Number(hasta) >= Number(desde)
  const prefijo = `E${tipo || '··'}`
  const numeros = { prefijo, inputMode: 'numeric', autoComplete: 'off', maxLength: 10 } as const

  return (
    <Dialogo titulo="Registrar secuencia" texto="Copia los números de la autorización de la DGII. Después el rango no se puede cambiar." alCerrar={alCerrar}>
      <Formulario
        form={form}
        boton="Registrar"
        alCancelar={alCerrar}
        alEnviar={(v) =>
          guardar.mutateAsync({
            secuencias: [{ desde: armarEncf(v.tipo, v.desde), hasta: armarEncf(v.tipo, v.hasta), fecha_vencimiento_secuencia: v.fecha_vencimiento_secuencia || null }],
          })
        }
      >
        {/* Se puede repetir un tipo cuando su rango se agotó o venció; si sigue vigente, la API lo rechaza. */}
        <Lista nombre="tipo" etiqueta="Tipo de comprobante" ancho vacio="Elige el tipo" opciones={tiposParaElegir()} />
        <Texto nombre="desde" etiqueta="Desde" {...numeros} />
        <Texto nombre="hasta" etiqueta="Hasta" placeholder="500" {...numeros} />
        <Texto nombre="fecha_vencimiento_secuencia" etiqueta="Vencimiento" type="date" min={aFechaInput(new Date())} ancho opcional={!TIPOS_CON_VENCIMIENTO.includes(tipo ?? '')} ayuda={TIPOS_CON_VENCIMIENTO.includes(tipo ?? '') ? 'La que aparece en la autorización de la DGII.' : 'Las facturas de este tipo pueden no tener fecha.'} />
        {completo && (
          <p role="status" className="rounded-lg bg-suave px-4 py-3 sm:col-span-2">
            Se registrará de <strong>{armarEncf(tipo, desde)}</strong> a <strong>{armarEncf(tipo, hasta)}</strong> ({numero(Number(hasta) - Number(desde) + 1)} comprobantes).
          </p>
        )}
      </Formulario>
    </Dialogo>
  )
}
