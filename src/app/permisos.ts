import type { Rol } from '@/api/tipos'

/** Quién puede entrar al panel. USUARIO_EMPRESA todavía no. */
export const ROLES_ADMITIDOS: Rol[] = ['SUPERADMIN', 'ADMIN_EMPRESA']

/** Pantallas del administrador de una empresa. La API solo le entrega lo de su empresa. */
const DE_EMPRESA = ['/', '/usuarios', '/compradores', '/comprobantes', '/secuenciales', '/logs-dgii', '/catalogos', '/planes', '/paquetes', '/perfil']

/** Ocultar una pantalla es comodidad: quien de verdad niega el acceso es la API. */
export const puedeVer = (rol: Rol, ruta: string) => rol === 'SUPERADMIN' || DE_EMPRESA.includes(ruta.replace(/(.)\/+$/, '$1').toLowerCase())
