/** Formas de respuesta de DerejFactAPI (rama development, docs/integracion.md). */
export type Rol = 'SUPERADMIN' | 'ADMIN_EMPRESA' | 'USUARIO_EMPRESA'

export interface EmpresaMini { id: string; razon_social: string; rnc: string }

export interface Empresa {
  id: string
  rnc: string
  razon_social: string
  nombre_comercial: string
  ambiente: string
  estado: string
  activa: boolean
  creado_at: string
}
export interface EmpresaDetalle extends Empresa {
  certificado_vence_at: string | null
  certificado_vence_pronto: boolean
  /** La API los guarda pero todavía no los devuelve. */
  direccion?: string
  correo?: string
  telefono?: string | null
}

export interface Usuario {
  id: string
  email: string
  nombre: string
  apellido: string
  rol: Rol
  empresa: string | null
  empresa_detalle: EmpresaMini | null
  is_active: boolean
  creado_at: string
  ultimo_login_ip?: string | null
  bloqueado_hasta?: string | null
}

export interface Plan {
  id: string
  nombre: string
  descripcion: string
  limite_comprobantes: number
  precio_mensual: string | null
  precio_anual: string | null
  ciclo_disponible: string
  dias_gracia: number
  tipos_ecf_permitidos: number[] | null
  activo: boolean
  orden: number
}

export interface Suscripcion {
  id: string
  empresa: string
  plan: string
  ciclo: string
  estado: string
  fecha_inicio: string
  fecha_renovacion: string
  fecha_corte: number | null
  precio_pagado: string | null
  dias_gracia: number
  esta_activa: boolean
}

export interface Paquete {
  id: string
  empresa: string
  suscripcion: string | null
  plan: string | null
  total_comprobantes: number
  comprobantes_usados: number
  comprobantes_restantes: number
  estado: string
  origen: string
  fecha_compra: string
  fecha_vencimiento: string | null
}

export interface ApiKey {
  id: string
  empresa: string
  empresa_detalle: EmpresaMini
  nombre: string
  prefix: string
  scopes: string[]
  allowed_ips: string[]
  rate_limit_cantidad: number
  rate_limit_ventana: string
  activa: boolean
  expira_at: string | null
  revocado_at: string | null
  revocado_motivo: string
  ultimo_uso_at: string | null
  ultimo_uso_ip: string | null
  creado_at: string
  /** Solo viene al crear o rotar. */
  token?: string
}

/** A quien le factura una empresa. En la API es la app `clientes`. */
export interface Comprador {
  id: string
  rnc_cedula: string
  razon_social: string
  direccion: string
  email: string
  telefono: string
  creado_at: string
  /** Todavía no lo devuelve la API; se muestra en cuanto llegue. */
  empresa?: string
}

export interface Secuencial {
  id: string
  empresa: string
  tipo_ecf: number
  ultimo_numero: number
  minimo_asignado: number
  maximo_asignado: number
  fecha_vencimiento_secuencia: string | null
  bloqueado: boolean
  motivo_bloqueo: string
  /** Con fecha, el rango ya se reemplazó por otro y queda como historial. */
  cerrado_at?: string | null
  proximo_encf: string | null
  porcentaje_uso: number
  casi_agotado: boolean
}

export interface Pago {
  id: string
  empresa: string
  empresa_nombre: string
  suscripcion: string
  plan: string
  plan_nombre: string
  monto: string
  moneda: string
  tipo_pago?: string
  metodo_pago: string
  referencia: string
  fecha_pago: string
  observaciones: string
  estado: string
  creado_at: string
}

export interface HistorialPago {
  id: string
  empresa: string
  empresa_nombre: string
  empresa_rnc: string
  plan_nombre: string
  pago: string
  periodo_mes: number
  periodo_ano: number
  monto_pagado: string
  comprobantes_asignados: number
  creado_at: string
}

export interface Comprobante {
  id: string
  empresa: string
  tipo_ecf: number
  encf: string
  rnc_emisor: string
  rnc_comprador: string
  cedula_comprador: string
  razon_social_comprador: string
  fecha_emision: string
  monto_gravado: string
  monto_exento: string
  monto_itbis: string
  monto_total: string
  estado: string
  estado_dgii: string
  ambiente: string
  track_id_dgii: string
  intentos_envio: number
  ncf_modificado: string
  observaciones: string
  creado_at: string
  detalles?: {
    numero_linea: number
    nombre_item: string
    cantidad: string
    precio_unitario_item: string
    descuento_monto: string
    monto_item: string
  }[]
}

export interface LogDgii {
  id: string
  empresa: string
  empresa_rnc: string
  comprobante: string | null
  comprobante_encf: string | null
  tipo_operacion: string
  ambiente: string
  endpoint: string
  http_status: number | null
  /** Vacío en las operaciones que no preguntan por un comprobante. */
  estado_respuesta: string
  codigo_dgii: string
  mensaje_dgii: string
  respuesta_raw: { mensajes?: Record<string, string>[]; [campo: string]: unknown } | null
  exitoso: boolean
  codigo_error: string
  mensaje: string
  duracion_ms: number | null
  creado_at: string
}

export interface Pagina<T> { count: number; next: string | null; previous: string | null; results: T[] }

export interface Webhook {
  id: string
  empresa: string
  nombre: string
  url: string
  eventos: string[]
  estado: string
  activo: boolean
  ultimo_intento_at: string | null
  ultimo_http_status: number | null
  /** Solo viene al crear. */
  secret?: string
}

export interface WebhookEntrega {
  id: string
  evento: string
  estado: string
  intentos: number
  ultimo_http_status?: number | null
  error_mensaje?: string
  creado_at: string
}

/** Un e-CF que otro contribuyente envió a la empresa. */
export interface Recibido {
  id: string
  encf: string
  tipo_ecf: number
  rnc_emisor: string
  razon_social_emisor: string
  fecha_emision: string
  monto_total: string
  recibido_at: string
  firmante_verificado: boolean
  fecha_limite: string | null
  respuesta: string
}

export interface Respuesta {
  estado: string
  motivo: string
  respondida_at: string
  dgii: string
  emisor: string
}

/** Lo que respondió un comprador sobre un comprobante emitido. */
export interface Aprobacion {
  id: string
  comprobante_id: string
  encf: string
  estado: string
  motivo: string
  rnc_comprador: string
  fecha_hora_aprobacion: string
  recibida_at: string
  firmante_verificado: boolean
  contradictoria: boolean
}
