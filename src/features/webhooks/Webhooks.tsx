import { History, Pencil, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { z } from 'zod'
import { api } from '@/api/cliente'
import { EVENTOS_WEBHOOK, textoDe } from '@/api/constantes'
import { useCambio, useEmpresas, useLista, useNombres } from '@/api/consultas'
import type { Webhook, WebhookEntrega } from '@/api/tipos'
import { Boton, BotonIcono, Encabezado, Etiqueta, Nota, SiNo } from '@/components/basicos'
import { Confirmar, Dialogo } from '@/components/Dialogo'
import { Casilla, Formulario, Grupo, Lista, Texto, useFormulario } from '@/components/Formulario'
import { Filtro, Tabla, type Columna } from '@/components/Tabla'
import { fechaHora } from '@/lib/formato'
import { documento } from '@/lib/mascaras'
import { requerido } from '@/lib/validar'

const RUTA = '/webhooks/'

/** Avisos que la API manda al sistema de cada cliente. */
export default function Webhooks() {
  const webhooks = useLista<Webhook>(RUTA)
  const nombres = useNombres()
  const empresas = useEmpresas()
  const [empresa, setEmpresa] = useState('')
  const [editar, setEditar] = useState<Webhook | 'nuevo' | null>(null)
  const [entregas, setEntregas] = useState<Webhook | null>(null)
  const [borrar, setBorrar] = useState<Webhook | null>(null)
  const [creado, setCreado] = useState<Webhook | null>(null)
  const borrando = useCambio(() => api.borrar(`${RUTA}${borrar!.id}/`), { rutas: [RUTA], exito: 'Webhook borrado', alTerminar: () => setBorrar(null) })
  const columnas = useMemo<Columna<Webhook>[]>(
    () => [
      { titulo: 'Empresa', celda: (w) => nombres.empresa(w.empresa), orden: (w) => nombres.empresa(w.empresa) },
      { titulo: 'Nombre', celda: (w) => w.nombre, orden: (w) => w.nombre },
      { titulo: 'Dirección', celda: (w) => <span className="break-all">{w.url}</span> },
      { titulo: 'Avisos', celda: (w) => w.eventos.map((e) => textoDe(EVENTOS_WEBHOOK, e)).join(', ') },
      { titulo: 'Último envío', celda: (w) => (w.ultimo_intento_at ? `${fechaHora(w.ultimo_intento_at)} · HTTP ${w.ultimo_http_status ?? '—'}` : 'Ninguno') },
      { titulo: 'Estado', celda: (w) => <SiNo valor={w.activo} /> },
    ],
    [nombres],
  )
  return (
    <>
      <Encabezado titulo="Webhooks" texto="Avisos que la API envía al sistema de cada cliente cuando pasa algo.">
        <Boton icono={Plus} onClick={() => setEditar('nuevo')}>Nuevo webhook</Boton>
      </Encabezado>
      <Tabla
        consulta={{ ...webhooks, isPending: webhooks.isPending || nombres.cargando, data: webhooks.data?.filter((w) => !empresa || w.empresa === empresa) }}
        columnas={columnas}
        clave={(w) => w.id}
        buscar={(w) => `${nombres.empresa(w.empresa)} ${w.nombre} ${w.url}`}
        pista="Buscar por empresa, nombre o dirección"
        filtros={<Filtro etiqueta="Empresa" valor={empresa} alCambiar={setEmpresa} opciones={(empresas.data ?? []).map((e) => ({ valor: e.id, texto: `${e.razon_social} · ${documento(e.rnc)}` }))} todos="Todas las empresas" />}
        vacio="No hay webhooks con este filtro."
        acciones={(w) => (
          <>
            <BotonIcono etiqueta={`Ver los envíos de ${w.nombre}`} icono={History} onClick={() => setEntregas(w)} />
            <BotonIcono etiqueta={`Editar ${w.nombre}`} icono={Pencil} onClick={() => setEditar(w)} />
            <BotonIcono etiqueta={`Borrar ${w.nombre}`} icono={Trash2} peligro onClick={() => setBorrar(w)} />
          </>
        )}
      />
      {editar && <FormWebhook webhook={editar === 'nuevo' ? undefined : editar} alCrear={setCreado} alCerrar={() => setEditar(null)} />}
      {entregas && <Entregas webhook={entregas} alCerrar={() => setEntregas(null)} />}
      {creado && <Secreto webhook={creado} alCerrar={() => setCreado(null)} />}
      {borrar && (
        <Confirmar
          titulo="Borrar webhook"
          texto={`«${borrar.nombre}» dejará de recibir avisos y se borra su historial de envíos. Para pausarlo sin perderlo, edítalo y desactívalo.`}
          boton="Borrar"
          peligro
          cargando={borrando.isPending}
          alConfirmar={() => borrando.mutate(undefined)}
          alCerrar={() => setBorrar(null)}
        />
      )}
    </>
  )
}

const esquema = z.object({
  empresa: requerido('Elige una empresa.'),
  nombre: requerido(undefined, 100),
  url: requerido('Escribe la dirección.', 500).refine((v) => v.startsWith('https://'), 'Tiene que empezar por https://'),
  eventos: z.array(z.string()).min(1, 'Elige al menos un aviso.'),
  activo: z.boolean(),
})

function FormWebhook({ webhook: w, alCrear, alCerrar }: { webhook?: Webhook; alCrear: (w: Webhook) => void; alCerrar: () => void }) {
  const empresas = useEmpresas()
  const form = useFormulario({
    esquema,
    inicial: { empresa: w?.empresa ?? '', nombre: w?.nombre ?? '', url: w?.url ?? '', eventos: w?.eventos ?? [], activo: w?.activo ?? true },
  })
  const guardar = useCambio((d: object) => (w ? api.patch<Webhook>(`${RUTA}${w.id}/`, d) : api.post<Webhook>(RUTA, d)), {
    rutas: [RUTA],
    exito: w ? 'Webhook actualizado' : 'Webhook creado',
    alTerminar: (r) => {
      if (!w) alCrear(r)
      alCerrar()
    },
    silenciarError: true,
  })
  // Un webhook antiguo puede tener eventos que ya no se ofrecen: se conservan a la vista.
  const eventos = [...EVENTOS_WEBHOOK, ...(w?.eventos ?? []).filter((e) => !EVENTOS_WEBHOOK.some((o) => o.valor === e)).map((e) => ({ valor: e, texto: e }))]
  return (
    <Dialogo titulo={w ? 'Editar webhook' : 'Nuevo webhook'} texto={w?.nombre} alCerrar={alCerrar} ancho="sm:max-w-2xl">
      <Formulario
        form={form}
        alCancelar={alCerrar}
        // La empresa no se puede cambiar después de crearlo.
        alEnviar={({ empresa, activo, ...v }) => guardar.mutateAsync(w ? { ...v, activo } : { ...v, empresa })}
      >
        {!w && <Lista nombre="empresa" etiqueta="Empresa" ancho consulta={empresas} vacio="Elige una empresa" opciones={(empresas.data ?? []).filter((e) => e.activa).map((e) => ({ valor: e.id, texto: `${e.razon_social} · ${documento(e.rnc)}` }))} />}
        <Texto nombre="nombre" etiqueta="Nombre" ancho />
        <Texto nombre="url" etiqueta="Dirección que recibe los avisos" type="url" ancho ayuda="https y pública, sin usuario ni clave." />
        <Grupo nombre="eventos" titulo="Qué avisos recibe">
          {eventos.map((e) => <Casilla key={e.valor} nombre="eventos" valor={e.valor} etiqueta={e.texto} />)}
        </Grupo>
        {w && <div className="sm:col-span-2"><Casilla nombre="activo" etiqueta="Activo" ayuda="Desactivado no recibe avisos." /></div>}
      </Formulario>
    </Dialogo>
  )
}

function Entregas({ webhook: w, alCerrar }: { webhook: Webhook; alCerrar: () => void }) {
  const entregas = useLista<WebhookEntrega>(`${RUTA}${w.id}/entregas/`)
  return (
    <Dialogo titulo="Envíos" texto={w.nombre} alCerrar={alCerrar} ancho="sm:max-w-3xl">
      <Tabla
        consulta={entregas}
        columnas={[
          { titulo: 'Fecha', celda: (e) => fechaHora(e.creado_at) },
          { titulo: 'Aviso', celda: (e) => textoDe(EVENTOS_WEBHOOK, e.evento) },
          { titulo: 'Intentos', celda: (e) => e.intentos },
          { titulo: 'Resultado', celda: (e) => <Etiqueta tono={e.estado === 'ENTREGADO' ? 'ok' : e.estado === 'FALLIDO' ? 'mal' : 'aviso'}>{e.estado}</Etiqueta> },
          { titulo: 'Detalle', celda: (e) => e.error_mensaje || (e.ultimo_http_status ? `HTTP ${e.ultimo_http_status}` : '—') },
        ]}
        clave={(e) => e.id}
        porPagina={10}
        vacio="Todavía no se le ha enviado nada."
      />
    </Dialogo>
  )
}

/** El secreto solo llega al crear. */
function Secreto({ webhook: w, alCerrar }: { webhook: Webhook; alCerrar: () => void }) {
  const [copiado, setCopiado] = useState<boolean | null>(null)
  const copiar = () => navigator.clipboard.writeText(w.secret ?? '').then(() => setCopiado(true), () => setCopiado(false))
  return (
    <Dialogo titulo="Guarda este secreto ahora" texto={w.nombre} alCerrar={alCerrar} fijo>
      <p className="rounded-lg border bg-muted p-4 font-mono text-sm break-all select-all">{w.secret}</p>
      <div className="my-4">
        <Nota tono="aviso">Es la única vez que se muestra. Entrégaselo a la empresa: lo necesita para comprobar la firma de cada aviso.</Nota>
      </div>
      {copiado === false && <p role="alert" className="mb-3 text-mal">El navegador no dejó copiar. Selecciona el texto y cópialo a mano.</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <Boton variante="borde" onClick={alCerrar}>Ya lo guardé</Boton>
        <Boton onClick={copiar}>{copiado ? 'Copiado' : 'Copiar'}</Boton>
      </div>
    </Dialogo>
  )
}
