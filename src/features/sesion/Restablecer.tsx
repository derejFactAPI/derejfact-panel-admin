import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { z } from 'zod'
import { api } from '@/api/cliente'
import { Nota } from '@/components/basicos'
import { Formulario, Texto, useFormulario } from '@/components/Formulario'
import { clave, enCampo } from '@/lib/validar'
import { Portada } from './Portada'

const esquema = z
  .object({ nueva: clave, repetida: z.string() })
  .refine((v) => v.nueva === v.repetida, enCampo('repetida', 'Las contraseñas no coinciden.', { falta: true }))

/** Página a la que lleva el correo de recuperación: /reset-password?uid=…&token=… */
export function Restablecer() {
  const [q] = useSearchParams()
  const [listo, setListo] = useState(false)
  const form = useFormulario({ esquema, inicial: { nueva: '', repetida: '' } })
  const uid = q.get('uid')
  const token = q.get('token')
  return (
    <Portada titulo="Elige otra contraseña" texto="Usa al menos 8 caracteres y evita contraseñas comunes.">
      {listo ? (
        <Nota tono="ok" titulo="Contraseña cambiada">Ya puedes entrar con la nueva.</Nota>
      ) : !uid || !token ? (
        <Nota tono="mal" titulo="El enlace está incompleto">Abre el enlace del correo tal como llegó o pide uno nuevo.</Nota>
      ) : (
        <Formulario
          form={form}
          boton="Guardar contraseña"
          botonAncho
          alEnviar={async (v) => {
            await api.publico('/auth/reset-password/', { uid, token, new_password: v.nueva })
            setListo(true)
          }}
        >
          <Texto nombre="nueva" etiqueta="Contraseña nueva" type="password" autoComplete="new-password" ancho />
          <Texto nombre="repetida" etiqueta="Repite la contraseña" type="password" autoComplete="new-password" ancho />
        </Formulario>
      )}
      <div className="mt-6 flex gap-5 font-semibold text-marca underline">
        <Link to="/login">Entrar</Link>
        {!listo && <Link to="/recuperar">Pedir otro enlace</Link>}
      </div>
    </Portada>
  )
}
