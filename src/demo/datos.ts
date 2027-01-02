/** Datos inventados para la demostración. Las fechas se calculan desde hoy. */
const DIA = 86_400_000
const hace = (dias: number, hora = 10) => {
  const d = new Date(Date.now() - dias * DIA)
  d.setHours(hora, (dias * 7) % 60, 0, 0)
  return d.toISOString()
}
const dia = (dias: number) => hace(dias).slice(0, 10)
let n = 0
export const uuid = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`
export type Fila = Record<string, unknown> & { id?: string }

const NOMBRES: [string, string, string][] = [
  ['Ferretería Ejemplo del Norte', '130000001', 'ACTIVA'],
  ['Colmado La Muestra', '130000002', 'ACTIVA'],
  ['Farmacia Prueba Central', '130000003', 'ACTIVA'],
  ['Restaurante El Ensayo', '130000004', 'ACTIVA'],
  ['Repuestos Ficticios', '130000005', 'PENDIENTE_CERTIFICADO'],
  ['Tienda Modelo', '130000006', 'ACTIVA'],
  ['Panadería de Ejemplo', '130000007', 'SUSPENDIDA'],
  ['Clínica Dental Demo', '130000008', 'PENDIENTE_CERTIFICADO'],
  ['Transporte Imaginario', '130000009', 'ACTIVA'],
]

export function crearDatos() {
  const planes: Fila[] = (
    [['Básico', 100, '950.00', '9500.00'], ['Negocio', 500, '2450.00', '24500.00'], ['Empresarial', 2000, '6900.00', '69000.00']] as const
  ).map(([nombre, limite, mes, ano], orden) => ({
    id: uuid(), nombre, descripcion: '', limite_comprobantes: limite, precio_mensual: mes, precio_anual: ano, ciclo_disponible: 'AMBOS', dias_gracia: 5, tipos_ecf_permitidos: orden ? null : [31, 32, 34], activo: true, orden,
  }))
  const empresas: Fila[] = NOMBRES.map(([razon_social, rnc, estado], i) => ({
    id: uuid(), rnc, razon_social, nombre_comercial: '', ambiente: 'TesteCF', estado, activa: estado !== 'SUSPENDIDA', creado_at: hace(8 + i * 23), certificado_vence_at: estado === 'PENDIENTE_CERTIFICADO' ? null : hace(i === 1 ? -12 : -240), certificado_vence_pronto: i === 1,
  }))
  const planDe = (i: number) => planes[[1, 0, 2, 1, 0, 0, 0, 1, 1][i]!]!
  const conPlan = empresas.map((e, i) => ({ e, i })).filter(({ i }) => i !== 4)
  const suscripciones: Fila[] = conPlan.map(({ e, i }) => ({
    id: uuid(), empresa: e.id, plan: planDe(i).id, ciclo: i === 2 ? 'ANUAL' : 'MENSUAL', estado: i === 6 ? 'SUSPENDIDA' : 'ACTIVA', fecha_inicio: dia(20 + i), fecha_renovacion: dia(i - 10), fecha_corte: null, precio_pagado: i === 2 ? planDe(i).precio_anual : planDe(i).precio_mensual, dias_gracia: 5, esta_activa: i !== 6,
  }))
  const paquetes: Fila[] = conPlan.filter(({ i }) => i !== 7).map(({ e, i }) => {
    const total = Number(planDe(i).limite_comprobantes)
    const usados = Math.round(total * [0.62, 0.94, 0.31, 0.48, 0, 0.2, 1, 0, 0.71][i]!)
    return { id: uuid(), empresa: e.id, suscripcion: suscripciones.find((s) => s.empresa === e.id)!.id, plan: planDe(i).id, total_comprobantes: total, comprobantes_usados: usados, comprobantes_restantes: total - usados, estado: usados === total ? 'AGOTADO' : 'ACTIVO', origen: 'SUSCRIPCION', fecha_compra: hace(20 + i), fecha_vencimiento: hace(i - 10) }
  })
  const mini = (e: Fila) => ({ id: e.id, razon_social: e.razon_social, rnc: e.rnc })
  const usuarios: Fila[] = [
    { id: uuid(), email: 'demo@derejfact.com', nombre: 'Demo', apellido: 'DerejFact', rol: 'SUPERADMIN', empresa: null, empresa_detalle: null, is_active: true, creado_at: hace(300) },
    ...empresas.slice(0, 7).map((e, i) => ({ id: uuid(), email: `admin${i + 1}@example.com`, nombre: 'Persona', apellido: `Ejemplo ${i + 1}`, rol: i === 5 ? 'USUARIO_EMPRESA' : 'ADMIN_EMPRESA', empresa: e.id, empresa_detalle: mini(e), is_active: i !== 6, creado_at: hace(8 + i * 23) })),
  ]
  const POS = ['comprobantes:crear', 'comprobantes:consultar', 'comprobantes:emitir', 'secuenciales:consultar']
  const apiKeys: Fila[] = [0, 0, 1, 2, 3, 5, 8].map((i, k) => ({
    id: uuid(), empresa: empresas[i]!.id, empresa_detalle: mini(empresas[i]!), nombre: k === 1 ? 'POS Sucursal 2' : 'POS Caja principal', prefix: `demo${1000 + k}`, scopes: k === 5 ? ['comprobantes:crear'] : POS, allowed_ips: k === 3 ? ['192.0.2.10'] : [], rate_limit_cantidad: 1000, rate_limit_ventana: 'HOUR', activa: k !== 1, expira_at: k === 4 ? hace(-90) : null, revocado_at: k === 1 ? hace(4) : null, revocado_motivo: k === 1 ? 'Se cambió el equipo' : '', ultimo_uso_at: k === 5 ? null : hace(0, 8), ultimo_uso_ip: k === 5 ? null : '192.0.2.10', creado_at: hace(10 + k * 12),
  }))
  const pagos: Fila[] = conPlan.flatMap(({ e, i }) =>
    [0, 1].map((v) => {
      const estado = v ? 'CONFIRMADO' : (['PENDIENTE', 'CONFIRMADO', 'PENDIENTE', 'CONFIRMADO', '', 'RECHAZADO', 'PENDIENTE', 'CONFIRMADO', 'CONFIRMADO'][i] as string)
      const metodo = estado === 'PENDIENTE' ? '' : ['TRANSFERENCIA', 'EFECTIVO', 'TRANSFERENCIA', 'DEPOSITO'][(i + v) % 4]!
      return { id: uuid(), empresa: e.id, empresa_nombre: e.razon_social, suscripcion: suscripciones.find((s) => s.empresa === e.id)!.id, plan: planDe(i).id, plan_nombre: planDe(i).nombre, monto: planDe(i).precio_mensual, moneda: 'DOP', metodo_pago: metodo, referencia: metodo && metodo !== 'EFECTIVO' ? `REF-${1000 + i * 10 + v}` : '', fecha_pago: dia(i + v * 30), observaciones: '', estado, creado_at: hace(i + v * 30) }
    }),
  )
  const historial: Fila[] = pagos.filter((p) => p.estado === 'CONFIRMADO').map((p) => {
    const d = new Date(p.creado_at as string)
    return { id: uuid(), empresa: p.empresa, empresa_nombre: p.empresa_nombre, empresa_rnc: empresas.find((e) => e.id === p.empresa)!.rnc, plan_nombre: p.plan_nombre, pago: p.id, periodo_mes: d.getMonth() + 1, periodo_ano: d.getFullYear(), monto_pagado: p.monto, comprobantes_asignados: planes.find((x) => x.id === p.plan)!.limite_comprobantes, creado_at: p.creado_at }
  })
  const secuenciales: Fila[] = empresas.slice(0, 6).flatMap((e, i) =>
    [31, 32].map((tipo) => {
      const ultimo = tipo === 31 ? 40 + i * 25 : 300 + i * 130
      const maximo = tipo === 31 ? 200 : 1000
      return { id: uuid(), empresa: e.id, tipo_ecf: tipo, ultimo_numero: ultimo, minimo_asignado: 1, maximo_asignado: maximo, fecha_vencimiento_secuencia: tipo === 31 ? dia(-370) : null, bloqueado: i === 3 && tipo === 31, motivo_bloqueo: i === 3 && tipo === 31 ? 'Rango en revisión con la DGII' : '', proximo_encf: `E${tipo}${String(ultimo + 1).padStart(10, '0')}`, porcentaje_uso: (ultimo / maximo) * 100, casi_agotado: ultimo / maximo > 0.9 }
    }),
  )
  const clientes: Fila[] = ['Constructora Inventada', 'Oficina de Muestra', 'Hotel Supuesto', 'Escuela Ejemplar'].map((razon_social, i) => ({ id: uuid(), empresa: empresas[i % 2]!.id, rnc_cedula: `13100000${i + 1}`, razon_social, direccion: 'Calle Ejemplo 1', email: `compras${i + 1}@example.com`, telefono: '809-555-0100', creado_at: hace(i * 9 + 2) }))
  const comprobantes: Fila[] = Array.from({ length: 64 }, (_, i) => {
    const e = empresas[[0, 1, 2, 3, 5, 8][i % 6]!]!
    const tipo = i % 3 ? 32 : 31
    const base = 850 + ((i * 1373) % 24_000)
    const dgii = i === 0 ? 'ENVIADO' : i % 17 === 5 ? 'RECHAZADO' : i % 13 === 7 ? 'EN_PROCESO' : 'ACEPTADO'
    return { id: uuid(), empresa: e.id, tipo_ecf: tipo, encf: `E${tipo}${String(400 - i).padStart(10, '0')}`, rnc_emisor: e.rnc, rnc_comprador: tipo === 31 ? '131000001' : '', cedula_comprador: '', razon_social_comprador: tipo === 31 ? 'Constructora Inventada' : '', fecha_emision: dia(Math.floor(i / 6)), monto_gravado: base.toFixed(2), monto_exento: '0.00', monto_itbis: (base * 0.18).toFixed(2), monto_total: (base * 1.18).toFixed(2), estado: dgii === 'EN_PROCESO' || dgii === 'ENVIADO' ? 'EMITIDO' : dgii, estado_dgii: dgii, ambiente: 'TesteCF', track_id_dgii: `demo-${i + 1}`, intentos_envio: 1, ncf_modificado: '', observaciones: '', creado_at: hace(Math.floor(i / 6), 18 - (i % 6)), detalles: [{ numero_linea: 1, nombre_item: 'Artículo de muestra', cantidad: '1.00', precio_unitario_item: base.toFixed(2), descuento_monto: '0.00', monto_item: base.toFixed(2) }] }
  })
  const logs: Fila[] = comprobantes.map((c, i) => {
    if (c.estado_dgii === 'ENVIADO') return { id: uuid(), empresa: c.empresa, empresa_rnc: c.rnc_emisor, comprobante: c.id, comprobante_encf: c.encf, tipo_operacion: 'ENVIO_ECF', ambiente: 'TesteCF', endpoint: '/recepcion/api/facturaselectronicas', http_status: null, estado_respuesta: '', codigo_dgii: c.track_id_dgii, mensaje_dgii: '', respuesta_raw: null, codigo_error: '', mensaje: '', exitoso: false, duracion_ms: null, creado_at: c.creado_at }
    const mensajes = c.estado_dgii === 'RECHAZADO' ? [{ valor: 'El monto total no coincide con la suma de los artículos (ejemplo).', codigo: '2045' }] : []
    return { id: uuid(), empresa: c.empresa, empresa_rnc: c.rnc_emisor, comprobante: c.id, comprobante_encf: c.encf, tipo_operacion: 'CONSULTA_ESTADO', ambiente: 'TesteCF', endpoint: '/consultaresultado/api/consultas/estado', http_status: 200, estado_respuesta: c.estado_dgii, codigo_dgii: c.estado_dgii === 'RECHAZADO' ? '2' : '1', mensaje_dgii: mensajes[0]?.valor ?? '', respuesta_raw: { estado: c.estado_dgii, encf: c.encf, mensajes }, codigo_error: '', mensaje: '', exitoso: true, duracion_ms: 380 + ((i * 97) % 500), creado_at: c.creado_at }
  })
  const webhooks: Fila[] = [0, 1, 3].map((i, k) => ({ id: uuid(), empresa: empresas[i]!.id, nombre: 'Avisos al punto de venta', url: 'https://example.com/avisos', eventos: ['comprobante.aceptado'], estado: k === 1 ? 'FALLANDO' : 'ACTIVO', activo: true, ultimo_intento_at: hace(k), ultimo_http_status: k === 1 ? 500 : 200 }))
  const entregas: Fila[] = webhooks.flatMap((w, k) => Array.from({ length: 6 }, (_, i) => ({ id: uuid(), webhook: w.id, evento: 'comprobante.aceptado', estado: k === 1 && i < 2 ? 'FALLIDO' : 'ENTREGADO', intentos: 1, creado_at: hace(i) })))
  // De proveedores inventados a las primeras empresas.
  const recibidos: Fila[] = ['sin_responder', 'sin_responder', 'enviada', 'no_admite', 'vencida', 'sin_responder'].map((respuesta, i) => ({
    id: uuid(), empresa: empresas[i % 2]!.id, encf: `E31${String(900 + i).padStart(10, '0')}`, tipo_ecf: 31, rnc_emisor: `13100000${i + 1}`, razon_social_emisor: `Proveedor de Ejemplo ${i + 1}`, fecha_emision: dia(i * 6 + 1), monto_total: (1180 * (i + 2)).toFixed(2), recibido_at: hace(i * 6), firmante_verificado: i % 3 === 2, fecha_limite: respuesta === 'no_admite' ? null : dia(-14 + i * 3), respuesta,
  }))
  const aprobaciones: Fila[] = comprobantes.filter((c) => c.tipo_ecf === 31).slice(0, 8).map((c, i) => ({
    id: uuid(), empresa: c.empresa, comprobante_id: c.id, encf: c.encf, estado: i % 3 === 1 ? 'rechazado' : 'aceptado', motivo: i % 3 === 1 ? 'El precio no es el acordado (ejemplo).' : '', rnc_comprador: c.rnc_comprador, fecha_hora_aprobacion: hace(i), recibida_at: hace(i), firmante_verificado: false, contradictoria: false,
  }))
  const atascados: Fila[] = comprobantes.filter((c) => c.tipo_ecf === 31).slice(0, 5).map((c, i) => ({ ...c, id: uuid(), estado_dgii: i % 2 ? 'NO_ENCONTRADO' : 'INCIERTO' }))
  return {
    'ecf-recibidos': recibidos,
    'aprobaciones-recibidas': aprobaciones,
    'comprobantes/atascados': atascados,
    respuestas: [] as Fila[],
    webhooks,
    'webhook-entregas': entregas,
    empresas, planes, suscripciones, paquetes, usuarios, pagos, secuenciales, clientes, comprobantes,
    'api-keys': apiKeys,
    'pagos/historial': historial,
    'dgii/logs': logs,
    provincias: [{ codigo: '010000', nombre: 'Distrito Nacional' }, { codigo: '250000', nombre: 'Santiago' }],
    municipios: [{ codigo: '010100', provincia: '010000', provincia_nombre: 'Distrito Nacional', nombre: 'Santo Domingo de Guzmán' }, { codigo: '250100', provincia: '250000', provincia_nombre: 'Santiago', nombre: 'Santiago' }],
    'unidades-medida': [{ codigo: 43, abreviatura: 'UND', nombre: 'Unidad' }, { codigo: 23, abreviatura: 'LB', nombre: 'Libra' }],
    monedas: [{ codigo_iso: 'DOP', nombre: 'Peso dominicano' }, { codigo_iso: 'USD', nombre: 'Dólar estadounidense' }],
    'impuestos-adicionales': [{ codigo: '001', nombre: 'Propina legal', descripcion: '', tipo: 'PORCENTUAL', tasa: '10.00' }],
    'formas-pago': [{ codigo: 1, nombre: 'Efectivo' }, { codigo: 2, nombre: 'Cheque, transferencia o depósito' }],
  } as Record<string, Fila[]>
}
