import { useQuery } from '@tanstack/react-query'
import { KeyRound, Pencil, Repeat, Upload, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { api } from '@/api/cliente'
import { CICLOS, ESTADOS_EMPRESA, ESTADOS_SUSCRIPCION, textoDe } from '@/api/constantes'
import { useApiKeys, useNombres, usePaquetes, useSuscripciones, useUsuarios } from '@/api/consultas'
import type { Empresa, EmpresaDetalle } from '@/api/tipos'
import { Boton, Dato, Estado, Iniciales, Seccion, SiNo, Uso } from '@/components/basicos'
import { Dialogo } from '@/components/Dialogo'
import { Aislar } from '@/components/Aislar'
import { Carga, EsqueletoDatos, EsqueletoLista } from '@/components/Cargas'
import { Button } from '@/components/ui/button'
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from '@/components/ui/item'
import { Skeleton } from '@/components/ui/skeleton'
import { FormCertificado } from '@/features/miEmpresa/FormCertificado'
import { FormUsuario } from '@/features/usuarios/FormUsuario'
import { fecha } from '@/lib/formato'
import { documento } from '@/lib/mascaras'

export function FichaEmpresa({ empresa, alEditar, alCerrar }: { empresa: Empresa; alEditar: () => void; alCerrar: () => void }) {
  const ir = useNavigate()
  const nombres = useNombres()
  const [creando, setCreando] = useState(false)
  const [cargando, setCargando] = useState(false)
  const detalle = useQuery({ queryKey: ['empresa', empresa.id], queryFn: () => api.get<EmpresaDetalle>(`/empresas/${empresa.id}/`) })
  const suscripciones = useSuscripciones()
  const paquetes = usePaquetes()
  const usuarios = useUsuarios()
  const keys = useApiKeys()

  const suscripcion = suscripciones.data?.find((s) => s.empresa === empresa.id && s.esta_activa) ?? suscripciones.data?.find((s) => s.empresa === empresa.id)
  const activos = paquetes.data?.filter((p) => p.empresa === empresa.id && p.estado === 'ACTIVO') ?? []
  const suma = (campo: 'total_comprobantes' | 'comprobantes_usados') => activos.reduce((t, p) => t + p[campo], 0)
  const personas = usuarios.data?.filter((u) => u.empresa === empresa.id) ?? []
  const claves = keys.data?.filter((k) => k.empresa === empresa.id && k.activa && !k.revocado_at) ?? []
  const vence = detalle.data?.certificado_vence_at

  return (
    <Dialogo tipo="lateral" titulo={empresa.razon_social} texto={`RNC ${documento(empresa.rnc)}`} alCerrar={alCerrar}>
      <div className="mb-5 flex flex-wrap gap-2">
        <Boton variante="borde" icono={Pencil} onClick={alEditar}>Editar</Boton>
        <Boton variante="borde" icono={Repeat} onClick={() => ir(`/suscripciones?nueva&empresa=${empresa.id}`)}>Suscribir</Boton>
        <Boton variante="borde" icono={KeyRound} onClick={() => ir(`/api-keys?nueva&empresa=${empresa.id}`)}>API Key</Boton>
        <Boton variante="borde" icono={Upload} onClick={() => setCargando(true)}>Certificado</Boton>
      </div>
      <dl>
        <Dato nombre="Estado"><Estado de={ESTADOS_EMPRESA} valor={empresa.estado} /></Dato>
        {!empresa.activa && <Dato nombre="Acceso"><SiNo valor={false} no="Bloqueado" /></Dato>}
        {empresa.nombre_comercial && <Dato nombre="Nombre comercial">{empresa.nombre_comercial}</Dato>}
        <Dato nombre="Certificado digital">
          {detalle.isPending ? <Skeleton className="h-5 w-32" /> : detalle.error ? 'No se pudo consultar' : vence ? (
            <span className={detalle.data?.certificado_vence_pronto ? 'text-mal' : undefined}>
              {new Date(vence) < new Date() ? 'Venció' : 'Vence'} el {fecha(vence)}
            </span>
          ) : 'Sin cargar'}
        </Dato>
        <Dato nombre="Cliente desde">{fecha(empresa.creado_at)}</Dato>
      </dl>

      <Seccion titulo="Plan" nivel={3} className="mt-4 shadow-none">
      <Aislar><Carga de={[suscripciones, paquetes]} esqueleto={<EsqueletoDatos filas={4} />}>{() => suscripcion ? (
        <dl>
          <Dato nombre={nombres.plan(suscripcion.plan)}><Estado de={ESTADOS_SUSCRIPCION} valor={suscripcion.estado} /></Dato>
          <Dato nombre="Cómo paga">{textoDe(CICLOS, suscripcion.ciclo)}</Dato>
          <Dato nombre="Renueva">{fecha(suscripcion.fecha_renovacion)}</Dato>
          <Dato nombre="Comprobantes usados">{activos.length ? <Uso usado={suma('comprobantes_usados')} total={suma('total_comprobantes')} /> : <Button asChild variant="link" className="h-auto p-0"><Link to={`/paquetes?nuevo&empresa=${empresa.id}`}>Asignar su primer paquete</Link></Button>}</Dato>
        </dl>
      ) : (
        <p className="text-tenue">Todavía no tiene suscripción, así que no puede facturar.</p>
      )}</Carga></Aislar>
      </Seccion>

      <Seccion titulo="API Keys activas" nivel={3} className="mt-4 shadow-none">
      <Aislar><Carga de={keys} esqueleto={<Skeleton className="h-5 w-40" />}>{() => <p className="text-tenue">{claves.length ? claves.map((k) => k.nombre).join(', ') : 'Ninguna.'}</p>}</Carga></Aislar>

      </Seccion>

      <Seccion titulo="Personas" nivel={3} className="mt-4 shadow-none" accion={<Boton variante="suave" size="sm" icono={UserPlus} onClick={() => setCreando(true)}>Añadir administrador</Boton>}>
      <Aislar><Carga de={usuarios} esqueleto={<EsqueletoLista filas={2} />}>{() => !personas.length ? <p className="text-tenue">Nadie de esta empresa puede entrar todavía.</p> : (
        <ItemGroup className="gap-2">
          {personas.map((u) => (
            <Item key={u.id} role="listitem" variant="outline" size="sm" className="flex-nowrap">
              <ItemMedia><Iniciales nombre={`${u.nombre} ${u.apellido}`.trim() || u.email} /></ItemMedia>
              <ItemContent>
                <ItemTitle>{u.nombre} {u.apellido}</ItemTitle>
                <ItemDescription className="truncate">{u.email}</ItemDescription>
              </ItemContent>
              <ItemActions><SiNo valor={u.is_active} /></ItemActions>
            </Item>
          ))}
        </ItemGroup>
      )}</Carga></Aislar>
      </Seccion>
      {cargando && <FormCertificado empresa={empresa.id} alCerrar={() => setCargando(false)} />}
      {creando && <FormUsuario empresa={empresa.id} alCerrar={() => setCreando(false)} />}
    </Dialogo>
  )
}
