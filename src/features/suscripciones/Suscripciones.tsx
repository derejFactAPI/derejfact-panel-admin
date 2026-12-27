import { Pencil, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { CICLOS, ESTADOS_SUSCRIPCION, textoDe } from '@/api/constantes'
import { useNombres, useSuscripciones } from '@/api/consultas'
import type { Suscripcion } from '@/api/tipos'
import { Boton, BotonIcono, Encabezado, Estado } from '@/components/basicos'
import { Filtro, Tabla, type Columna } from '@/components/Tabla'
import { fecha } from '@/lib/formato'
import { FormSuscripcion } from './FormSuscripcion'

export default function Suscripciones() {
  const suscripciones = useSuscripciones()
  const nombres = useNombres()
  const [q, setQ] = useSearchParams()
  const [editar, setEditar] = useState<Suscripcion | 'nueva' | null>(q.has('nueva') ? 'nueva' : null)
  const [estado, setEstado] = useState('')
  const columnas = useMemo<Columna<Suscripcion>[]>(
    () => [
      { titulo: 'Empresa', celda: (s) => nombres.empresa(s.empresa), orden: (s) => nombres.empresa(s.empresa) },
      { titulo: 'Plan', celda: (s) => nombres.plan(s.plan), orden: (s) => nombres.plan(s.plan) },
      { titulo: 'Cómo paga', celda: (s) => textoDe(CICLOS, s.ciclo), orden: (s) => s.ciclo },
      { titulo: 'Renueva', celda: (s) => fecha(s.fecha_renovacion), orden: (s) => s.fecha_renovacion },
      {
        titulo: 'Estado',
        celda: (s) => (
          <>
            <Estado de={ESTADOS_SUSCRIPCION} valor={s.estado} />
            {s.estado === 'ACTIVA' && !s.esta_activa && <span className="mt-0.5 block text-[13px] font-semibold text-mal">Pasó su fecha</span>}
          </>
        ),
        orden: (s) => s.estado,
      },
    ],
    [nombres],
  )
  const cerrar = () => {
    setEditar(null)
    if (q.size) setQ({}, { replace: true })
  }
  return (
    <>
      <Encabezado titulo="Suscripciones" texto="Qué plan tiene cada empresa y cuándo se renueva.">
        <Boton icono={Plus} onClick={() => setEditar('nueva')}>Nueva suscripción</Boton>
      </Encabezado>
      <Tabla
        consulta={{ ...suscripciones, isPending: suscripciones.isPending || nombres.cargando, data: suscripciones.data?.filter((s) => !estado || s.estado === estado) }}
        columnas={columnas}
        clave={(s) => s.id}
        buscar={(s) => `${nombres.empresa(s.empresa)} ${nombres.rnc(s.empresa)} ${nombres.plan(s.plan)}`}
        pista="Buscar por empresa, RNC o plan"
        filtros={<Filtro etiqueta="Estado" valor={estado} alCambiar={setEstado} opciones={ESTADOS_SUSCRIPCION} todos="Todos los estados" />}
        vacio="No hay suscripciones con este filtro."
        acciones={(s) => <BotonIcono etiqueta={`Editar la suscripción de ${nombres.empresa(s.empresa)}`} icono={Pencil} onClick={() => setEditar(s)} />}
      />
      {editar && <FormSuscripcion suscripcion={editar === 'nueva' ? undefined : editar} empresa={q.get('empresa') ?? ''} alCerrar={cerrar} />}
    </>
  )
}
