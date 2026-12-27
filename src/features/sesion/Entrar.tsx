import { Clave } from '@/components/Clave'
import { Link, Navigate, useLocation } from 'react-router'
import { z } from 'zod'
import { ApiError } from '@/api/cliente'
import { useSesion } from '@/app/sesion'
import { Nota } from '@/components/basicos'
import { Formulario, Texto, useFormulario } from '@/components/Formulario'
import { correo, requerido } from '@/lib/validar'
import { Portada } from './Portada'

const esquema = z.object({ email: correo(), password: requerido('Escribe tu contraseña.') })
const demo = import.meta.env.MODE === 'demo'

export function Entrar() {
  const { usuario, aviso, entrar } = useSesion()
  const desde = (useLocation().state as { desde?: string } | null)?.desde ?? '/'
  const form = useFormulario({ esquema, inicial: demo ? { email: 'demo@derejfact.com', password: 'demostracion' } : { email: '', password: '' } })
  if (usuario) return <Navigate to={desde} replace />

  return (
    <Portada titulo="Entra al panel" texto="Para administradores de DerejFact y de las empresas que facturan con él.">
      {aviso && <div className="mb-5"><Nota tono="aviso">{aviso}</Nota></div>}
      <Formulario
        form={form}
        boton="Entrar"
        botonAncho
        alEnviar={async ({ email, password }) => {
          try {
            await entrar(email, password)
          } catch (e) {
            throw e instanceof ApiError && e.estado === 401 ? new Error('El correo o la contraseña no son correctos.') : e
          }
        }}
      >
        <Texto nombre="email" etiqueta="Correo" type="email" autoComplete="username" ancho />
        <Clave etiqueta="Contraseña" autoComplete="current-password" />
      </Formulario>
      <Link to="/recuperar" className="mt-6 inline-block font-semibold text-marca underline">Olvidé mi contraseña</Link>
    </Portada>
  )
}
