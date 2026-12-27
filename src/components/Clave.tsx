import { Eye, EyeOff } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Texto } from './Formulario'
import { InputGroupButton } from './ui/input-group'

interface Props {
  /** Nombre del campo en el formulario; por defecto, «password». */
  nombre?: string
  etiqueta: string
  autoComplete: string
  ayuda?: ReactNode
  opcional?: boolean
  /** Empieza a la vista: para la contraseña que se crea a otra persona, y así no hay que repetirla. */
  visible?: boolean
}

/** Contraseña con un botón para verla u ocultarla. */
export function Clave({ visible = false, ...campo }: Props) {
  const [ver, setVer] = useState(visible)
  return (
    <Texto
      nombre="password"
      type={ver ? 'text' : 'password'}
      ancho
      spellCheck={false}
      autoCapitalize="none"
      {...campo}
      accion={
        <InputGroupButton size="icon-sm" onClick={() => setVer(!ver)} aria-label={ver ? 'Ocultar la contraseña' : 'Mostrar la contraseña'}>
          {ver ? <EyeOff /> : <Eye />}
        </InputGroupButton>
      }
    />
  )
}
