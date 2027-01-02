import { useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, ApiError, cuandoCaduque, tokens } from '@/api/cliente'
import type { Usuario } from '@/api/tipos'
import { ROLES_ADMITIDOS } from './permisos'

interface Sesion {
  /** undefined: comprobando la sesión guardada. null: sin sesión. */
  usuario: Usuario | null | undefined
  aviso: string
  /** La API no respondió al comprobar la sesión guardada, que sigue siendo válida. */
  fallo: Error | null
  reintentar: () => void
  entrar: (email: string, password: string) => Promise<void>
  salir: (aviso?: string) => void
  actualizar: (usuario: Usuario) => void
}
const Contexto = createContext<Sesion | null>(null)

export const useSesion = () => {
  const s = useContext(Contexto)
  if (!s) throw new Error('Falta <ProveedorSesion>')
  return s
}

async function cargarUsuario(): Promise<Usuario> {
  const usuario = await api.get<Usuario>('/usuarios/me/')
  if (!ROLES_ADMITIDOS.includes(usuario.rol)) {
    tokens.borrar()
    throw new ApiError(403, 'Tu usuario no tiene acceso a este panel. Pide acceso al administrador de tu empresa.')
  }
  return usuario
}

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null | undefined>(() => (tokens.acceso() ? undefined : null))
  const [aviso, setAviso] = useState('')
  const [fallo, setFallo] = useState<Error | null>(null)
  const [intento, setIntento] = useState(0)
  const reintentar = useCallback(() => {
    setFallo(null)
    setIntento((n) => n + 1)
  }, [])
  const consultas = useQueryClient()

  const salir = useCallback(
    (motivo = '') => {
      // Se avisa a la API para que el token deje de servir; si falla, se sale igual.
      const refresh = tokens.refresco()
      if (refresh) void api.publico('/auth/logout/', { refresh }).catch(() => {})
      tokens.borrar()
      consultas.clear()
      setAviso(motivo)
      setUsuario(null)
    },
    [consultas],
  )

  useEffect(() => {
    cuandoCaduque(() => salir('Tu sesión terminó. Vuelve a entrar.'))
    if (!tokens.acceso()) return
    let vigente = true
    cargarUsuario().then(
      (u) => vigente && setUsuario(u),
      (e: Error) => {
        if (!vigente) return
        // Un fallo de red o del servidor no cierra la sesión: se ofrece volver a intentarlo.
        if (tokens.acceso() && !(e instanceof ApiError && [401, 403].includes(e.estado))) return setFallo(e)
        setAviso(e.message)
        setUsuario(null)
      },
    )
    return () => {
      vigente = false
    }
  }, [salir, intento])

  const entrar = useCallback(async (email: string, password: string) => {
    const t = await api.publico<{ access: string; refresh: string }>('/auth/login/', { email, password })
    tokens.guardar(t.access, t.refresh)
    const u = await cargarUsuario()
    setAviso('')
    setUsuario(u)
  }, [])

  const valor = useMemo(() => ({ usuario, aviso, fallo, reintentar, entrar, salir, actualizar: setUsuario }), [usuario, aviso, fallo, reintentar, entrar, salir])
  return <Contexto value={valor}>{children}</Contexto>
}
