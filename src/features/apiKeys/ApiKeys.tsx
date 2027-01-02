import { Ban, Eye, KeyRound, Pencil, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { api } from '@/api/cliente'
import { PERMISOS, textoDe, VENTANAS } from '@/api/constantes'
import { useApiKeys, useCambio } from '@/api/consultas'
import type { ApiKey } from '@/api/tipos'
import { Boton, BotonIcono, Dato, Encabezado, Etiqueta, Seccion } from '@/components/basicos'
import { Item, ItemContent, ItemGroup, ItemTitle } from '@/components/ui/item'
import { Confirmar, Dialogo } from '@/components/Dialogo'
import { Filtro, Tabla, type Columna } from '@/components/Tabla'
import { fecha, fechaHora, numero } from '@/lib/formato'
import { EditarPermisos } from './EditarPermisos'
import { NuevaKey } from './NuevaKey'
import { Token } from './Token'

type EstadoKey = 'activa' | 'expirada' | 'revocada' | 'inactiva'
const ESTADOS = [
  { valor: 'activa', texto: 'Activa', tono: 'ok' as const },
  { valor: 'expirada', texto: 'Expirada', tono: 'aviso' as const },
  { valor: 'revocada', texto: 'Revocada', tono: 'mal' as const },
  { valor: 'inactiva', texto: 'Inactiva', tono: 'neutro' as const },
]
const estadoDe = (k: ApiKey): EstadoKey =>
  k.revocado_at ? 'revocada' : !k.activa ? 'inactiva' : k.expira_at && new Date(k.expira_at) <= new Date() ? 'expirada' : 'activa'

function EstadoDeKey({ k }: { k: ApiKey }) {
  const e = ESTADOS.find((x) => x.valor === estadoDe(k))!
  return <Etiqueta tono={e.tono}>{e.texto}</Etiqueta>
}

/** Una clave sin este permiso crea facturas que nunca llegan a la DGII. */
const noEmite = (k: ApiKey) => k.scopes.includes('comprobantes:crear') && !k.scopes.includes('comprobantes:emitir')

const COLUMNAS: Columna<ApiKey>[] = [
  { titulo: 'Nombre', celda: (k) => k.nombre, orden: (k) => k.nombre },
  { titulo: 'Empresa', celda: (k) => k.empresa_detalle?.razon_social ?? '—', orden: (k) => k.empresa_detalle?.razon_social ?? '' },
  { titulo: 'Último uso', celda: (k) => (k.ultimo_uso_at ? fechaHora(k.ultimo_uso_at) : 'Sin usar'), orden: (k) => k.ultimo_uso_at ?? '' },
  { titulo: 'Vence', celda: (k) => (k.expira_at ? fecha(k.expira_at) : 'No vence'), orden: (k) => k.expira_at ?? '9' },
  {
    titulo: 'Estado',
    celda: (k) => (
      <>
        <EstadoDeKey k={k} />
        {noEmite(k) && <span className="mt-0.5 block text-[13px] font-semibold text-mal">No puede emitir a la DGII</span>}
      </>
    ),
    orden: estadoDe,
  },
]

export default function ApiKeys() {
  const keys = useApiKeys()
  const [q, setQ] = useSearchParams()
  const [creando, setCreando] = useState(q.has('nueva'))
  const [ver, setVer] = useState<ApiKey | null>(null)
  const [revocar, setRevocar] = useState<ApiKey | null>(null)
  const [rotar, setRotar] = useState<ApiKey | null>(null)
  const [permisos, setPermisos] = useState<ApiKey | null>(null)
  const [nueva, setNueva] = useState<ApiKey | null>(null)
  const [estado, setEstado] = useState('')

  const revocando = useCambio((motivo: string) => api.post(`/api-keys/${revocar!.id}/revocar/`, { motivo }), {
    rutas: ['/api-keys/'],
    exito: 'API Key revocada',
    alTerminar: () => setRevocar(null),
  })
  const rotando = useCambio(() => api.post<ApiKey>(`/api-keys/${rotar!.id}/rotar/`, { nombre: rotar!.nombre }), {
    rutas: ['/api-keys/'],
    alTerminar: (k) => {
      setRotar(null)
      setNueva(k)
    },
  })
  const cerrarNueva = () => {
    setCreando(false)
    if (q.size) setQ({}, { replace: true })
  }

  return (
    <>
      <Encabezado titulo="API Keys" texto="Cada punto de venta se conecta a DerejFact con su propia clave.">
        <Boton icono={KeyRound} onClick={() => setCreando(true)}>Nueva API Key</Boton>
      </Encabezado>
      <Tabla
        consulta={{ ...keys, data: keys.data?.filter((k) => !estado || estadoDe(k) === estado) }}
        columnas={COLUMNAS}
        clave={(k) => k.id}
        buscar={(k) => `${k.nombre} ${k.empresa_detalle?.razon_social} ${k.empresa_detalle?.rnc}`}
        pista="Buscar por nombre, empresa o RNC"
        filtros={<Filtro etiqueta="Estado" valor={estado} alCambiar={setEstado} opciones={ESTADOS} todos="Todos los estados" />}
        alAbrir={setVer}
        vacio="Todavía no hay claves. Crea la primera para conectar un punto de venta."
        acciones={(k) => (
          <>
            <BotonIcono etiqueta={`Ver ${k.nombre}`} icono={Eye} onClick={() => setVer(k)} />
            <BotonIcono etiqueta={`Cambiar permisos de ${k.nombre}`} icono={Pencil} disabled={!!k.revocado_at} onClick={() => setPermisos(k)} />
            <BotonIcono etiqueta={`Rotar ${k.nombre}`} icono={RefreshCw} disabled={!!k.revocado_at} onClick={() => setRotar(k)} />
            <BotonIcono etiqueta={`Revocar ${k.nombre}`} icono={Ban} peligro disabled={!!k.revocado_at} onClick={() => setRevocar(k)} />
          </>
        )}
      />

      {creando && (
        <NuevaKey
          empresa={q.get('empresa') ?? ''}
          alCerrar={cerrarNueva}
          alCrear={(k) => {
            cerrarNueva()
            setNueva(k)
          }}
        />
      )}
      {permisos && <EditarPermisos apiKey={permisos} alCerrar={() => setPermisos(null)} />}
      {nueva && <Token apiKey={nueva} alCerrar={() => setNueva(null)} />}
      {revocar && (
        <Confirmar
          titulo={`Revocar «${revocar.nombre}»`}
          texto="El punto de venta que usa esta clave deja de funcionar al instante y no se puede deshacer. Los webhooks que registró siguen activos."
          motivo="Motivo"
          boton="Revocar clave"
          peligro
          cargando={revocando.isPending}
          alConfirmar={(m) => revocando.mutate(m)}
          alCerrar={() => setRevocar(null)}
        />
      )}
      {rotar && (
        <Confirmar
          titulo={`Rotar «${rotar.nombre}»`}
          texto="Se crea una clave nueva con los mismos permisos y la actual deja de funcionar al instante. Tendrás que poner la nueva en el punto de venta."
          boton="Rotar clave"
          peligro
          cargando={rotando.isPending}
          alConfirmar={() => rotando.mutate(undefined)}
          alCerrar={() => setRotar(null)}
        />
      )}
      {ver && (
        <Dialogo tipo="lateral" titulo={ver.nombre} texto={ver.empresa_detalle?.razon_social} alCerrar={() => setVer(null)}>
          <dl>
            <Dato nombre="Estado"><EstadoDeKey k={ver} /></Dato>
            {ver.revocado_at && <Dato nombre="Revocada">{fechaHora(ver.revocado_at)}</Dato>}
            {ver.revocado_motivo && <Dato nombre="Motivo">{ver.revocado_motivo}</Dato>}
            <Dato nombre="Límite de uso">{numero(ver.rate_limit_cantidad)} peticiones {textoDe(VENTANAS, ver.rate_limit_ventana)}</Dato>
            {ver.allowed_ips?.length > 0 && <Dato nombre="Solo funciona desde">{ver.allowed_ips.join(', ')}</Dato>}
            <Dato nombre="Vence">{ver.expira_at ? fechaHora(ver.expira_at) : 'No vence'}</Dato>
            <Dato nombre="Último uso">{ver.ultimo_uso_at ? `${fechaHora(ver.ultimo_uso_at)}${ver.ultimo_uso_ip ? ` desde ${ver.ultimo_uso_ip}` : ''}` : 'Sin usar'}</Dato>
            <Dato nombre="Creada">{fechaHora(ver.creado_at)}</Dato>
          </dl>
          <Seccion titulo="Qué puede hacer" nivel={3} className="mt-5 shadow-none">
            <ItemGroup className="gap-2">
              {ver.scopes.map((s) => (
                <Item key={s} role="listitem" variant="muted" size="sm">
                  <ItemContent><ItemTitle>{PERMISOS.find((x) => x.valor === s)?.texto ?? s}</ItemTitle></ItemContent>
                </Item>
              ))}
            </ItemGroup>
          </Seccion>
        </Dialogo>
      )}
    </>
  )
}
