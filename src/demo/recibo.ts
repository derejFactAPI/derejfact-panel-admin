import type { Fila } from './datos'

type Linea = { x: number; y: number; texto: string; tamano?: number; fuente?: 'F1' | 'F2'; derecha?: boolean }

/** PDF mínimo de una página, para que la demostración también descargue recibos. El real lo crea la API. */
function pdf(ancho: number, alto: number, base: string, lineas: Linea[], reglas: number[], margen: number): Uint8Array<ArrayBuffer> {
  // Courier tiene ancho fijo (0,6 em), así que es la única fuente con la que se alinea a la derecha.
  const escapar = (s: string) => s.replace(/[\\()]/g, '\\$&').replace(/[^\x20-\xff]/g, '-')
  const contenido = [
    ...lineas.map(({ x, y, texto, tamano = 10, fuente = 'F1', derecha }) => `BT /${fuente} ${tamano} Tf ${derecha ? x - texto.length * tamano * 0.6 : x} ${y} Td (${escapar(texto)}) Tj ET`),
    ...reglas.map((y) => `0.5 w ${margen} ${y} m ${ancho - margen} ${y} l S`),
  ].join('\n')
  const fuente = (nombre: string) => `<< /Type /Font /Subtype /Type1 /BaseFont /${nombre} /Encoding /WinAnsiEncoding >>`
  const objetos = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ancho} ${alto}] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>`,
    `<< /Length ${contenido.length} >>\nstream\n${contenido}\nendstream`,
    fuente(base),
    fuente(`${base}-Bold`),
  ]
  let doc = '%PDF-1.4\n'
  const posiciones = objetos.map((o, i) => {
    const inicio = doc.length
    doc += `${i + 1} 0 obj\n${o}\nendobj\n`
    return inicio
  })
  const tabla = doc.length
  doc += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n${posiciones.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}`
  doc += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${tabla}\n%%EOF`
  return Uint8Array.from(doc, (c) => c.charCodeAt(0))
}

export function recibo(pago: Fila, formato: string): Uint8Array<ArrayBuffer> {
  const datos = [
    ['Empresa', pago.empresa_nombre],
    ['Plan', pago.plan_nombre],
    ['Monto', `${pago.monto} ${pago.moneda}`],
    ['Método de pago', pago.metodo_pago || '-'],
    ['Referencia', pago.referencia || '-'],
    ['Estado', pago.estado],
    ['Fecha de pago', pago.fecha_pago],
  ].map(([k, v]) => [String(k), String(v)] as const)
  const a4 = formato !== '80mm'
  const [ancho, alto, margen, tamano, salto] = a4 ? [595, 842, 57, 11, 22] : [227, 340, 12, 8, 15]
  const arriba = alto - margen - 10
  const lineas: Linea[] = [
    { x: margen, y: arriba, texto: 'COMPROBANTE DE PAGO', tamano: a4 ? 18 : 11, fuente: 'F2' },
    { x: margen, y: arriba - salto, texto: `REC-${String(pago.id).slice(-8)}`, tamano },
    ...datos.flatMap(([nombre, valor], i) => {
      const y = arriba - salto * (3.5 + i)
      return [
        { x: margen, y, texto: nombre, tamano, fuente: 'F2' as const },
        { x: ancho - margen, y, texto: valor, tamano, derecha: true },
      ]
    }),
    { x: margen, y: arriba - salto * (5 + datos.length), texto: 'Demostración: datos inventados, sin validez.', tamano: tamano - 1 },
  ]
  return pdf(ancho, alto, 'Courier', lineas, [arriba - salto * 2, arriba - salto * (3.5 + datos.length)], margen)
}
