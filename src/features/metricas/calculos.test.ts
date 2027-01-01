import { describe, expect, it } from 'vitest'
import type { Empresa, LogDgii, Pago, Paquete, Secuencial, Suscripcion } from '@/api/tipos'
import { alertas, cobros, cuota, diasDeCuota, fallosDeConexion, motivosDeRechazo } from './calculos'

const ahora = Date.now()
const en = (dias: number) => new Date(ahora + dias * 86_400_000).toISOString()
const empresa = { id: 'e' } as Empresa
const suscripcion = { empresa: 'e', esta_activa: true, fecha_renovacion: en(20), dias_gracia: 0 } as Suscripcion
const paquete = (usados: number, estado = 'ACTIVO', vence = en(20)) =>
  ({ empresa: 'e', estado, total_comprobantes: 100, comprobantes_usados: usados, comprobantes_restantes: 100 - usados, fecha_vencimiento: vence }) as Paquete
const textos = (...a: Parameters<typeof alertas>) => alertas(...a).map((x) => x.texto)

describe('métricas por empresa', () => {
  it('la cuota suma los paquetes vigentes y deja fuera los vencidos y ajenos', () => {
    const otros = [{ ...paquete(1), empresa: 'x' }, paquete(10, 'ACTIVO', en(-2)), paquete(100, 'AGOTADO', en(-2))]
    expect(cuota('e', [paquete(40), paquete(100, 'AGOTADO'), ...otros])).toEqual({ total: 200, usados: 140, restantes: 60 })
  })
  it('lo pagado se suma por moneda y solo lo confirmado', () => {
    const pago = (estado: string, monto: string, moneda = 'DOP') => ({ empresa: 'e', estado, monto, moneda }) as Pago
    expect(cobros('e', [pago('CONFIRMADO', '100.50'), pago('CONFIRMADO', '10', 'USD'), pago('PENDIENTE', '7'), pago('RECHAZADO', '9')]))
      .toEqual({ pagado: [['DOP', 100.5], ['USD', 10]], pendientes: 1 })
  })
  it('una empresa al día no tiene alertas', () => {
    expect(textos(empresa, { suscripciones: [suscripcion], paquetes: [paquete(10)], secuenciales: [] }, en(200), ahora)).toEqual([])
  })
  it('avisa de lo que impide o va a impedir facturar', () => {
    const secuenciales = [{ empresa: 'e', bloqueado: true, casi_agotado: false, fecha_vencimiento_secuencia: en(10) }] as Secuencial[]
    expect(textos(empresa, { suscripciones: [suscripcion], paquetes: [paquete(95)], secuenciales }, en(-1), ahora))
      .toEqual(['Certificado vencido', 'Poca cuota', 'Secuencia bloqueada', 'Secuencia por vencer'])
    expect(textos(empresa, { suscripciones: [], paquetes: [], secuenciales: [] }, null, ahora)).toEqual(['Sin certificado', 'Sin suscripción'])
  })
  it('mientras no se sabe del certificado no se avisa', () => {
    expect(textos(empresa, { suscripciones: [suscripcion], paquetes: [paquete(10)], secuenciales: [] }, undefined, ahora)).toEqual([])
  })
  it('el motivo sale de la respuesta más reciente de cada comprobante', () => {
    const log = (comprobante: string, estado_respuesta: string, valor?: string) =>
      ({ comprobante, estado_respuesta, respuesta_raw: valor ? { mensajes: [{ valor }] } : null, mensaje_dgii: '', mensaje: '' }) as LogDgii
    expect(motivosDeRechazo([log('a', 'ACEPTADO'), log('a', 'RECHAZADO', 'viejo'), log('b', 'RECHAZADO', 'RNC inválido'), log('c', 'RECHAZADO')]))
      .toEqual(['RNC inválido', 'Sin motivo indicado'])
  })
  it('cuenta los fallos de conexión', () => {
    const log = (estado_respuesta: string, http_status: number | null) => ({ estado_respuesta, http_status }) as LogDgii
    expect(fallosDeConexion([log('TIMEOUT', null), log('', 503), log('ACEPTADO', 200)])).toBe(2)
  })
  it('estima cuánto dura la cuota', () => {
    expect(diasDeCuota(100, 60)).toBe(50)
    expect(diasDeCuota(100, 0)).toBeNull()
  })
})
