import { useState } from 'react'
import { Link } from 'react-router'
import { z } from 'zod'
import { api } from '@/api/cliente'
import { Nota } from '@/components/basicos'
import { Formulario, Texto, useFormulario } from '@/components/Formulario'
import { correo } from '@/lib/validar'
import { Portada } from './Portada'

const esquema = z.object({ email: correo() })

export function Recuperar() {
  const [enviado, setEnviado] = useState(false)
  const form = useFormulario({ esquema, inicial: { email: '' } })
  return (
    <Portada titulo="Recupera tu acceso" texto="Te enviaremos un enlace para elegir otra contraseña.">
      {enviado ? (
        <Nota tono="ok" titulo="Revisa tu correo">Si la cuenta existe, recibirás un enlace que vence en 1 hora y sirve una sola vez.</Nota>
      ) : (
        <Formulario
          form={form}
          boton="Enviar enlace"
          botonAncho
          alEnviar={async (v) => {
            await api.publico('/auth/recover-password/', v)
            setEnviado(true)
          }}
        >
          <Texto nombre="email" etiqueta="Correo" type="email" autoComplete="username" ancho />
        </Formulario>
      )}
      <Link to="/login" className="mt-6 inline-block font-semibold text-marca underline">Volver a entrar</Link>
    </Portada>
  )
}
