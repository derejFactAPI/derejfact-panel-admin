import { afterEach, expect, it, vi } from 'vitest'
import { ESTADOS_LOG, textoDe } from '@/api/constantes'
import type { Opcion } from '@/api/constantes'
import { hasta, montar, pulsar } from '@/pruebas/montar'

// Los filtros se cambian por listas corrientes para poder leer qué ofrecen.
vi.mock('@/components/Tabla', async (original) => ({
  ...(await original<typeof import('@/components/Tabla')>()),
  Filtro: ({ etiqueta, opciones }: { etiqueta: string; opciones: Opcion[] }) => (
    <select aria-label={etiqueta}>{opciones.map((o) => <option key={o.valor} value={o.valor}>{o.texto}</option>)}</select>
  ),
}))

let cerrar = () => {}
afterEach(() => cerrar())

async function opciones(filtro: string) {
  cerrar = await montar('demo@derejfact.com', '/logs-dgii')
  const lista = await hasta(() => document.querySelector(`select[aria-label="${filtro}"]`))
  return Object.fromEntries([...lista.querySelectorAll('option')].map((o) => [o.value, o.textContent]))
}

it('deja filtrar por todas las operaciones de la API, con nombre', async () => {
  expect(await opciones('Operación')).toMatchObject({
    ANULACION: 'Anulación',
    APROBACION_COMERCIAL: 'Aprobación comercial',
    ENTREGA_COMPRADOR: 'Entrega al comprador',
  })
}, 20_000)

it('no ofrece filtrar por «Enviado», que la API no guarda', async () => {
  const resultados = await opciones('Resultado')
  expect(resultados).toHaveProperty('ACEPTADO')
  expect(resultados).not.toHaveProperty('ENVIADO')
}, 20_000)

it('un envío sin veredicto se sigue mostrando como «Enviado»', async () => {
  expect(textoDe(ESTADOS_LOG, 'ENVIADO')).toBe('Enviado')
  cerrar = await montar('demo@derejfact.com', '/logs-dgii')
  await hasta(() => [...document.querySelectorAll('tbody tr')].some((f) => f.textContent?.includes('Enviado')))
}, 20_000)

it('el motivo para reponer la cuota admite 500 caracteres', async () => {
  cerrar = await montar('demo@derejfact.com', '/logs-dgii?estado=RECHAZADO')
  await pulsar(await hasta(() => document.querySelector('[aria-label^="Ver el registro"]')))
  await pulsar(await hasta(() => [...document.querySelectorAll('button')].find((b) => b.textContent === 'Reponer cuota')))
  const motivo = await hasta(() => document.querySelector<HTMLInputElement>('#motivo'))
  expect(motivo.maxLength).toBe(500)
}, 20_000)
