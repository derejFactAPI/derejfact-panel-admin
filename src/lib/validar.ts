import { z } from 'zod'
import { fecha, numero } from './formato'
import { esDia } from './mascaras'

/**
 * Los formularios guardan texto; la conversión a número se hace al enviar.
 * Cada regla devuelve su mensaje, que se ve mientras se escribe. `falta(…)` es para lo que aún está a medias:
 * mientras se escribe sale como una pista, y en rojo al dejar el campo o al guardar.
 */
interface Falta { falta: string }
const falta = (texto: string): Falta => ({ falta: texto })
type Regla = (v: string) => string | Falta | undefined | false

const OBLIGATORIO = 'Este dato es obligatorio.'
/** El mayor entero que admite la base de datos de la API. */
const MAYOR = 2_147_483_647

/** Aplica las reglas en orden y se queda con el primer aviso. */
const texto = (...reglas: Regla[]) =>
  z.string().trim().superRefine((v, ctx) => {
    for (const regla of reglas) {
      const r = regla(v)
      if (!r) continue
      ctx.addIssue({ code: 'custom', message: typeof r === 'string' ? r : r.falta, params: { falta: typeof r !== 'string' } })
      return
    }
  })
/** Las reglas no se aplican a un campo vacío. */
const siHay = (...reglas: Regla[]): Regla[] => reglas.map((r) => (v) => v !== '' && r(v))
const lleno = (mensaje = OBLIGATORIO): Regla => (v) => v === '' && falta(mensaje)
const largo = (max: number): Regla => (v) => v.length > max && `Máximo ${max} caracteres: ${v.length - max === 1 ? 'sobra 1' : `sobran ${v.length - max}`}.`

export const requerido = (mensaje = OBLIGATORIO, max = 255) => texto(lleno(mensaje), largo(max))
export const opcional = (max = 255) => texto(largo(max))

const esRnc: Regla = (v) => {
  if (/\D/.test(v)) return 'Solo lleva números.'
  if (v.length > 11) return `Tiene ${v.length} dígitos. El RNC lleva 9 y la cédula 11.`
  if (v.length !== 9 && v.length !== 11) return falta(`${v.length === 1 ? 'Va 1 dígito' : `Van ${v.length} dígitos`}. El RNC lleva 9 y la cédula 11.`)
}
/** `ocupado` devuelve el nombre de quien ya usa ese valor, para avisar antes de guardar. */
type Ocupado = (v: string) => string | undefined
const libre = (ocupado?: Ocupado): Regla => (v) => {
  const quien = ocupado?.(v)
  return quien && `Ya lo tiene ${quien}.`
}
export const rnc = (ocupado?: Ocupado) => texto(lleno(), esRnc, libre(ocupado))

const esCorreo: Regla = (v) => {
  if (/\s/.test(v)) return 'Un correo no lleva espacios.'
  if ((v.match(/@/g)?.length ?? 0) > 1) return 'Un correo lleva una sola @.'
  if (!z.email().safeParse(v).success) return falta('Escríbelo completo, como nombre@empresa.com.')
}
export const correo = (ocupado?: Ocupado) => texto(lleno(), esCorreo, largo(254), libre(ocupado))
export const correoOpcional = (max = 254) => texto(...siHay(esCorreo, largo(max)))

const esTelefono: Regla = (v) => {
  // Un número de otro país se escribe con + y se guarda tal cual.
  if (v.startsWith('+')) return /^\+\d*$/.test(v) ? (v.length < 9 ? falta('Escribe el número completo, con el código del país.') : largo(16)(v)) : 'Después del + solo van números.'
  if (/\D/.test(v)) return 'Solo lleva números.'
  if (v.length > 10) return `Tiene ${v.length} dígitos y son 10, como 809-555-1234.`
  if (v.length < 10) return falta('Son 10 dígitos, como 809-555-1234.')
  if (!/^8[024]9/.test(v)) return 'Empieza por 809, 829 u 849. Si es de otro país, ponle el + y su código.'
}
export const telefonoOpcional = texto(...siHay(esTelefono))
/** El de una empresa: la API solo admite 10 dígitos. */
export const telefonoEmpresa = texto(
  ...siHay((v) => {
    if (/\D/.test(v)) return 'Solo lleva números.'
    if (v.length !== 10) return v.length < 10 ? falta('Son 10 dígitos, como 809-555-1234.') : `Tiene ${v.length} dígitos y son 10.`
  }),
)

const esEntero = (min: number, max: number): Regla => (v) => {
  if (/^-/.test(v)) return 'No puede ser negativo.'
  if (/\D/.test(v)) return 'Solo números enteros, sin letras ni decimales.'
  if (Number(v) > max) return `El máximo es ${numero(max)}.`
  if (Number(v) < min) return `El mínimo es ${numero(min)}.`
}
export const entero = (min = 0, max = MAYOR) => texto(lleno('Escribe un número.'), esEntero(min, max))
export const enteroOpcional = (min = 0, max = MAYOR) => texto(...siHay(esEntero(min, max)))

/** Código de un catálogo: los ceros a la izquierda cuentan, así que se trata como texto. */
export const codigoDe = (max: number) => texto(lleno(), (v) => /\D/.test(v) && 'Solo lleva números.', (v) => v.length > max && `Máximo ${max} dígitos.`)
export const monedaIso = texto(lleno(), (v) => (/[^A-Z]/.test(v) ? 'Solo letras mayúsculas, como DOP.' : v.length > 3 ? 'Son tres letras, como DOP.' : v.length < 3 && falta('Son tres letras, como DOP.')))

export const importeOpcional = texto(
  ...siHay((v) => {
    if (/^-/.test(v)) return 'No puede ser negativo.'
    if (!/^\d*\.?\d*$/.test(v)) return 'Solo números, por ejemplo 1,500.00.'
    if (/\.\d{3,}$/.test(v)) return 'Máximo dos decimales.'
    if (Number(v) > 99_999_999.99) return 'El máximo es RD$ 99,999,999.99.'
    if (!/\d$/.test(v)) return falta('Termina los decimales, por ejemplo 1,500.00.')
  }),
)

/** `v` llega como AAAA-MM-DD si es una fecha real, o tal como va escrita si no. */
const esFecha = (min: string, max: string): Regla => (v) => {
  if (!esDia(v)) {
    const [d, m] = v.split('/')
    if (d?.length === 2 && (Number(d) < 1 || Number(d) > 31)) return 'El día va del 01 al 31.'
    if (m?.length === 2 && (Number(m) < 1 || Number(m) > 12)) return 'El mes va del 01 al 12.'
    return v.length < 10 ? falta('Escríbela completa: día, mes y año.') : 'Esa fecha no existe.'
  }
  if (v < min) return `No puede ser antes del ${fecha(min)}.`
  if (v > max) return `No puede ser después del ${fecha(max)}.`
}
interface Limites { min?: string; max?: string }
export const dia = ({ min = '2000-01-01', max = '2099-12-31' }: Limites = {}) => texto(lleno('Escribe la fecha.'), esFecha(min, max))
export const diaOpcional = ({ min = '2000-01-01', max = '2099-12-31' }: Limites = {}) => texto(...siHay(esFecha(min, max)))
/** AAAA-MM-DDTHH:MM, en hora local. */
export const momentoFuturo = texto(
  ...siHay(
    (v) => esFecha('2000-01-01', '2099-12-31')(v.split('T')[0]!),
    (v) => new Date(v) <= new Date() && 'Elige un momento que no haya pasado.',
  ),
)

const REGLAS_CLAVE: Regla[] = [
  (v) => v.length < 8 && falta(v ? `Al menos 8 caracteres: ${8 - v.length === 1 ? 'falta 1' : `faltan ${8 - v.length}`}.` : 'Usa al menos 8 caracteres.'),
  (v) => /^\d+$/.test(v) && falta('No puede ser solo números: añade alguna letra.'),
]
export const clave = texto(...REGLAS_CLAVE)
export const claveOpcional = texto(...siHay(...REGLAS_CLAVE))

const UNA_IP = z.union([z.ipv4(), z.ipv6(), z.cidrv4(), z.cidrv6()])
export const separarIps = (v: string) => v.split(/[\s,]+/).filter(Boolean)
export const ips = texto((v) => {
  const mala = separarIps(v).find((ip) => !UNA_IP.safeParse(ip).success)
  if (!mala) return
  return /[^\da-f.:/]/i.test(mala) ? `«${mala}» no es una dirección IP.` : falta(`«${mala}» no está completa. Se escribe como 190.0.2.10.`)
})

/**
 * Regla que compara varios campos y sale en `campo`. Sin `when`, zod no la mira hasta que todos los demás
 * campos están bien, y el error no se vería mientras se escribe.
 */
export const enCampo = (campo: string, message: string, params?: { falta: boolean }) => ({ path: [campo], message, params, when: () => true })
