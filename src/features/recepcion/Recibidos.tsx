import { useQuery } from '@tanstack/react-query'
import { Download, Eye, FileCheck, X } from 'lucide-react'
import { useState } from 'react'
import { z } from 'zod'
import { api } from '@/api/cliente'
import { ESTADOS_APROBACION, ESTADOS_RESPUESTA, TIPOS_ECF, textoDe } from '@/api/constantes'
import { useCambio } from '@/api/consultas'
import type { Recibido, Respuesta } from '@/api/tipos'
import { Boton, BotonIcono, Dato, Encabezado, Estado, Nota, Seccion, SiNo } from '@/components/basicos'
import { Carga, EsqueletoDatos } from '@/components/Cargas'
import { Dialogo } from '@/components/Dialogo'
import { Periodo } from '@/components/Fechas'
import { Formulario, Lista, Parrafo, useFormulario } from '@/components/Formulario'
import { Filtro, Paginas, Tabla, type Columna } from '@/components/Tabla'
import { dinero, fecha, fechaHora } from '@/lib/formato'
import { documento } from '@/lib/mascaras'
import { enCampo, opcional, requerido } from '@/lib/validar'
import { POR_PAGINA, usePaginada } from './usePaginada'

const RUTA = '/ecf-recibidos/'
const CAMPOS = ['respuesta', 'tipo', 'desde', 'hasta'] as const
/** Los tipos que la API recibe de otros emisores. */
const TIPOS = TIPOS_ECF.filter((t) => ['31', '32', '33', '34', '44', '45'].includes(t.valor))
const CON_RESPUESTA = ['en_envio', 'enviada', 'incierta', 'rechazada_por_dgii']
const POR_RESPONDER = ['sin_responder', 'rechazada_por_dgii']

const COLUMNAS: Columna<Recibido>[] = [
  { titulo: 'Emisor', celda: (e) => e.razon_social_emisor || documento(e.rnc_emisor) },
  { titulo: 'e-NCF', celda: (e) => e.encf },
  { titulo: 'Emitido', celda: (e) => fecha(e.fecha_emision) },
  { titulo: 'Total', celda: (e) => <strong>{dinero(e.monto_total)}</strong>, derecha: true },
  { titulo: 'Firma', celda: (e) => <SiNo valor={e.firmante_verificado} si="Verificada" no="Sin verificar" /> },
  { titulo: 'Respuesta', celda: (e) => <Estado de={ESTADOS_RESPUESTA} valor={e.respuesta} /> },
  { titulo: 'Responder antes del', celda: (e) => (POR_RESPONDER.includes(e.respuesta) ? fecha(e.fecha_limite) : '—') },
]

/** Facturas y notas que otros contribuyentes enviaron a la empresa. */
export default function Recibidos() {
  const { f, consulta, cambiar, pagina, paginas, hayFiltros, limpiar } = usePaginada<Recibido>(RUTA, CAMPOS, (v) => ({
    respuesta: v.respuesta,
    tipo_ecf: v.tipo,
    recibido_desde: v.desde,
    recibido_hasta: v.hasta,
  }))
  const [ver, setVer] = useState<Recibido | null>(null)
  return (
    <>
      <Encabezado titulo="e-CF recibidos" texto="Facturas y notas que tus proveedores enviaron a tu empresa." />
      <Tabla
        consulta={{ ...consulta, data: consulta.data?.results } as never}
        columnas={COLUMNAS}
        clave={(e) => e.id}
        filtros={
          <>
            <Filtro etiqueta="Respuesta" valor={f.respuesta!} alCambiar={(respuesta) => cambiar({ respuesta })} opciones={ESTADOS_RESPUESTA} todos="Todas las respuestas" />
            <Filtro etiqueta="Tipo" valor={f.tipo!} alCambiar={(tipo) => cambiar({ tipo })} opciones={TIPOS} todos="Todos los tipos" />
            <Periodo desde={f.desde!} hasta={f.hasta!} alCambiar={(desde, hasta) => cambiar({ desde, hasta })} />
            {hayFiltros && <Boton variante="suave" icono={X} onClick={limpiar}>Quitar filtros</Boton>}
          </>
        }
        vacio={hayFiltros ? 'No hay comprobantes con estos filtros.' : 'Todavía no te han enviado ningún e-CF.'}
        porPagina={POR_PAGINA}
        total={consulta.data?.count}
        alAbrir={setVer}
        acciones={(e) => <BotonIcono etiqueta={`Ver ${e.encf}`} icono={Eye} onClick={() => setVer(e)} />}
      />
      {paginas > 1 && <div className="mt-3 flex justify-end text-tenue"><Paginas actual={pagina} total={paginas} ir={(p) => cambiar({ pagina: p ? String(p + 1) : '' })} /></div>}
      {ver && <Ficha registro={consulta.data?.results.find((x) => x.id === ver.id) ?? ver} alCerrar={() => setVer(null)} />}
    </>
  )
}

function Ficha({ registro: e, alCerrar }: { registro: Recibido; alCerrar: () => void }) {
  const [responder, setResponder] = useState(false)
  const xml = useCambio(
    ({ parte, nombre }: { parte: string; nombre: string }) => api.descargar(`${RUTA}${e.id}/${parte}/`, `${nombre}-${e.rnc_emisor}${e.encf}.xml`),
    { rutas: [] },
  )
  return (
    <Dialogo tipo="lateral" titulo={e.encf} texto={e.razon_social_emisor} alCerrar={alCerrar}>
      {!e.firmante_verificado && (
        <div className="mb-5">
          <Nota tono="aviso" titulo="Sin verificar">Nadie ha comprobado quién lo firmó ni quién lo envió: puede ser inventado. No lo pagues sin confirmarlo con el proveedor o en la DGII.</Nota>
        </div>
      )}
      <dl>
        <Dato nombre="RNC del emisor">{documento(e.rnc_emisor)}</Dato>
        <Dato nombre="Tipo">{textoDe(TIPOS_ECF, e.tipo_ecf)}</Dato>
        <Dato nombre="Emitido">{fecha(e.fecha_emision)}</Dato>
        <Dato nombre="Recibido">{fechaHora(e.recibido_at)}</Dato>
        <Dato nombre="Total">{dinero(e.monto_total)}</Dato>
        <Dato nombre="Respuesta"><Estado de={ESTADOS_RESPUESTA} valor={e.respuesta} /></Dato>
        {e.fecha_limite && <Dato nombre="Plazo para responder">{fecha(e.fecha_limite)}</Dato>}
      </dl>
      <div className="mt-5 flex flex-wrap gap-2">
        {POR_RESPONDER.includes(e.respuesta) && <Boton icono={FileCheck} onClick={() => setResponder(true)}>Aprobar o rechazar</Boton>}
        <Boton variante="borde" icono={Download} onClick={() => xml.mutate({ parte: 'xml', nombre: 'ecf' })}>XML</Boton>
        <Boton variante="borde" icono={Download} onClick={() => xml.mutate({ parte: 'acuse', nombre: 'acuse' })}>Acuse</Boton>
      </div>
      {CON_RESPUESTA.includes(e.respuesta) && <Enviada registro={e} />}
      {responder && <FormRespuesta registro={e} alCerrar={() => setResponder(false)} />}
    </Dialogo>
  )
}

/** Lo que ya se respondió y si llegó a la DGII y al proveedor. */
function Enviada({ registro: e }: { registro: Recibido }) {
  const consulta = useQuery({ queryKey: [RUTA, e.id, 'respuesta'], queryFn: () => api.get<Respuesta>(`${RUTA}${e.id}/respuesta/`) })
  const reenviar = useCambio(() => api.post(`${RUTA}${e.id}/respuesta/reenviar/`), { rutas: [RUTA], exito: 'Se está reenviando' })
  const xml = useCambio(() => api.descargar(`${RUTA}${e.id}/respuesta/xml/`, `respuesta-${e.rnc_emisor}${e.encf}.xml`), { rutas: [] })
  const SIN_ENTREGAR = ['sin_direccion', 'requiere_autenticacion', 'direccion_no_permitida', 'rechazada', 'fallida']
  return (
    <Seccion titulo="Tu respuesta" nivel={3} className="mt-6 shadow-none">
      <Carga de={consulta} esqueleto={<EsqueletoDatos filas={3} />}>
        {() => {
          const r = consulta.data!
          return (
            <>
              <dl>
                <Dato nombre="Decisión"><Estado de={ESTADOS_APROBACION} valor={r.estado} /></Dato>
                {r.motivo && <Dato nombre="Motivo">{r.motivo}</Dato>}
                <Dato nombre="Respondida">{fechaHora(r.respondida_at)}</Dato>
              </dl>
              {SIN_ENTREGAR.includes(r.emisor) && (
                <div className="mt-4"><Nota tono="aviso">No se pudo entregar a tu proveedor. Descarga el XML y envíaselo tú.</Nota></div>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                <Boton variante="borde" icono={Download} onClick={() => xml.mutate(undefined)}>XML de la respuesta</Boton>
                {e.respuesta === 'incierta' && <Boton variante="borde" cargando={reenviar.isPending} onClick={() => reenviar.mutate(undefined)}>Reenviar a la DGII</Boton>}
              </div>
            </>
          )
        }}
      </Carga>
    </Seccion>
  )
}

const esquema = z
  .object({ estado: requerido('Elige si apruebas o rechazas.'), motivo: opcional(250) })
  .refine((v) => v.estado !== 'rechazado' || v.motivo, enCampo('motivo', 'Explica por qué lo rechazas.', { falta: true }))

function FormRespuesta({ registro: e, alCerrar }: { registro: Recibido; alCerrar: () => void }) {
  const form = useFormulario({ esquema, inicial: { estado: '', motivo: '' } })
  const estado = form.watch('estado')
  const enviar = useCambio((d: object) => api.post(`${RUTA}${e.id}/responder/`, d), {
    rutas: [RUTA],
    exito: 'Respuesta firmada. Se está enviando.',
    alTerminar: alCerrar,
    silenciarError: true,
  })
  return (
    <Dialogo titulo="Aprobar o rechazar" texto={`${e.encf} · ${e.razon_social_emisor} · ${dinero(e.monto_total)}`} alCerrar={alCerrar}>
      <div className="mb-5">
        <Nota tono="aviso">Se firma y se envía a la DGII. Después no se puede cambiar.{!e.firmante_verificado && ' Este comprobante está sin verificar.'}</Nota>
      </div>
      <Formulario
        form={form}
        boton="Enviar respuesta"
        alCancelar={alCerrar}
        // El motivo solo se admite al rechazar.
        alEnviar={(v) => enviar.mutateAsync(v.estado === 'rechazado' ? v : { estado: v.estado })}
      >
        <Lista nombre="estado" etiqueta="Decisión" ancho vacio="Elige una opción" opciones={[{ valor: 'aceptado', texto: 'Aprobar' }, { valor: 'rechazado', texto: 'Rechazar' }]} />
        {estado === 'rechazado' && <Parrafo nombre="motivo" etiqueta="Motivo del rechazo" ancho ayuda="Lo verá tu proveedor. Máximo 250 caracteres." />}
      </Formulario>
    </Dialogo>
  )
}
