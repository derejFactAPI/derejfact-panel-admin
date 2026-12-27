import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Eye } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { api, ApiError } from '@/api/cliente'
import { ESTADOS_COMPROBANTE, ESTADOS_DGII, textoDe, TIPOS_ECF } from '@/api/constantes'
import { useNombres } from '@/api/consultas'
import type { Comprobante, Pagina } from '@/api/tipos'
import { useSesion } from '@/app/sesion'
import { BotonIcono, Dato, Encabezado, Estado, Nota } from '@/components/basicos'
import { Dialogo } from '@/components/Dialogo'
import { Carga, EsqueletoLista } from '@/components/Cargas'
import { Paginas, Tabla, type Columna } from '@/components/Tabla'
import { dinero, fecha, numero } from '@/lib/formato'

const POR_PAGINA = 50
const comprador = (c: Comprobante) => c.razon_social_comprador || c.rnc_comprador || c.cedula_comprador || 'Consumidor final'

/** Solo consulta: las facturas las crea y emite el punto de venta con su API Key. */
export default function Comprobantes() {
  const nombres = useNombres()
  const superadmin = useSesion().usuario?.rol === 'SUPERADMIN'
  const [pagina, setPagina] = useState(0)
  const [ver, setVer] = useState<Comprobante | null>(null)
  const consulta = useQuery({
    queryKey: ['/comprobantes/', { pagina }],
    queryFn: () => api.get<Pagina<Comprobante>>('/comprobantes/', { page: pagina + 1 }),
    placeholderData: keepPreviousData,
  })
  const columnas = useMemo<Columna<Comprobante>[]>(
    () => [
      { titulo: 'e-NCF', celda: (c) => c.encf || 'Sin asignar', orden: (c) => c.encf },
      { titulo: 'Empresa', celda: (c) => nombres.empresa(c.empresa), orden: (c) => nombres.empresa(c.empresa) },
      { titulo: 'Comprador', celda: comprador, orden: comprador },
      { titulo: 'Emisión', celda: (c) => fecha(c.fecha_emision), orden: (c) => c.fecha_emision },
      { titulo: 'Total', celda: (c) => <strong>{dinero(c.monto_total)}</strong>, orden: (c) => Number(c.monto_total), derecha: true },
      { titulo: 'Estado', celda: (c) => <Estado de={ESTADOS_COMPROBANTE} valor={c.estado} />, orden: (c) => c.estado },
      { titulo: 'DGII', celda: (c) => <Estado de={ESTADOS_DGII} valor={c.estado_dgii} />, orden: (c) => c.estado_dgii },
    ],
    [nombres],
  )
  const e = consulta.error
  // La ruta solo admite API Key: la sesión del panel recibe 401 aunque sea válida.
  const sinPermiso = e instanceof ApiError && (e.estado === 401 || e.estado === 403)
  const paginas = Math.ceil((consulta.data?.count ?? 0) / POR_PAGINA)

  return (
    <>
      <Encabezado titulo="Comprobantes" texto={superadmin ? 'Facturas electrónicas de todas las empresas. Aquí solo se consultan; las emite el punto de venta.' : 'Tus facturas electrónicas. Aquí solo se consultan; las emite tu punto de venta.'} />
      {sinPermiso ? (
        <Nota tono="aviso" titulo="La API todavía no deja ver los comprobantes desde el panel">
          <p className="max-w-[70ch]">Esa ruta solo acepta la API Key de una empresa. Hay que abrirla, en modo consulta, a la sesión del panel. Esta pantalla ya está preparada y funcionará en cuanto la API lo permita.</p>
        </Nota>
      ) : (
        <>
          <Tabla
            consulta={{ ...consulta, isPending: consulta.isPending || nombres.cargando, data: consulta.data?.results } as never}
            columnas={superadmin ? columnas : columnas.filter((c) => c.titulo !== 'Empresa')}
            clave={(c) => c.id}
            buscar={(c) => `${c.encf} ${nombres.empresa(c.empresa)} ${comprador(c)} ${c.rnc_comprador} ${c.monto_total}`}
            pista={paginas > 1 ? 'Buscar en esta página' : 'Buscar por e-NCF, empresa o comprador'}
            alAbrir={setVer}
            vacio="Todavía no se ha emitido ningún comprobante."
            porPagina={POR_PAGINA}
            total={consulta.data?.count}
            acciones={(c) => <BotonIcono etiqueta={`Ver ${c.encf || 'comprobante'}`} icono={Eye} onClick={() => setVer(c)} />}
          />
          {paginas > 1 && <div className="mt-3 flex justify-end text-tenue"><Paginas actual={pagina} total={paginas} ir={setPagina} /></div>}
        </>
      )}
      {ver && <Ficha comprobante={ver} empresa={nombres.empresa(ver.empresa)} alCerrar={() => setVer(null)} />}
    </>
  )
}

function Ficha({ comprobante: c, empresa, alCerrar }: { comprobante: Comprobante; empresa: string; alCerrar: () => void }) {
  const detalle = useQuery({ queryKey: ['/comprobantes/', c.id], queryFn: () => api.get<Comprobante>(`/comprobantes/${c.id}/`) })
  return (
    <Dialogo tipo="lateral" titulo={c.encf || 'Sin e-NCF'} texto={textoDe(TIPOS_ECF, c.tipo_ecf)} alCerrar={alCerrar}>
      <dl>
        <Dato nombre="Estado"><Estado de={ESTADOS_COMPROBANTE} valor={c.estado} /></Dato>
        <Dato nombre="Respuesta de la DGII"><Estado de={ESTADOS_DGII} valor={c.estado_dgii} /></Dato>
        <Dato nombre="Empresa">{empresa}</Dato>
        <Dato nombre="Comprador">{comprador(c)}</Dato>
        <Dato nombre="RNC o cédula">{c.rnc_comprador || c.cedula_comprador || '—'}</Dato>
        <Dato nombre="Emisión">{fecha(c.fecha_emision)}</Dato>
        {c.ncf_modificado && <Dato nombre="Modifica a">{c.ncf_modificado}</Dato>}
        <Dato nombre="TrackId">{c.track_id_dgii || '—'}</Dato>
        <Dato nombre="Gravado">{dinero(c.monto_gravado)}</Dato>
        <Dato nombre="Exento">{dinero(c.monto_exento)}</Dato>
        <Dato nombre="ITBIS">{dinero(c.monto_itbis)}</Dato>
        <Dato nombre="Total"><strong className="text-lg">{dinero(c.monto_total)}</strong></Dato>
      </dl>
      <Link to={`/logs-dgii?comprobante=${c.id}`} className="mt-3 inline-block font-semibold text-marca underline">
        {c.estado_dgii === 'RECHAZADO' ? 'Ver por qué lo rechazó la DGII' : 'Ver las respuestas de la DGII'}
      </Link>
      <h3 className="mt-7 mb-2 text-lg font-bold">Artículos</h3>
      <Carga de={detalle} esqueleto={<EsqueletoLista filas={2} />}>{() => (
        <ul>
          {detalle.data!.detalles?.map((d) => (
            <li key={d.numero_linea} className="flex justify-between gap-4 border-b border-linea py-2.5 last:border-0">
              <div className="min-w-0">
                <p className="font-medium">{d.nombre_item}</p>
                <p className="text-[14px] text-tenue">
                  {numero(Number(d.cantidad))} por {dinero(d.precio_unitario_item)}
                  {Number(d.descuento_monto) > 0 && `, menos ${dinero(d.descuento_monto)}`}
                </p>
              </div>
              <span className="whitespace-nowrap">{dinero(d.monto_item)}</span>
            </li>
          ))}
        </ul>
      )}</Carga>
      {c.observaciones && <p className="mt-4 text-tenue">{c.observaciones}</p>}
    </Dialogo>
  )
}
