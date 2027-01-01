import { resultadoLog } from '@/api/constantes'
import type { ApiKey, Empresa, LogDgii, Pago, Paquete, Secuencial, Suscripcion, Usuario } from '@/api/tipos'
import { sirve } from '@/features/paquetes/vigentes'

const DIA = 86_400_000
/** Con cuántos días de antelación se avisa de un vencimiento. */
export const AVISO_DIAS = 30
/** Desde qué parte de la cuota usada se avisa. */
const CUOTA_ALTA = 0.9

export const diasHasta = (fecha: string, ahora: number) => Math.ceil((Date.parse(fecha) - ahora) / DIA)

/** La suscripción que manda: la activa o, si no hay, la primera que entregue la API. */
export const suscripcionDe = (empresa: string, lista: Suscripcion[]) => {
  const propias = lista.filter((s) => s.empresa === empresa)
  return propias.find((s) => s.esta_activa) ?? propias[0]
}

/** Cuota de los paquetes activos con los que todavía se puede facturar, contando los ya agotados. */
export function cuota(empresa: string, paquetes: Paquete[], diasGracia = 0) {
  const vigentes = paquetes.filter((p) => p.empresa === empresa && (sirve(p, diasGracia) || (p.estado === 'AGOTADO' && (!p.fecha_vencimiento || Date.parse(p.fecha_vencimiento) > Date.now()))))
  const suma = (campo: 'total_comprobantes' | 'comprobantes_usados' | 'comprobantes_restantes') => vigentes.reduce((t, p) => t + p[campo], 0)
  return { total: suma('total_comprobantes'), usados: suma('comprobantes_usados'), restantes: suma('comprobantes_restantes') }
}

/** Lo confirmado, sumado por moneda, y cuántos pagos faltan por confirmar. */
export function cobros(empresa: string, pagos: Pago[]) {
  const propios = pagos.filter((p) => p.empresa === empresa)
  const pagado: Record<string, number> = {}
  for (const p of propios) if (p.estado === 'CONFIRMADO') pagado[p.moneda] = (pagado[p.moneda] ?? 0) + Number(p.monto)
  return { pagado: Object.entries(pagado), pendientes: propios.filter((p) => p.estado === 'PENDIENTE').length }
}

const caducada = (k: ApiKey, ahora: number) => !!k.expira_at && Date.parse(k.expira_at) < ahora

export function claves(empresa: string, keys: ApiKey[], ahora: number) {
  const propias = keys.filter((k) => k.empresa === empresa)
  return {
    activas: propias.filter((k) => k.activa && !k.revocado_at && !caducada(k, ahora)).length,
    ultimoUso: propias.map((k) => k.ultimo_uso_at).filter((f): f is string => !!f).sort().at(-1) ?? null,
  }
}

export const usuariosDe = (empresa: string, usuarios: Usuario[]) => usuarios.filter((u) => u.empresa === empresa)

export interface Alerta { texto: string; tono: 'mal' | 'aviso' }

/** `certificado`: fecha de vencimiento, `null` si no hay, o `undefined` si todavía no se sabe. */
export function alertas(
  empresa: Empresa,
  datos: { suscripciones: Suscripcion[]; paquetes: Paquete[]; secuenciales: Secuencial[] },
  certificado: string | null | undefined,
  ahora: number,
): Alerta[] {
  const lista: Alerta[] = []
  const mal = (texto: string) => lista.push({ texto, tono: 'mal' })
  const aviso = (texto: string) => lista.push({ texto, tono: 'aviso' })

  if (certificado === null) mal('Sin certificado')
  else if (certificado) {
    const dias = diasHasta(certificado, ahora)
    if (dias <= 0) mal('Certificado vencido')
    else if (dias <= AVISO_DIAS) aviso('Certificado por vencer')
  }

  const s = suscripcionDe(empresa.id, datos.suscripciones)
  if (!s) mal('Sin suscripción')
  else {
    if (!s.esta_activa) mal('Suscripción inactiva')
    else {
      const dias = diasHasta(s.fecha_renovacion, ahora)
      if (dias <= 7) aviso(dias < 0 ? 'Renovación atrasada' : 'Renueva pronto')
    }
    const c = cuota(empresa.id, datos.paquetes, s.dias_gracia)
    if (!c.restantes) mal('Sin comprobantes')
    else if (c.usados / c.total >= CUOTA_ALTA) aviso('Poca cuota')
  }

  const secuencias = datos.secuenciales.filter((x) => x.empresa === empresa.id)
  if (secuencias.some((x) => x.bloqueado)) mal('Secuencia bloqueada')
  if (secuencias.some((x) => x.casi_agotado && !x.bloqueado)) aviso('Secuencia casi agotada')
  const vencimientos = secuencias.flatMap((x) => (x.fecha_vencimiento_secuencia ? [diasHasta(x.fecha_vencimiento_secuencia, ahora)] : []))
  if (vencimientos.some((d) => d <= 0)) mal('Secuencia vencida')
  else if (vencimientos.some((d) => d <= AVISO_DIAS)) aviso('Secuencia por vencer')
  return lista
}

/** Los registros entre `desde` (incluido) y `hasta` (excluido). */
export const entre = (logs: LogDgii[], desde: number, hasta = Infinity) =>
  logs.filter((l) => { const t = Date.parse(l.creado_at); return t >= desde && t < hasta })

/** Por qué se rechazaron los comprobantes cuya respuesta más reciente es un rechazo. */
export function motivosDeRechazo(logs: LogDgii[]): string[] {
  const vistos = new Set<string>()
  const motivos: string[] = []
  for (const l of logs) {
    const resultado = resultadoLog(l)
    if (!l.comprobante || !resultado || vistos.has(l.comprobante)) continue
    vistos.add(l.comprobante)
    if (resultado !== 'RECHAZADO') continue
    const mensajes = (l.respuesta_raw?.mensajes ?? []).flatMap((m) => m.valor || [])
    motivos.push(...(mensajes.length ? mensajes : [l.mensaje_dgii || l.mensaje || 'Sin motivo indicado']))
  }
  return motivos
}

export const fallosDeConexion = (logs: LogDgii[]) =>
  logs.filter((l) => ['TIMEOUT', 'ERROR_RED'].includes(l.estado_respuesta) || (l.http_status ?? 0) >= 500).length

/** Cuántos días dura la cuota al ritmo de los últimos 30. Sin envíos no hay con qué estimarlo. */
export function diasDeCuota(restantes: number, enviados30: number): number | null {
  return enviados30 ? Math.floor(restantes / (enviados30 / 30)) : null
}
