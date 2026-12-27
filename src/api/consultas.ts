import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useSesion } from '@/app/sesion'
import { avisar } from '@/components/Avisos'
import { api, type Filtros } from './cliente'
import type { ApiKey, Comprador, Empresa, HistorialPago, Pago, Paquete, Plan, Secuencial, Suscripcion, Usuario } from './tipos'

export function useLista<T>(ruta: string, filtros: Filtros = {}, activa = true) {
  return useQuery({
    queryKey: [ruta, filtros],
    queryFn: () => api.todos<T>(ruta, filtros),
    enabled: activa,
  })
}

export const useEmpresas = (activa = true) => useLista<Empresa>('/empresas/', {}, activa)
export const useUsuarios = () => useLista<Usuario>('/usuarios/')
/** Nombre de quien ya usa un correo, sin distinguir mayúsculas. */
export const duenoDelCorreo = (usuarios: Usuario[] | undefined, correo: string, menos?: string) => {
  const u = usuarios?.find((x) => x.email.toLowerCase() === correo.toLowerCase() && x.id !== menos)
  return u && `${u.nombre} ${u.apellido}`
}
export const usePlanes = (activa = true) => useLista<Plan>('/planes/', {}, activa)
export const useSuscripciones = () => useLista<Suscripcion>('/suscripciones/')
export const usePaquetes = () => useLista<Paquete>('/paquetes/')
export const useApiKeys = () => useLista<ApiKey>('/api-keys/')
export const useCompradores = () => useLista<Comprador>('/clientes/')
export const useSecuenciales = () => useLista<Secuencial>('/secuenciales/')
export const useHistorial = () => useLista<HistorialPago>('/pagos/historial/')
/** Sin `estado`, la API devuelve solo los pendientes: por eso siempre se envía. */
export const usePagos = (estado: string) => useLista<Pago>('/pagos/', { estado })

/** Comprueba si la API y su base de datos responden. Esa ruta no pide sesión ni gasta el límite de peticiones. */
export const useSalud = () => useQuery({ queryKey: ['salud'], queryFn: api.salud, refetchInterval: 5 * 60_000, refetchOnWindowFocus: true, staleTime: 60_000, retry: false })

export function useNombres() {
  // Al usuario común la API no le entrega empresas ni planes: ni se piden ni se esperan.
  const puede = useSesion().usuario?.rol !== 'USUARIO_EMPRESA'
  const empresas = useEmpresas(puede)
  const planes = usePlanes(puede)
  const cargando = empresas.isLoading || planes.isLoading
  return useMemo(() => {
    const e = new Map(empresas.data?.map((x) => [x.id, x]))
    const p = new Map(planes.data?.map((x) => [x.id, x]))
    return {
      /** Aún no se sabe cómo se llaman: la tabla espera en vez de enseñar guiones. */
      cargando,
      empresa: (id?: string | null) => (id ? (e.get(id)?.razon_social ?? '—') : '—'),
      rnc: (id?: string | null) => (id ? (e.get(id)?.rnc ?? '') : ''),
      plan: (id?: string | null) => (id ? (p.get(id)?.nombre ?? '—') : '—'),
    }
  }, [empresas.data, planes.data, cargando])
}

/** Ejecuta un cambio, avisa y vuelve a pedir las listas afectadas. */
export function useCambio<V, R = unknown>(
  accion: (valores: V) => Promise<R>,
  opciones: { rutas: string[]; exito?: string; alTerminar?: (r: R) => void; silenciarError?: boolean },
) {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: accion,
    onSuccess: async (r) => {
      if (opciones.exito) avisar(opciones.exito)
      opciones.alTerminar?.(r)
      await Promise.all(opciones.rutas.map((ruta) => cliente.invalidateQueries({ queryKey: [ruta] })))
    },
    onError: (e) => {
      if (!opciones.silenciarError) avisar(e.message, 'mal')
    },
  })
}
