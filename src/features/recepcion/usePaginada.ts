import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { api, type Filtros } from '@/api/cliente'
import type { Pagina } from '@/api/tipos'

export const POR_PAGINA = 50

/** Lista que la API pagina y filtra. Los filtros viven en la dirección, así que se pueden compartir. */
export function usePaginada<T>(ruta: string, campos: readonly string[], filtros: (f: Record<string, string>) => Filtros) {
  const [q, setQ] = useSearchParams()
  const f = Object.fromEntries(campos.map((k) => [k, q.get(k) ?? '']))
  const pagina = Math.max(0, Number(q.get('pagina') ?? 1) - 1 || 0)
  const pedido = { ...filtros(f), page: pagina + 1 }
  const consulta = useQuery({
    queryKey: [ruta, pedido],
    queryFn: () => api.get<Pagina<T>>(ruta, pedido),
    placeholderData: keepPreviousData,
  })
  const cambiar = (valores: Record<string, string>) =>
    setQ((antes) => {
      const n = new URLSearchParams(antes)
      n.delete('pagina')
      for (const [campo, valor] of Object.entries(valores)) {
        if (valor) n.set(campo, valor)
        else n.delete(campo)
      }
      return n
    }, { replace: true })
  return {
    f,
    consulta,
    cambiar,
    pagina,
    paginas: Math.ceil((consulta.data?.count ?? 0) / POR_PAGINA),
    hayFiltros: campos.some((k) => f[k]),
    limpiar: () => setQ({}, { replace: true }),
  }
}
