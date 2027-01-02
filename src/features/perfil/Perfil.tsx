import { z } from 'zod'
import { api, tokens } from '@/api/cliente'
import { ROLES, textoDe } from '@/api/constantes'
import { useCambio } from '@/api/consultas'
import type { Usuario } from '@/api/tipos'
import { useSesion } from '@/app/sesion'
import { Dato, Encabezado, Seccion } from '@/components/basicos'
import { Formulario, Texto, useFormulario } from '@/components/Formulario'
import { clave, enCampo, opcional, requerido } from '@/lib/validar'

export default function Perfil() {
  const { usuario } = useSesion()
  if (!usuario) return null
  return (
    <>
      <Encabezado titulo="Mi perfil" texto="Tus datos y la contraseña con la que entras." />
      <div className="grid max-w-5xl items-start gap-6 lg:grid-cols-2">
        <Seccion titulo="Tus datos">
          <dl className="mb-6">
            <Dato nombre="Correo">{usuario.email}</Dato>
            <Dato nombre="Rol">{textoDe(ROLES, usuario.rol)}</Dato>
          </dl>
          <FormDatos usuario={usuario} />
        </Seccion>
        <Seccion titulo="Cambiar la contraseña">
          <FormClave />
        </Seccion>
      </div>
    </>
  )
}

const esquemaDatos = z.object({ nombre: requerido(undefined, 100), apellido: opcional(100) })

function FormDatos({ usuario }: { usuario: Usuario }) {
  const { actualizar } = useSesion()
  const form = useFormulario({ esquema: esquemaDatos, inicial: { nombre: usuario.nombre, apellido: usuario.apellido } })
  const guardar = useCambio((d: object) => api.patch<Usuario>('/usuarios/me/', d), { rutas: ['/usuarios/'], exito: 'Datos guardados', alTerminar: actualizar, silenciarError: true })
  return (
    <Formulario form={form} boton="Guardar datos" alEnviar={(v) => guardar.mutateAsync(v)}>
      <Texto nombre="nombre" etiqueta="Nombre" autoComplete="given-name" />
      <Texto nombre="apellido" etiqueta="Apellido" autoComplete="family-name" />
    </Formulario>
  )
}

const VACIO = { password_actual: '', password_nueva: '', repetida: '' }
const esquemaClave = z
  .object({ password_actual: z.string().min(1, 'Escribe tu contraseña actual.'), password_nueva: clave, repetida: z.string() })
  .refine((v) => v.password_nueva === v.repetida, enCampo('repetida', 'Las contraseñas no coinciden.', { falta: true }))
  .refine((v) => v.password_nueva !== v.password_actual, enCampo('password_nueva', 'Elige una distinta de la actual.'))

function FormClave() {
  const form = useFormulario({ esquema: esquemaClave, inicial: VACIO })
  // Los tokens anteriores dejan de servir al cambiar la contraseña: se guardan los nuevos antes de pedir nada más.
  const cambiar = async (d: object) => {
    const t = await api.post<{ access?: string; refresh?: string }>('/usuarios/me/change-password/', d)
    if (t.access) tokens.guardar(t.access, t.refresh)
  }
  const guardar = useCambio(cambiar, { rutas: [], exito: 'Contraseña cambiada', alTerminar: () => form.reset(VACIO), silenciarError: true })
  return (
    <Formulario form={form} boton="Cambiar contraseña" alEnviar={({ repetida: _, ...v }) => guardar.mutateAsync(v)}>
      <Texto nombre="password_actual" etiqueta="Contraseña actual" type="password" autoComplete="current-password" ancho />
      <Texto nombre="password_nueva" etiqueta="Contraseña nueva" type="password" autoComplete="new-password" ancho ayuda="Al menos 8 caracteres." />
      <Texto nombre="repetida" etiqueta="Repite la contraseña nueva" type="password" autoComplete="new-password" ancho />
    </Formulario>
  )
}
