import { z } from 'zod'
import { api } from '@/api/cliente'
import { PERMISOS, USOS_KEY, VENTANAS } from '@/api/constantes'
import { useCambio, useEmpresas } from '@/api/consultas'
import type { ApiKey } from '@/api/tipos'
import { Dialogo } from '@/components/Dialogo'
import { Casilla, Formulario, Grupo, Lista, MasOpciones, Texto, useFormulario } from '@/components/Formulario'
import { aFechaInput, deHoraInput } from '@/lib/formato'
import { entero, ips, momentoFuturo, requerido, separarIps } from '@/lib/validar'
import { documento } from '@/lib/mascaras'

const esquema = z.object({
  empresa: requerido('Elige una empresa.'),
  nombre: requerido(undefined, 100),
  uso: z.string(),
  scopes: z.array(z.string()).min(1, 'Elige al menos un permiso.'),
  allowed_ips: ips,
  rate_limit_cantidad: entero(1),
  rate_limit_ventana: z.string(),
  expira_at: momentoFuturo,
})
const PARA_POS = PERMISOS.filter((p) => p.pos).map((p) => p.valor)

export function NuevaKey({ empresa, alCerrar, alCrear }: { empresa: string; alCerrar: () => void; alCrear: (k: ApiKey) => void }) {
  const empresas = useEmpresas()
  const form = useFormulario({
    esquema,
    inicial: { empresa, nombre: '', uso: 'POS', scopes: PARA_POS, allowed_ips: '', rate_limit_cantidad: '1000', rate_limit_ventana: 'HOUR', expira_at: '' },
  })
  const crear = useCambio((datos: object) => api.post<ApiKey>('/api-keys/', datos), { rutas: ['/api-keys/'], alTerminar: alCrear, silenciarError: true })
  const aMano = form.watch('uso') === 'OTRO'

  return (
    <Dialogo titulo="Nueva API Key" texto="Usa una clave por cada punto de venta: así puedes cortar una sin afectar a las demás." alCerrar={alCerrar} ancho="sm:max-w-2xl">
      <Formulario
        form={form}
        boton="Crear clave"
        alCancelar={alCerrar}
        alEnviar={({ uso, ...v }) =>
          crear.mutateAsync({
            ...v,
            scopes: uso === 'POS' ? PARA_POS : v.scopes,
            allowed_ips: separarIps(v.allowed_ips),
            rate_limit_cantidad: Number(v.rate_limit_cantidad),
            expira_at: deHoraInput(v.expira_at),
            activa: true,
          })
        }
      >
        <Lista
          nombre="empresa"
          etiqueta="Empresa"
          ancho
          vacio="Elige una empresa"
          consulta={empresas}
          opciones={(empresas.data ?? []).filter((e) => e.activa).map((e) => ({ valor: e.id, texto: `${e.razon_social} · ${documento(e.rnc)}` }))}
        />
        <Texto nombre="nombre" etiqueta="Nombre" ancho placeholder="POS Sucursal Norte" ayuda="Para reconocerla: el punto de venta o la sucursal que la usará." />
        <Lista nombre="uso" etiqueta="Qué podrá hacer" ancho opciones={USOS_KEY} ayuda={aMano ? undefined : 'Crear, emitir y consultar facturas, y registrar los rangos de la DGII.'} />
        {aMano && (
          <Grupo nombre="scopes" titulo="Permisos">
            {PERMISOS.map((p) => <Casilla key={p.valor} nombre="scopes" valor={p.valor} etiqueta={p.texto} ayuda={p.ayuda} />)}
          </Grupo>
        )}
        <MasOpciones campos={['rate_limit_cantidad', 'allowed_ips', 'expira_at']}>
          <Texto nombre="rate_limit_cantidad" etiqueta="Máximo de peticiones" formato="entero" ayuda="Frena el uso excesivo. Cada factura gasta unas tres: crear, emitir y consultar." />
          <Lista nombre="rate_limit_ventana" etiqueta="Cada cuánto se cuenta" opciones={VENTANAS} ayuda="La empresa entera tiene además 1,000 por hora." />
          <Texto nombre="allowed_ips" etiqueta="Solo desde estas direcciones IP" opcional ancho placeholder="190.0.2.10, 190.0.2.0/24" ayuda="Vacío: funciona desde cualquier conexión, que es lo normal." />
          <Texto nombre="expira_at" etiqueta="Deja de funcionar el" opcional ancho type="datetime-local" min={aFechaInput(new Date())} ayuda="Vacío: no caduca." />
        </MasOpciones>
      </Formulario>
    </Dialogo>
  )
}
