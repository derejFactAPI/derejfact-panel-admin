import { useQuery } from '@tanstack/react-query'
import { Upload } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '@/api/cliente'
import { CICLOS, ESTADOS_EMPRESA, ESTADOS_SUSCRIPCION, textoDe } from '@/api/constantes'
import { useEmpresas, useNombres, usePaquetes, useSecuenciales, useSuscripciones } from '@/api/consultas'
import type { Empresa, EmpresaDetalle } from '@/api/tipos'
import { useSesion } from '@/app/sesion'
import { Aislar } from '@/components/Aislar'
import { Boton, Dato, Encabezado, Estado, Nota, Uso } from '@/components/basicos'
import { Carga, EsqueletoDatos } from '@/components/Cargas'
import { sirve } from '@/features/paquetes/vigentes'
import { fecha, numero } from '@/lib/formato'
import { documento } from '@/lib/mascaras'
import { FormCertificado } from './FormCertificado'

/** Portada del administrador: sus datos, su certificado y lo que le queda. La API solo le entrega su empresa. */
export default function MiEmpresa() {
  const { usuario } = useSesion()
  const empresas = useEmpresas()
  return (
    <>
      <Encabezado titulo={usuario?.nombre ? `Hola, ${usuario.nombre}` : 'Mi empresa'} texto="Así está tu empresa en DerejFact." />
      <Carga de={empresas} esqueleto={<EsqueletoDatos filas={5} />}>
        {() => {
          const empresa = empresas.data!.find((e) => e.id === usuario?.empresa)
          return empresa ? <Ficha empresa={empresa} /> : (
            <Nota tono="aviso" titulo="Tu usuario no tiene una empresa activa">Pide al soporte de DerejFact que lo revise.</Nota>
          )
        }}
      </Carga>
    </>
  )
}

function Ficha({ empresa }: { empresa: Empresa }) {
  const detalle = useQuery({ queryKey: ['empresa', empresa.id], queryFn: () => api.get<EmpresaDetalle>(`/empresas/${empresa.id}/`) })
  const [cargando, setCargando] = useState(false)
  const vence = detalle.data?.certificado_vence_at
  const vencido = !!vence && new Date(vence) < new Date()
  return (
    <div className="grid max-w-5xl gap-x-12 gap-y-10 lg:grid-cols-2">
      <section>
        <h2 className="mb-2 text-lg font-bold">{empresa.razon_social}</h2>
        <dl>
          <Dato nombre="RNC">{documento(empresa.rnc)}</Dato>
          {empresa.nombre_comercial && <Dato nombre="Nombre comercial">{empresa.nombre_comercial}</Dato>}
          <Dato nombre="Estado"><Estado de={ESTADOS_EMPRESA} valor={empresa.estado} /></Dato>
          <Dato nombre="Cliente desde">{fecha(empresa.creado_at)}</Dato>
          <Dato nombre="Certificado digital">
            {detalle.isPending ? 'Consultando…' : detalle.error ? 'No se pudo consultar' : vence ? (
              <span className={vencido || detalle.data?.certificado_vence_pronto ? 'text-mal' : undefined}>{vencido ? 'Venció' : 'Vence'} el {fecha(vence)}</span>
            ) : 'Sin cargar'}
          </Dato>
        </dl>
        <div className="mt-4">
          <Boton variante="borde" icono={Upload} onClick={() => setCargando(true)}>{vence ? 'Cambiar certificado' : 'Cargar certificado'}</Boton>
        </div>
        {cargando && <FormCertificado empresa={empresa.id} alCerrar={() => setCargando(false)} />}
      </section>
      <section>
        <h2 className="mb-2 text-lg font-bold">Plan y saldo</h2>
        <Aislar que="tu plan"><Plan empresa={empresa.id} /></Aislar>
        <Aislar que="tus secuencias"><Secuencias /></Aislar>
      </section>
    </div>
  )
}

function Plan({ empresa }: { empresa: string }) {
  const suscripciones = useSuscripciones()
  const paquetes = usePaquetes()
  const nombres = useNombres()
  return (
    <Carga de={[suscripciones, paquetes]} esqueleto={<EsqueletoDatos filas={4} />}>
      {() => {
        const propias = suscripciones.data!.filter((s) => s.empresa === empresa)
        const s = propias.find((x) => x.esta_activa) ?? propias[0]
        if (!s) return <p className="text-tenue">Todavía no tienes suscripción, así que no puedes facturar.</p>
        const activos = paquetes.data!.filter((p) => p.empresa === empresa && sirve(p, s.dias_gracia))
        const suma = (campo: 'total_comprobantes' | 'comprobantes_usados' | 'comprobantes_restantes') => activos.reduce((t, p) => t + p[campo], 0)
        return (
          <dl>
            <Dato nombre="Plan">{nombres.plan(s.plan)}</Dato>
            <Dato nombre="Suscripción"><Estado de={ESTADOS_SUSCRIPCION} valor={s.estado} /></Dato>
            <Dato nombre="Cómo pagas">{textoDe(CICLOS, s.ciclo)}</Dato>
            <Dato nombre="Renueva">{fecha(s.fecha_renovacion)}</Dato>
            <Dato nombre="Comprobantes que te quedan">{numero(suma('comprobantes_restantes'))}</Dato>
            {activos.length > 0 && <Dato nombre="Usados"><Uso usado={suma('comprobantes_usados')} total={suma('total_comprobantes')} /></Dato>}
          </dl>
        )
      }}
    </Carga>
  )
}

/** Solo aparece cuando hay algo que revisar. */
function Secuencias() {
  const secuenciales = useSecuenciales()
  const revisar = secuenciales.data?.filter((s) => s.bloqueado || s.casi_agotado) ?? []
  if (!revisar.length) return null
  return (
    <div className="mt-5">
      <Nota tono="aviso" titulo={revisar.length === 1 ? '1 secuencia necesita tu atención' : `${revisar.length} secuencias necesitan tu atención`}>
        <Link to="/secuenciales" className="font-semibold underline">Ver secuenciales</Link>
      </Nota>
    </div>
  )
}
