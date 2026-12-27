import { z } from 'zod'
import { api } from '@/api/cliente'
import { useCambio } from '@/api/consultas'
import { Clave } from '@/components/Clave'
import { Dialogo } from '@/components/Dialogo'
import { Formulario, Texto, useFormulario } from '@/components/Formulario'
import { opcional } from '@/lib/validar'

/** La API admite como máximo 512 KB. */
const MAXIMO = 512 * 1024

const esquema = z.object({
  archivo: z
    .custom<FileList>((v) => !!(v as FileList | undefined)?.length, 'Elige el archivo .p12.')
    .refine((v) => !v?.[0] || v[0].size <= MAXIMO, 'El archivo pasa de 512 KB.'),
  pin: z.string().min(1, 'Escribe el PIN del certificado.'),
  alias: opcional(100),
})

export function FormCertificado({ empresa, alCerrar }: { empresa: string; alCerrar: () => void }) {
  const form = useFormulario({ esquema, inicial: { pin: '', alias: '' } })
  const guardar = useCambio(
    (d: FormData) => api.subir(`/empresas/${empresa}/certificado/`, d),
    { rutas: ['/empresas/', 'empresa'], exito: 'Certificado cargado', alTerminar: alCerrar, silenciarError: true },
  )
  return (
    <Dialogo titulo="Certificado digital" texto="El archivo .p12 con el que se firman tus facturas. Reemplaza al que tengas." alCerrar={alCerrar}>
      <Formulario
        form={form}
        boton="Cargar certificado"
        alCancelar={alCerrar}
        alEnviar={({ archivo, pin, alias }) => {
          const datos = new FormData()
          datos.set('archivo', archivo[0]!)
          datos.set('pin', pin)
          if (alias) datos.set('alias', alias)
          return guardar.mutateAsync(datos)
        }}
      >
        <Texto nombre="archivo" etiqueta="Archivo del certificado" type="file" accept=".p12,.pfx" ancho />
        <Clave nombre="pin" etiqueta="PIN del certificado" autoComplete="off" />
        <Texto nombre="alias" etiqueta="Nombre para reconocerlo" opcional ancho />
      </Formulario>
    </Dialogo>
  )
}
