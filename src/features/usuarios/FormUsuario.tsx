import { z } from 'zod'
import { api } from '@/api/cliente'
import { ROLES } from '@/api/constantes'
import { duenoDelCorreo, useCambio, useEmpresas, useUsuarios } from '@/api/consultas'
import type { Usuario } from '@/api/tipos'
import { useSesion } from '@/app/sesion'
import { Dialogo } from '@/components/Dialogo'
import { Clave } from '@/components/Clave'
import { Casilla, Formulario, Lista, Texto, useFormulario } from '@/components/Formulario'
import { clave, claveOpcional, correo, enCampo, requerido } from '@/lib/validar'

const esquema = (nuevo: boolean, yaRegistrado: (correo: string) => string | undefined) =>
  z
    .object({
      email: correo(yaRegistrado),
      nombre: requerido(undefined, 100),
      apellido: requerido(undefined, 100),
      rol: z.string(),
      empresa: z.string(),
      password: nuevo ? clave : claveOpcional,
      is_active: z.boolean(),
    })
    .refine((v) => v.rol === 'SUPERADMIN' || v.empresa, enCampo('empresa', 'Este rol necesita una empresa.'))

const AYUDA_ROL: Record<string, string> = {
  SUPERADMIN: 'Uno de nosotros: ve y cambia todo.',
  ADMIN_EMPRESA: 'Ve su empresa, su certificado, sus secuencias y su consumo.',
  USUARIO_EMPRESA: 'Solo ve el panel, los catálogos y los logs de su empresa.',
}

interface Props {
  usuario?: Usuario
  /** Fija la empresa y el rol: alta de un administrador desde la ficha de una empresa. */
  empresa?: string
  alCerrar: () => void
}

export function FormUsuario({ usuario, empresa, alCerrar }: Props) {
  const { usuario: yo, actualizar } = useSesion()
  const superadmin = yo?.rol === 'SUPERADMIN'
  const propio = usuario?.id === yo?.id
  const empresas = useEmpresas()
  const usuarios = useUsuarios()
  const form = useFormulario({
    esquema: esquema(!usuario, (email) => duenoDelCorreo(usuarios.data, email, usuario?.id)),
    inicial: {
      email: usuario?.email ?? '',
      nombre: usuario?.nombre ?? '',
      apellido: usuario?.apellido ?? '',
      rol: usuario?.rol ?? 'ADMIN_EMPRESA',
      empresa: usuario?.empresa ?? empresa ?? '',
      password: '',
      is_active: usuario?.is_active ?? true,
    },
  })
  const guardar = useCambio((d: object) => (usuario ? api.patch(`/usuarios/${usuario.id}/`, d) : api.post('/usuarios/', d)), {
    rutas: ['/usuarios/'],
    exito: usuario ? 'Usuario actualizado' : 'Usuario creado',
    alTerminar: (r) => {
      // Si se editó a sí mismo, el menú muestra el nombre nuevo.
      if (propio) actualizar(r as Usuario)
      alCerrar()
    },
    silenciarError: true,
  })
  const rol = form.watch('rol')

  return (
    <Dialogo titulo={usuario ? 'Editar usuario' : empresa ? 'Nuevo administrador' : 'Nuevo usuario'} alCerrar={alCerrar}>
      <Formulario
        form={form}
        alCancelar={alCerrar}
        alEnviar={({ password, ...v }) =>
          // Solo el superadministrador puede cambiar el rol y la empresa.
          guardar.mutateAsync({ ...v, rol: superadmin ? v.rol : undefined, empresa: !superadmin ? undefined : v.rol === 'SUPERADMIN' ? null : v.empresa, ...(password && { password }) })
        }
      >
        <Texto nombre="nombre" etiqueta="Nombre" autoComplete="off" />
        <Texto nombre="apellido" etiqueta="Apellido" autoComplete="off" />
        <Texto nombre="email" etiqueta="Correo" type="email" autoComplete="off" ancho />
        {superadmin && !empresa && (
          <>
            <Lista nombre="rol" etiqueta="Rol" opciones={ROLES} ayuda={AYUDA_ROL[rol]} />
            {rol !== 'SUPERADMIN' && (
              <Lista nombre="empresa" consulta={empresas} etiqueta="Empresa" vacio="Elige una empresa" opciones={(empresas.data ?? []).map((e) => ({ valor: e.id, texto: e.razon_social }))} />
            )}
          </>
        )}
        <Clave visible etiqueta={usuario ? 'Contraseña nueva' : 'Contraseña inicial'} autoComplete="new-password" opcional={!!usuario} ayuda={usuario ? 'Vacía: sigue con la que tiene.' : 'Al menos 8 caracteres. Dásela a esa persona; después podrá cambiarla.'} />
        {usuario && !propio && (
          <div className="sm:col-span-2">
            <Casilla nombre="is_active" etiqueta="Puede entrar" ayuda="Si lo desactivas, conserva sus datos pero no puede iniciar sesión." />
          </div>
        )}
      </Formulario>
    </Dialogo>
  )
}
