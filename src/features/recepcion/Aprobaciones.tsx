import { Download, X } from 'lucide-react'
import { api } from '@/api/cliente'
import { ESTADOS_APROBACION } from '@/api/constantes'
import { useCambio } from '@/api/consultas'
import type { Aprobacion } from '@/api/tipos'
import { Boton, BotonIcono, Encabezado, Estado, Etiqueta, Nota, SiNo } from '@/components/basicos'
import { Periodo } from '@/components/Fechas'
import { Filtro, Paginas, Tabla, type Columna } from '@/components/Tabla'
import { fechaHora } from '@/lib/formato'
import { documento } from '@/lib/mascaras'
import { POR_PAGINA, usePaginada } from './usePaginada'

const RUTA = '/aprobaciones-recibidas/'
const CAMPOS = ['estado', 'desde', 'hasta'] as const

const COLUMNAS: Columna<Aprobacion>[] = [
  { titulo: 'e-NCF', celda: (a) => a.encf },
  { titulo: 'Comprador', celda: (a) => documento(a.rnc_comprador) },
  {
    titulo: 'Respuesta',
    celda: (a) => (
      <span className="inline-flex flex-wrap gap-1">
        <Estado de={ESTADOS_APROBACION} valor={a.estado} />
        {a.contradictoria && <Etiqueta tono="aviso">También respondió lo contrario</Etiqueta>}
      </span>
    ),
  },
  { titulo: 'Motivo', celda: (a) => <span className="line-clamp-3 max-w-80">{a.motivo || '—'}</span> },
  { titulo: 'Firma', celda: (a) => <SiNo valor={a.firmante_verificado} si="Verificada" no="Sin verificar" /> },
  { titulo: 'Recibida', celda: (a) => fechaHora(a.recibida_at) },
]

/** Lo que los compradores respondieron sobre los comprobantes que emitió la empresa. */
export default function Aprobaciones() {
  const { f, consulta, cambiar, pagina, paginas, hayFiltros, limpiar } = usePaginada<Aprobacion>(RUTA, CAMPOS, (v) => ({
    estado: v.estado,
    recibida_desde: v.desde,
    recibida_hasta: v.hasta,
  }))
  const xml = useCambio((a: Aprobacion) => api.descargar(`${RUTA}${a.id}/xml/`, `aprobacion-${a.encf}.xml`), { rutas: [] })
  return (
    <>
      <Encabezado titulo="Respuestas de compradores" texto="Lo que tus compradores aprobaron o rechazaron. El comprobante no cambia de estado por esto." />
      <div className="mb-4">
        <Nota tono="aviso">Antes de emitir una nota de crédito por un rechazo, compruébalo en la Oficina Virtual de la DGII o con el cliente: no está verificado quién firmó.</Nota>
      </div>
      <Tabla
        consulta={{ ...consulta, data: consulta.data?.results } as never}
        columnas={COLUMNAS}
        clave={(a) => a.id}
        filtros={
          <>
            <Filtro etiqueta="Respuesta" valor={f.estado!} alCambiar={(estado) => cambiar({ estado })} opciones={ESTADOS_APROBACION} todos="Todas las respuestas" />
            <Periodo desde={f.desde!} hasta={f.hasta!} alCambiar={(desde, hasta) => cambiar({ desde, hasta })} />
            {hayFiltros && <Boton variante="suave" icono={X} onClick={limpiar}>Quitar filtros</Boton>}
          </>
        }
        vacio={hayFiltros ? 'No hay respuestas con estos filtros.' : 'Ningún comprador ha respondido todavía.'}
        porPagina={POR_PAGINA}
        total={consulta.data?.count}
        acciones={(a) => <BotonIcono etiqueta={`Descargar el XML de ${a.encf}`} icono={Download} onClick={() => xml.mutate(a)} />}
      />
      {paginas > 1 && <div className="mt-3 flex justify-end text-tenue"><Paginas actual={pagina} total={paginas} ir={(p) => cambiar({ pagina: p ? String(p + 1) : '' })} /></div>}
    </>
  )
}
