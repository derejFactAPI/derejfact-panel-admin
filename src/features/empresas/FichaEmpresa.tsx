import { useQuery } from '@tanstack/react-query'
import { KeyRound, Pencil, Repeat, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { api } from '@/api/cliente'
import { CICLOS, ESTADOS_EMPRESA, ESTADOS_SUSCRIPCION, textoDe } from '@/api/constantes'
import { useApiKeys, useNombres, usePaquetes, useSuscripciones, useUsuarios } from '@/api/consultas'
import type { Empresa, EmpresaDetalle } from '@/api/tipos'
import { Boton, Dato, Estado, SiNo, Uso } from '@/components/basicos'
import { Dialogo } from '@/components/Dialogo'
import { Aislar } from '@/components/Aislar'
import { Carga, EsqueletoDatos, EsqueletoLista } from '@/components/Cargas'
import { Skeleton } from '@/components/ui/skeleton'
import { FormUsuario } from '@/features/usuarios/FormUsuario'
import { fecha } from '@/lib/formato'
import { documento } from '@/lib/mascaras'

export function FichaEmpresa({ empresa, alEditar, alCerrar }: { empresa: Empresa; alEditar: () => void; alCerrar: () => void }) {
  const ir = useNavigate()
  const nombres = useNombres()
  const [creando, setCreando] = useState(false)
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

      <h3 className="mt-7 mb-1 text-lg font-bold">Plan</h3>
      <Aislar><Carga de={[suscripciones, paquetes]} esqueleto={<EsqueletoDatos filas={4} />}>{() => suscripcion ? (
        <dl>
          <Dato nombre={nombres.plan(suscripcion.plan)}><Estado de={ESTADOS_SUSCRIPCION} valor={suscripcion.estado} /></Dato>
          <Dato nombre="Cómo paga">{textoDe(CICLOS, suscripcion.ciclo)}</Dato>
          <Dato nombre="Renueva">{fecha(suscripcion.fecha_renovacion)}</Dato>
          <Dato nombre="Comprobantes usados">{activos.length ? <Uso usado={suma('comprobantes_usados')} total={suma('total_comprobantes')} /> : <Link to={`/paquetes?nuevo&empresa=${empresa.id}`} className="text-marca underline">Asignar su primer paquete</Link>}</Dato>
        </dl>
      ) : (
        <p className="text-tenue">Todavía no tiene suscripción, así que no puede facturar.</p>
      )}</Carga></Aislar>

      <h3 className="mt-7 mb-1 text-lg font-bold">API Keys activas</h3>
      <Aislar><Carga de={keys} esqueleto={<Skeleton className="h-5 w-40" />}>{() => <p className="text-tenue">{claves.length ? claves.map((k) => k.nombre).join(', ') : 'Ninguna.'}</p>}</Carga></Aislar>

      <div className="mt-7 mb-1 flex items-center justify-between gap-3">
        <h3 className="text-lg font-bold">Personas</h3>
        <Boton variante="suave" icono={UserPlus} onClick={() => setCreando(true)}>Añadir administrador</Boton>
      </div>
      <Aislar><Carga de={usuarios} esqueleto={<EsqueletoLista filas={2} />}>{() => !personas.length ? <p className="text-tenue">Nadie de esta empresa puede entrar todavía.</p> : (
        <ul>
          {personas.map((u) => (
            <li key={u.id} className="flex items-center justify-between gap-3 border-b border-linea py-2.5 last:border-0">
              <div className="min-w-0">
                <p className="font-medium">{u.nombre} {u.apellido}</p>
                <p className="truncate text-[14px] text-tenue">{u.email}</p>
              </div>
              <SiNo valor={u.is_active} />
            </li>
          ))}
        </ul>
      )}</Carga></Aislar>
      {creando && <FormUsuario empresa={empresa.id} alCerrar={() => setCreando(false)} />}
    </Dialogo>
  )
}
