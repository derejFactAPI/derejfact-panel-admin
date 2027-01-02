import { z } from 'zod'
import { api } from '@/api/cliente'
import { PERMISOS } from '@/api/constantes'
import { useCambio } from '@/api/consultas'
import type { ApiKey } from '@/api/tipos'
import { Dialogo } from '@/components/Dialogo'
import { Casilla, Formulario, Grupo, useFormulario } from '@/components/Formulario'

const esquema = z.object({ scopes: z.array(z.string()).min(1, 'Elige al menos un permiso.') })

/** La API reemplaza la lista completa, así que se envían todos los que queden marcados. */
export function EditarPermisos({ apiKey: k, alCerrar }: { apiKey: ApiKey; alCerrar: () => void }) {
  const form = useFormulario({ esquema, inicial: { scopes: k.scopes } })
  const guardar = useCambio((d: object) => api.patch(`/api-keys/${k.id}/`, d), {
    rutas: ['/api-keys/'],
    exito: 'Permisos actualizados',
    alTerminar: alCerrar,
    silenciarError: true,
  })
  // Un permiso que la clave tenga y el panel no conozca se deja a la vista, para no quitarlo sin querer.
  const otros = k.scopes.filter((s) => !PERMISOS.some((p) => p.valor === s)).map((s) => ({ valor: s, texto: s, ayuda: undefined }))
  return (
    <Dialogo titulo="Cambiar permisos" texto={`${k.nombre} · ${k.empresa_detalle?.razon_social ?? ''}`} alCerrar={alCerrar} ancho="sm:max-w-2xl">
      <Formulario form={form} boton="Guardar permisos" alCancelar={alCerrar} alEnviar={(v) => guardar.mutateAsync(v)}>
        <Grupo nombre="scopes" titulo="Permisos">
          {[...PERMISOS, ...otros].map((p) => <Casilla key={p.valor} nombre="scopes" valor={p.valor} etiqueta={p.texto} ayuda={p.ayuda} />)}
        </Grupo>
      </Formulario>
    </Dialogo>
  )
}
