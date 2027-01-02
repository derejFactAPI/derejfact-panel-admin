import { useState } from 'react'
import { z } from 'zod'
import { api, ApiError } from '@/api/cliente'
import { useCambio } from '@/api/consultas'
import { avisar } from '@/components/Avisos'
import { Boton, Nota } from '@/components/basicos'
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
  /** El certificado es de otra persona o número: se enseña quién y no se carga sin un sí expreso. */
  const [porConfirmar, setPorConfirmar] = useState<{ datos: FormData; titular: string } | null>(null)
  const guardar = useCambio((d: FormData) => api.subir<{ aviso?: string | null }>(`/empresas/${empresa}/certificado/`, d), {
    rutas: ['/empresas/', 'empresa'],
    exito: 'Certificado cargado',
    alTerminar: (r) => {
      if (r?.aviso) avisar(r.aviso)
      alCerrar()
    },
    silenciarError: true,
  })
  const confirmar = () => {
    porConfirmar!.datos.set('confirmar_titular', 'true')
    guardar.mutate(porConfirmar!.datos, { onError: (e) => avisar(e.message, 'mal') })
  }
  return (
    <Dialogo titulo="Certificado digital" texto="El archivo .p12 con el que se firman las facturas. Reemplaza al que haya." alCerrar={alCerrar}>
      {porConfirmar ? (
        <>
          <Nota tono="aviso" titulo="Confirma de quién es el certificado">
            El titular termina en <strong>{porConfirmar.titular}</strong> y no coincide con el RNC de la empresa ni con el certificado anterior.
            Confírmalo solo si es de una persona delegada ante la DGII para este RNC.
          </Nota>
          <div className="mt-6 flex flex-wrap justify-end gap-2">
            <Boton variante="borde" onClick={() => setPorConfirmar(null)}>Volver</Boton>
            <Boton cargando={guardar.isPending} onClick={confirmar}>Sí, es el correcto</Boton>
          </div>
        </>
      ) : (
        <Formulario
          form={form}
          boton="Cargar certificado"
          alCancelar={alCerrar}
          alEnviar={async ({ archivo, pin, alias }) => {
            const datos = new FormData()
            datos.set('archivo', archivo[0]!)
            datos.set('pin', pin)
            if (alias) datos.set('alias', alias)
            try {
              await guardar.mutateAsync(datos)
            } catch (e) {
              if (!(e instanceof ApiError && e.codigo === 'titular_sin_confirmar')) throw e
              setPorConfirmar({ datos, titular: String(e.cuerpo.titular ?? 'un número que no se entiende') })
            }
          }}
        >
          <Texto nombre="archivo" etiqueta="Archivo del certificado" type="file" accept=".p12,.pfx" ancho />
          <Clave nombre="pin" etiqueta="PIN del certificado" autoComplete="off" />
          <Texto nombre="alias" etiqueta="Nombre para reconocerlo" opcional ancho />
        </Formulario>
      )}
    </Dialogo>
  )
}
