import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { MASCARAS } from './mascaras'
import { clave, correo, dia, enCampo, entero, importeOpcional, ips, momentoFuturo, rnc, telefonoOpcional } from './validar'

/** 'bien', o el mensaje; los que aún están a medias llevan «…» delante. */
const mirar = (esquema: z.ZodType, v: unknown) => {
  const i = esquema.safeParse(v).error?.issues[0]
  return !i ? 'bien' : `${i.code === 'custom' && i.params?.falta ? '…' : ''}${i.message}`
}

describe('validar mientras se escribe', () => {
  it('avisa del máximo sin esperar a guardar', () => expect([mirar(entero(1, 10), '20'), mirar(entero(1, 10), '10'), mirar(entero(), '1.5')]).toEqual(['El máximo es 10.', 'bien', 'Solo números enteros, sin letras ni decimales.']))
  it('distingue un RNC a medias de uno mal escrito', () => {
    const e = rnc((v) => (v === '130000001' ? 'Ferretería' : undefined))
    expect(['13000', '130000001', '130000002', '00100000001', '001000000012', '13a'].map((v) => mirar(e, v))).toEqual([
      '…Van 5 dígitos. El RNC lleva 9 y la cédula 11.', 'Ya lo tiene Ferretería.', 'bien', 'bien', 'Tiene 12 dígitos. El RNC lleva 9 y la cédula 11.', 'Solo lleva números.',
    ])
  })
  it('rechaza fechas que no existen o fuera de límite', () => {
    const e = dia({ min: '2026-01-10' })
    expect(['31/02/2026', '45', '10/13', '10/1', '2026-01-09', '2026-01-10'].map((v) => mirar(e, v))).toEqual([
      'Esa fecha no existe.', 'El día va del 01 al 31.', 'El mes va del 01 al 12.', '…Escríbela completa: día, mes y año.', 'No puede ser antes del 10/01/2026.', 'bien',
    ])
    expect([mirar(momentoFuturo, ''), mirar(momentoFuturo, '2020-01-01T10:00')]).toEqual(['bien', 'Elige un momento que no haya pasado.'])
  })
  it('importes, teléfonos, correos, claves e IP', () => {
    expect(['1500.505', '1500.5', '12x', ''].map((v) => mirar(importeOpcional, v))).toEqual(['Máximo dos decimales.', 'bien', 'Solo números, por ejemplo 1,500.00.', 'bien'])
    expect(['8095551234', '809555', '3055551234', '+13055551234'].map((v) => mirar(telefonoOpcional, v))[2]).toMatch(/809, 829 u 849/)
    expect(['a@b', 'a@b.com', 'a b'].map((v) => mirar(correo(), v))).toEqual(['…Escríbelo completo, como nombre@empresa.com.', 'bien', 'Un correo no lleva espacios.'])
    expect(['abc', '12345678', 'abcd1234'].map((v) => mirar(clave, v))).toEqual(['…Al menos 8 caracteres: faltan 5.', '…No puede ser solo números: añade alguna letra.', 'bien'])
    expect(['190.0.2.10, 190.0.2.0/24', '190.0', 'hola'].map((v) => mirar(ips, v))).toEqual(['bien', '…«190.0» no está completa. Se escribe como 190.0.2.10.', '«hola» no es una dirección IP.'])
  })
  it('compara campos aunque otro esté vacío', () => {
    const e = z.object({ nombre: z.string().min(1), a: z.string(), b: z.string() }).refine((v) => v.a === v.b, enCampo('b', 'No coinciden.'))
    expect(e.safeParse({ nombre: '', a: '1', b: '2' }).error?.issues.map((i) => i.path[0])).toEqual(['nombre', 'b'])
  })
})

describe('máscaras', () => {
  const ida = (tipo: keyof typeof MASCARAS, t: string) => [MASCARAS[tipo].limpiar(t), MASCARAS[tipo].mostrar(MASCARAS[tipo].limpiar(t))]
  it('se ven con formato y se guardan limpias', () => {
    expect(ida('importe', 'RD$ 1,234,567.5')).toEqual(['1234567.5', '1,234,567.5'])
    expect(ida('documento', '1-30-00000-1')).toEqual(['130000001', '1-30-00000-1'])
    expect(ida('documento', '00112345678')).toEqual(['00112345678', '001-1234567-8'])
    expect(ida('telefono', '+1 (809) 555-1234')).toEqual(['8095551234', '809-555-1234'])
  })
  it('la fecha se guarda como la espera la API solo cuando existe', () => {
    expect(ida('fecha', '1/3/2026')).toEqual(['2026-03-01', '01/03/2026'])
    expect(ida('fecha', '31022026')).toEqual(['31/02/2026', '31/02/2026'])
    expect(ida('fecha', '2026-03-01')).toEqual(['2026-03-01', '01/03/2026'])
  })
})
