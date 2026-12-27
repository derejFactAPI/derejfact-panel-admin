import { useQueries } from '@tanstack/react-query'
import { api } from '@/api/cliente'
import { ESTADOS_PAGO } from '@/api/constantes'
import type { Pago } from '@/api/tipos'

/** La API lista un estado por petición, así que «Todos» son tres consultas. */
export function useTodosLosPagos() {
  return useQueries({
    queries: ESTADOS_PAGO.map((e) => ({
      queryKey: ['/pagos/', { estado: e.valor }],
      queryFn: () => api.todos<Pago>('/pagos/', { estado: e.valor }),
    })),
    combine: (r) => ({
      /** Cada pestaña depende solo de su consulta: si falla otra, esta se sigue viendo. */
      porEstado: Object.fromEntries(ESTADOS_PAGO.map((e, i) => [e.valor, r[i]!])),
      data: r.every((x) => x.data) ? r.flatMap((x) => x.data!).sort((a, b) => b.creado_at.localeCompare(a.creado_at)) : undefined,
      error: r.find((x) => x.error)?.error ?? null,
      isPending: r.some((x) => x.isPending),
      refetch: () => Promise.all(r.map((x) => x.refetch())),
    }),
  })
}
