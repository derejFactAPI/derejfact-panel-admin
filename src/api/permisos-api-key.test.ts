import { describe, expect, it } from 'vitest'
import guia from '../../docs/integracion.md?raw'
import { PERMISOS } from './constantes'

/** La API no tiene una ruta que liste los permisos: la referencia es la tabla del apartado 4.2 de la guía. */
const apartado = guia.replace(/\r/g, '').split(/^### /m).find((s) => s.startsWith('4.2 ')) ?? ''
const tabla = Object.fromEntries([...apartado.matchAll(/^\| `([a-z]+:[a-z-]+)` \| (.+?) \|$/gm)].map(([, valor, texto]) => [valor!, texto!]))

describe('permisos de API Key', () => {
  it('encuentra la tabla en la guía', () => {
    expect(Object.keys(tabla), 'No se encontró la tabla de permisos en el apartado 4.2 de docs/integracion.md').not.toHaveLength(0)
  })
  it('ofrece los mismos permisos que la guía, con las mismas etiquetas', () => {
    expect(Object.fromEntries(PERMISOS.map((p) => [p.valor, p.texto]))).toEqual(tabla)
  })
  it('no repite ninguno', () => {
    expect(new Set(PERMISOS.map((p) => p.valor)).size).toBe(PERMISOS.length)
  })
})
