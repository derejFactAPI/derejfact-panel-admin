import type { Opcion } from '@/api/constantes'

export type Fila = Record<string, string | number | null | undefined>
export interface Campo {
  nombre: string
  etiqueta: string
  largo?: number
  opcional?: boolean
  opciones?: Opcion[]
  /** Campo que se enseña en la tabla en lugar de este (por ejemplo, el nombre de la provincia). */
  mostrar?: string
}
export interface Catalogo {
  ruta: string
  nombre: string
  clave: string
  campos: Campo[]
}

const nombre: Campo = { nombre: 'nombre', etiqueta: 'Nombre', largo: 100 }
const codigo = (largo: number): Campo => ({ nombre: 'codigo', etiqueta: 'Código', largo })

export const CATALOGOS: Catalogo[] = [
  { ruta: 'provincias', nombre: 'Provincias', clave: 'codigo', campos: [codigo(6), nombre] },
  { ruta: 'municipios', nombre: 'Municipios', clave: 'codigo', campos: [codigo(6), nombre, { nombre: 'provincia', etiqueta: 'Provincia', mostrar: 'provincia_nombre' }] },
  { ruta: 'unidades-medida', nombre: 'Unidades de medida', clave: 'codigo', campos: [codigo(4), { nombre: 'abreviatura', etiqueta: 'Abreviatura', largo: 10 }, nombre] },
  { ruta: 'monedas', nombre: 'Monedas', clave: 'codigo_iso', campos: [{ nombre: 'codigo_iso', etiqueta: 'Código ISO', largo: 3 }, nombre] },
  {
    ruta: 'impuestos-adicionales',
    nombre: 'Impuestos adicionales',
    clave: 'codigo',
    campos: [
      codigo(3),
      { ...nombre, opcional: true },
      { nombre: 'descripcion', etiqueta: 'Descripción', largo: 200, opcional: true },
      {
        nombre: 'tipo',
        etiqueta: 'Tipo',
        opciones: [
          { valor: 'PORCENTUAL', texto: 'Porcentaje' },
          { valor: 'ESPECIFICO', texto: 'Monto fijo' },
          { valor: 'ADVALOREM', texto: 'Ad valorem (porcentaje)' },
        ],
      },
      { nombre: 'tasa', etiqueta: 'Tasa' },
    ],
  },
  { ruta: 'formas-pago', nombre: 'Formas de pago', clave: 'codigo', campos: [codigo(4), nombre] },
]
