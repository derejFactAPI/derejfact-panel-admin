import { useQueries } from '@tanstack/react-query'
import { api } from '@/api/cliente'
import type { Empresa, EmpresaDetalle } from '@/api/tipos'

/** El vencimiento del certificado solo viene en el detalle: es una petición por empresa. */
export function useCertificados(empresas: Empresa[]) {
  return useQueries({
    queries: empresas.map((e) => ({
      queryKey: ['/empresas/', 'detalle', e.id],
      queryFn: () => api.get<EmpresaDetalle>(`/empresas/${e.id}/`),
      staleTime: 10 * 60_000,
    })),
    combine: (r) => new Map(r.map((x, i) => [empresas[i]!.id, { fecha: x.data ? x.data.certificado_vence_at : undefined, error: !!x.error }])),
  })
}
