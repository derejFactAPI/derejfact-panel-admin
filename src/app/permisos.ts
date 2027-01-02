import type { Rol } from '@/api/tipos'

/** Quién puede entrar al panel. */
export const ROLES_ADMITIDOS: Rol[] = ['SUPERADMIN', 'ADMIN_EMPRESA', 'USUARIO_EMPRESA']

/** Pantallas del administrador de una empresa. La API solo le entrega lo de su empresa. */
const DE_EMPRESA = ['/', '/comprobantes', '/atascados', '/recibidos', '/aprobaciones', '/secuenciales', '/logs-dgii', '/catalogos', '/paquetes', '/pagos', '/perfil']

/** La API responde 403 al superadministrador en estas: son cosa de cada empresa. */
const SOLO_EMPRESA = ['/atascados', '/recibidos', '/aprobaciones']

/** Pantallas del usuario común de una empresa. */
const DE_USUARIO = ['/', '/logs-dgii', '/catalogos', '/perfil']

/** Ocultar una pantalla es comodidad: quien de verdad niega el acceso es la API. */
export const puedeVer = (rol: Rol, ruta: string) => {
  const limpia = ruta.replace(/(.)\/+$/, '$1').toLowerCase()
  if (rol === 'SUPERADMIN') return !SOLO_EMPRESA.includes(limpia)
  return (rol === 'ADMIN_EMPRESA' ? DE_EMPRESA : DE_USUARIO).includes(limpia)
}
