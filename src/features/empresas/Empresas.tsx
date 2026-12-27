import { ArchiveX, Pencil, UserPlus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { api } from '@/api/cliente'
import { ESTADOS_EMPRESA } from '@/api/constantes'
import { useCambio, useEmpresas, useNombres, usePaquetes, useSuscripciones } from '@/api/consultas'
import type { Empresa } from '@/api/tipos'
import { Boton, BotonIcono, Encabezado, Estado } from '@/components/basicos'
import { Confirmar } from '@/components/Dialogo'
import { Filtro, Tabla, type Columna } from '@/components/Tabla'
import { numero } from '@/lib/formato'
import { FichaEmpresa } from './FichaEmpresa'
import { FormEmpresa } from './FormEmpresa'
import { documento } from '@/lib/mascaras'
import { Skeleton } from '@/components/ui/skeleton'

/** La empresa ya se ve aunque su plan o sus paquetes tarden o no lleguen. */
const enCamino = (error: unknown) => (error ? <span className="text-mal">No cargó</span> : <Skeleton className="inline-block h-4 w-20" />)

export default function Empresas() {
  const ir = useNavigate()
  const empresas = useEmpresas()
  const suscripciones = useSuscripciones()
  const paquetes = usePaquetes()
  const nombres = useNombres()
  const [q, setQ] = useSearchParams()
  const [estado, setEstado] = useState(q.get('estado') ?? '')
  const [editar, setEditar] = useState<Empresa | null>(null)
  const [baja, setBaja] = useState<Empresa | null>(null)
  const abierta = empresas.data?.find((e) => e.id === q.get('ver'))

  const darBaja = useCambio(() => api.borrar(`/empresas/${baja!.id}/`), {
    rutas: ['/empresas/'],
    exito: 'Empresa dada de baja',
    alTerminar: () => setBaja(null),
  })

  const columnas = useMemo<Columna<Empresa>[]>(() => {
    const plan = (e: Empresa) => {
      const s = suscripciones.data?.find((x) => x.empresa === e.id && x.esta_activa)
      return s ? nombres.plan(s.plan) : 'Sin plan'
    }
    const cantidad = (e: Empresa) => (paquetes.data ?? []).filter((p) => p.empresa === e.id && p.estado === 'ACTIVO').reduce((t, p) => t + p.comprobantes_restantes, 0)
    return [
      { titulo: 'Empresa', celda: (e) => e.razon_social, orden: (e) => e.razon_social },
      { titulo: 'RNC', celda: (e) => <span className="whitespace-nowrap">{documento(e.rnc)}</span>, orden: (e) => e.rnc },
      { titulo: 'Plan', celda: (e) => (suscripciones.data ? plan(e) : enCamino(suscripciones.error)), orden: plan },
      { titulo: 'Comprobantes que le quedan', celda: (e) => (paquetes.data ? numero(cantidad(e)) : enCamino(paquetes.error)), orden: cantidad, derecha: true },
      { titulo: 'Estado', celda: (e) => <Estado de={ESTADOS_EMPRESA} valor={e.estado} />, orden: (e) => e.estado },
    ]
  }, [suscripciones.data, suscripciones.error, paquetes.data, paquetes.error, nombres])

  return (
    <>
      <Encabezado titulo="Empresas" texto="Clientes que facturan con DerejFact. Pulsa un nombre para ver su plan, sus claves y sus personas.">
        <Boton icono={UserPlus} onClick={() => ir('/empresas/nueva')}>Nuevo cliente</Boton>
      </Encabezado>
      <Tabla
        consulta={{ ...empresas, data: empresas.data?.filter((e) => !estado || e.estado === estado) }}
        columnas={columnas}
        clave={(e) => e.id}
        buscar={(e) => `${e.razon_social} ${e.nombre_comercial} ${e.rnc}`}
        pista="Buscar por nombre o RNC"
        filtros={<Filtro etiqueta="Estado" valor={estado} alCambiar={setEstado} opciones={ESTADOS_EMPRESA} todos="Todos los estados" />}
        alAbrir={(e) => setQ({ ver: e.id })}
        vacio="No hay empresas con este filtro."
        acciones={(e) => (
          <>
            <BotonIcono etiqueta={`Editar ${e.razon_social}`} icono={Pencil} onClick={() => setEditar(e)} />
            <BotonIcono etiqueta={`Dar de baja ${e.razon_social}`} icono={ArchiveX} peligro onClick={() => setBaja(e)} />
          </>
        )}
      />
      {abierta && !editar && <FichaEmpresa empresa={abierta} alEditar={() => setEditar(abierta)} alCerrar={() => setQ({}, { replace: true })} />}
      {editar && <FormEmpresa empresa={editar} alCerrar={() => setEditar(null)} />}
      {baja && (
        <Confirmar
          titulo={`Dar de baja «${baja.razon_social}»`}
          texto="Desaparece de la lista y deja de poder facturar. Sus comprobantes se conservan. Desde el panel no se puede reactivar; si es algo temporal, edítala y ponla como suspendida."
          boton="Dar de baja"
          peligro
          cargando={darBaja.isPending}
          alConfirmar={() => darBaja.mutate(undefined)}
          alCerrar={() => setBaja(null)}
        />
      )}
    </>
  )
}
