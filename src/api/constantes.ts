/** Valores que acepta la API. Se definen solo aquí, copiados de los modelos de Django. */
import type { LogDgii } from './tipos'

export type Tono = 'ok' | 'aviso' | 'mal' | 'marca' | 'neutro'
export interface Opcion { valor: string; texto: string; tono?: Tono }

export const ROLES: Opcion[] = [
  { valor: 'SUPERADMIN', texto: 'Superadministrador', tono: 'marca' },
  { valor: 'ADMIN_EMPRESA', texto: 'Administrador de empresa', tono: 'neutro' },
  { valor: 'USUARIO_EMPRESA', texto: 'Usuario de empresa', tono: 'neutro' },
]
export const ESTADOS_EMPRESA: Opcion[] = [
  { valor: 'PENDIENTE_CERTIFICADO', texto: 'Pendiente de certificado', tono: 'aviso' },
  { valor: 'ACTIVA', texto: 'Activa', tono: 'ok' },
  { valor: 'SUSPENDIDA', texto: 'Suspendida', tono: 'mal' },
  { valor: 'CANCELADA', texto: 'Cancelada', tono: 'neutro' },
]
export const ESTADOS_SUSCRIPCION: Opcion[] = [
  { valor: 'ACTIVA', texto: 'Activa', tono: 'ok' },
  { valor: 'VENCIDA', texto: 'Vencida', tono: 'aviso' },
  { valor: 'SUSPENDIDA', texto: 'Suspendida', tono: 'mal' },
  { valor: 'CANCELADA', texto: 'Cancelada', tono: 'neutro' },
]
export const CICLOS: Opcion[] = [
  { valor: 'MENSUAL', texto: 'Mensual' },
  { valor: 'ANUAL', texto: 'Anual' },
]
export const CICLOS_PLAN: Opcion[] = [
  { valor: 'AMBOS', texto: 'Mensual y anual' },
  { valor: 'MENSUAL', texto: 'Solo mensual' },
  { valor: 'ANUAL', texto: 'Solo anual' },
]
export const ESTADOS_PAQUETE: Opcion[] = [
  { valor: 'ACTIVO', texto: 'Activo', tono: 'ok' },
  { valor: 'AGOTADO', texto: 'Agotado', tono: 'mal' },
  { valor: 'VENCIDO', texto: 'Vencido', tono: 'aviso' },
  { valor: 'CANCELADO', texto: 'Cancelado', tono: 'neutro' },
]
export const ORIGENES_PAQUETE: Opcion[] = [
  { valor: 'SUSCRIPCION', texto: 'Su plan' },
  { valor: 'COMPRA_ADICIONAL', texto: 'Extra' },
  { valor: 'REPOSICION', texto: 'Reposición' },
]
export const ESTADOS_PAGO: Opcion[] = [
  { valor: 'PENDIENTE', texto: 'Pendiente', tono: 'aviso' },
  { valor: 'CONFIRMADO', texto: 'Confirmado', tono: 'ok' },
  { valor: 'RECHAZADO', texto: 'Rechazado', tono: 'mal' },
]
export const METODOS_PAGO: Opcion[] = [
  { valor: 'TRANSFERENCIA', texto: 'Transferencia bancaria' },
  { valor: 'DEPOSITO', texto: 'Depósito' },
  { valor: 'EFECTIVO', texto: 'Efectivo' },
  { valor: 'CHEQUE', texto: 'Cheque' },
  { valor: 'OTRO', texto: 'Otro' },
]
export const TIPOS_PAGO: Opcion[] = [
  { valor: 'RENOVACION', texto: 'Renovar su plan' },
  { valor: 'ADICIONAL', texto: 'Comprar comprobantes extra' },
]
/** Cuánto puede hacer una clave: lo normal, o elegir cada permiso. */
export const USOS_KEY: Opcion[] = [
  { valor: 'POS', texto: 'Punto de venta (recomendado)' },
  { valor: 'OTRO', texto: 'Elegir los permisos uno a uno' },
]
export const VENTANAS: Opcion[] = [
  { valor: 'MINUTE', texto: 'por minuto' },
  { valor: 'HOUR', texto: 'por hora' },
  { valor: 'DAY', texto: 'por día' },
]
export const ESTADOS_DGII: Opcion[] = [
  { valor: 'SIN_ENVIAR', texto: 'Sin enviar', tono: 'neutro' },
  { valor: 'ENVIADO', texto: 'Enviado', tono: 'marca' },
  { valor: 'EN_PROCESO', texto: 'En proceso', tono: 'marca' },
  { valor: 'ACEPTADO', texto: 'Aceptado', tono: 'ok' },
  { valor: 'ACEPTADO_CONDICIONAL', texto: 'Aceptado condicional', tono: 'ok' },
  { valor: 'RECHAZADO', texto: 'Rechazado', tono: 'mal' },
  { valor: 'NO_ENCONTRADO', texto: 'No encontrado', tono: 'aviso' },
  { valor: 'INCIERTO', texto: 'Incierto', tono: 'aviso' },
  { valor: 'ERROR_RED', texto: 'Error de red', tono: 'mal' },
  { valor: 'CONTINGENCIA', texto: 'Contingencia', tono: 'aviso' },
]
export const ESTADOS_COMPROBANTE: Opcion[] = [
  { valor: 'BORRADOR', texto: 'Borrador', tono: 'neutro' },
  { valor: 'PENDIENTE', texto: 'Pendiente', tono: 'aviso' },
  { valor: 'EMITIDO', texto: 'Emitido', tono: 'marca' },
  { valor: 'ACEPTADO', texto: 'Aceptado', tono: 'ok' },
  { valor: 'RECHAZADO', texto: 'Rechazado', tono: 'mal' },
  { valor: 'ANULADO', texto: 'Anulado', tono: 'neutro' },
  { valor: 'ERROR', texto: 'Error', tono: 'mal' },
  { valor: 'CONTINGENCIA', texto: 'Contingencia', tono: 'aviso' },
  { valor: 'SECUENCIA_VENCIDA', texto: 'Secuencia vencida', tono: 'mal' },
]
export const TIPOS_ECF: Opcion[] = [
  { valor: '31', texto: '31 · Factura de Crédito Fiscal' },
  { valor: '32', texto: '32 · Factura de Consumo' },
  { valor: '33', texto: '33 · Nota de Débito' },
  { valor: '34', texto: '34 · Nota de Crédito' },
  { valor: '41', texto: '41 · Comprobante de Compras' },
  { valor: '43', texto: '43 · Gastos Menores' },
  { valor: '44', texto: '44 · Regímenes Especiales' },
  { valor: '45', texto: '45 · Gubernamental' },
  { valor: '46', texto: '46 · Exportación' },
  { valor: '47', texto: '47 · Pagos al Exterior' },
]
/** Los únicos tipos que la API sabe emitir hoy (`TIPOS_SOPORTADOS` en core/constants.py). */
const TIPOS_ADMITIDOS = ['31', '32', '33', '34', '41']
/** Sus secuencias llevan fecha de vencimiento obligatoria. */
export const TIPOS_CON_VENCIMIENTO = ['31', '33', '41']
/** Tipos que se ofrecen en los formularios, más los que el registro ya tuviera guardados. */
export const tiposParaElegir = (guardados: number[] = []) => TIPOS_ECF.filter((t) => TIPOS_ADMITIDOS.includes(t.valor) || guardados.includes(Number(t.valor)))

export const OPERACIONES_DGII: Opcion[] = [
  { valor: 'ENVIO_ECF', texto: 'Envío de factura' },
  { valor: 'CONSULTA_ESTADO', texto: 'Consulta de resultado' },
  { valor: 'OBTENER_SEMILLA', texto: 'Pedir semilla' },
  { valor: 'AUTENTICACION', texto: 'Autenticación' },
  { valor: 'APROBACION_COMERCIAL', texto: 'Aprobación comercial' },
  { valor: 'ENTREGA_COMPRADOR', texto: 'Entrega al comprador' },
  { valor: 'ANULACION', texto: 'Anulación' },
]
export const ESTADOS_LOG: Opcion[] = [
  { valor: 'RECHAZADO', texto: 'Rechazado', tono: 'mal' },
  { valor: 'ACEPTADO', texto: 'Aceptado', tono: 'ok' },
  { valor: 'ACEPTADO_CONDICIONAL', texto: 'Aceptado condicional', tono: 'ok' },
  { valor: 'ENVIADO', texto: 'Enviado', tono: 'marca' },
  { valor: 'EN_PROCESO', texto: 'En proceso', tono: 'marca' },
  { valor: 'PENDIENTE', texto: 'Pendiente', tono: 'aviso' },
  { valor: 'NO_ENCONTRADO', texto: 'No encontrado', tono: 'aviso' },
  { valor: 'TIMEOUT', texto: 'Sin respuesta a tiempo', tono: 'mal' },
  { valor: 'ERROR_RED', texto: 'Error de red', tono: 'mal' },
]

/**
 * Los permisos que admite la API, con las etiquetas del apartado 4.2 de `docs/integracion.md`:
 * `permisos-api-key.test.ts` falla si dejan de coincidir. `pos` marca los del punto de venta.
 */
export const PERMISOS: { valor: string; texto: string; ayuda: string; pos: boolean }[] = [
  { valor: 'comprobantes:crear', texto: 'Crear comprobantes', ayuda: 'Asigna el e-NCF y consume cuota', pos: true },
  { valor: 'comprobantes:consultar', texto: 'Consultar comprobantes', ayuda: 'Ver las facturas y su estado', pos: true },
  { valor: 'comprobantes:modificar', texto: 'Modificar comprobantes en borrador', ayuda: 'Corregir una factura antes de emitirla', pos: false },
  { valor: 'comprobantes:eliminar', texto: 'Eliminar comprobantes', ayuda: 'Hoy solo sirve para borrar compradores: los comprobantes no se borran', pos: false },
  { valor: 'comprobantes:anular', texto: 'Anular comprobantes', ayuda: 'Todavía no hay ninguna ruta de anulación', pos: false },
  { valor: 'comprobantes:emitir', texto: 'Emitir comprobantes', ayuda: 'Sin este permiso no se envía ninguna factura a la DGII', pos: true },
  { valor: 'comprobantes:reintentar', texto: 'Reintentar envíos a DGII', ayuda: 'Después de un error de red', pos: true },
  { valor: 'comprobantes:consultar-dgii', texto: 'Consultar estado en DGII', ayuda: 'Pide el veredicto de un envío', pos: true },
  { valor: 'secuenciales:consultar', texto: 'Consultar secuenciales', ayuda: 'Rangos y próximo e-NCF', pos: true },
  { valor: 'empresa:onboarding', texto: 'Onboarding de secuencias', ayuda: 'Alta de rangos e-NCF desde el punto de venta', pos: true },
  { valor: 'empresa:certificado', texto: 'Cargar certificado digital', ayuda: 'Subir el .p12 de su empresa desde el punto de venta', pos: false },
  { valor: 'webhooks:consultar', texto: 'Consultar webhooks', ayuda: 'Avisos y su historial de entregas', pos: false },
  { valor: 'webhooks:gestionar', texto: 'Gestionar webhooks', ayuda: 'Crear, cambiar y borrar avisos', pos: false },
  { valor: 'recepcion:consultar', texto: 'Consultar e-CF recibidos', ayuda: 'Las facturas que le envían sus proveedores', pos: false },
  { valor: 'recepcion:responder', texto: 'Aprobar o rechazar e-CF recibidos', ayuda: 'La respuesta se envía a la DGII y no se puede cambiar', pos: false },
]

/**
 * Resultado de un registro de la DGII. Un envío recibido guarda el TrackId pero deja
 * `estado_respuesta` vacío y `exitoso` en falso hasta que se consulta: no es un fallo.
 */
export const resultadoLog = (l: Pick<LogDgii, 'estado_respuesta' | 'tipo_operacion' | 'codigo_dgii'>) =>
  l.estado_respuesta || (l.tipo_operacion === 'ENVIO_ECF' && l.codigo_dgii ? 'ENVIADO' : '')

export const textoDe = (opciones: Opcion[], valor?: string | number | null) =>
  valor == null || valor === '' ? '—' : (opciones.find((o) => o.valor === String(valor))?.texto ?? String(valor))

/** Nuestra respuesta a un e-CF que otro envió a la empresa. */
export const ESTADOS_RESPUESTA: Opcion[] = [
  { valor: 'sin_responder', texto: 'Sin responder', tono: 'aviso' },
  { valor: 'en_envio', texto: 'Enviándose', tono: 'marca' },
  { valor: 'enviada', texto: 'Enviada', tono: 'ok' },
  { valor: 'incierta', texto: 'Incierta', tono: 'aviso' },
  { valor: 'rechazada_por_dgii', texto: 'Rechazada por la DGII', tono: 'mal' },
  { valor: 'vencida', texto: 'Plazo vencido', tono: 'neutro' },
  { valor: 'no_admite', texto: 'No lleva respuesta', tono: 'neutro' },
]
/** Lo que respondió un comprador sobre un comprobante de la empresa. */
export const ESTADOS_APROBACION: Opcion[] = [
  { valor: 'aceptado', texto: 'Aprobado', tono: 'ok' },
  { valor: 'rechazado', texto: 'Rechazado', tono: 'mal' },
]
/** Eventos que la API envía hoy. Admite tres más (anulado, paquete agotado, certificado por vencer) que todavía no manda. */
export const EVENTOS_WEBHOOK: Opcion[] = [
  { valor: 'comprobante.aceptado', texto: 'Comprobante aceptado' },
  { valor: 'comprobante.rechazado', texto: 'Comprobante rechazado' },
  { valor: 'comprobante.entregado', texto: 'Entregado al comprador' },
  { valor: 'comprobante.entrega_fallida', texto: 'No se pudo entregar al comprador' },
  { valor: 'ecf.recibido', texto: 'e-CF recibido' },
  { valor: 'aprobacion_comercial.recibida', texto: 'Respuesta de un comprador' },
  { valor: 'aprobacion_comercial.plazo_por_vencer', texto: 'Plazo para responder por vencer' },
  { valor: 'aprobacion_comercial.enviada', texto: 'Respuesta enviada a la DGII' },
  { valor: 'aprobacion_comercial.no_enviada', texto: 'Respuesta sin enviar' },
  { valor: 'certificado.requerido', texto: 'Falta un certificado para recibir' },
]

/** «Enviado» lo deduce el panel (`resultadoLog`): la API no lo guarda, así que no se puede filtrar por él. */
export const FILTRO_RESULTADO_LOG = ESTADOS_LOG.filter((o) => o.valor !== 'ENVIADO')
