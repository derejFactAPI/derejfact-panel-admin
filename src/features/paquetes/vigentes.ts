import type { Paquete, Suscripcion } from '@/api/tipos'

const DIA = 86_400_000

/** Si con este paquete se puede facturar ahora: la API sigue aceptándolo durante los días de gracia del plan. */
export const sirve = (p: Paquete, diasGracia = 0) =>
  p.estado === 'ACTIVO' && p.comprobantes_restantes > 0 && (!p.fecha_vencimiento || Date.parse(p.fecha_vencimiento) + diasGracia * DIA > Date.now())

/** El paquete que cubre el periodo actual. Los siguientes los crea la API al confirmar cada pago. */
export const paqueteDePlan = (s: Pick<Suscripcion, 'id' | 'empresa' | 'plan'>, total: number, hasta: string) => ({
  empresa: s.empresa,
  suscripcion: s.id,
  plan: s.plan,
  total_comprobantes: total,
  origen: 'SUSCRIPCION',
  fecha_vencimiento: finDelDia(hasta),
})

/** La API compara el día en UTC. */
export const finDelDia = (dia: string) => (dia ? `${dia}T23:59:59Z` : null)
