import type { Rol } from '@/api/tipos'

/** Quién puede entrar al panel. */
export const ROLES_ADMITIDOS: Rol[] = ['SUPERADMIN', 'ADMIN_EMPRESA', 'USUARIO_EMPRESA']

/** Pantallas del administrador de una empresa. La API solo le entrega lo de su empresa. */
const DE_EMPRESA = ['/', '/usuarios', '/compradores', '/comprobantes', '/secuenciales', '/logs-dgii', '/catalogos', '/planes', '/paquetes', '/perfil']

/** Pantallas del usuario común de una empresa. */
const DE_USUARIO = ['/', '/compradores', '/logs-dgii', '/catalogos', '/perfil']

/** Ocultar una pantalla es comodidad: quien de verdad niega el acceso es la API. */
export const puedeVer = (rol: Rol, ruta: string) => rol === 'SUPERADMIN' || (rol === 'ADMIN_EMPRESA' ? DE_EMPRESA : DE_USUARIO).includes(ruta.replace(/(.)\/+$/, '$1').toLowerCase())
