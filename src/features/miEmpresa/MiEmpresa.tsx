import { useQuery } from '@tanstack/react-query'
import { Upload } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '@/api/cliente'
import { CICLOS, ESTADOS_EMPRESA, ESTADOS_SUSCRIPCION, textoDe } from '@/api/constantes'
import { useCompradores, useEmpresas, useNombres, usePaquetes, useSecuenciales, useSuscripciones, useUsuarios } from '@/api/consultas'
import type { Empresa, EmpresaDetalle } from '@/api/tipos'
import { useSesion } from '@/app/sesion'
import { Aislar } from '@/components/Aislar'
import { Boton, Dato, Encabezado, Estado, Nota, Seccion, Uso } from '@/components/basicos'
import { Carga, EsqueletoDatos, EsqueletoLista } from '@/components/Cargas'
import { Button } from '@/components/ui/button'
import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from '@/components/ui/item'
import { Comprobantes, Envios, Indicador, useLogs } from '@/features/dashboard/piezas'
import { acumulado, aceptacionPorDia, enPeriodo, resumenDgii, variacion } from '@/features/dashboard/resumen'
import { sirve } from '@/features/paquetes/vigentes'
import { fecha, numero } from '@/lib/formato'
import { documento } from '@/lib/mascaras'
import { FormCertificado } from './FormCertificado'

/**
 * Portada de las cuentas de empresa. Todo sale de listas que la API ya limita a la empresa de quien entra,
 * así que aquí no se puede ver nada de otra. Al usuario común no le entrega empresa, saldo ni usuarios.
 */
export default function MiEmpresa() {
  const { usuario } = useSesion()
  const admin = usuario?.rol === 'ADMIN_EMPRESA'
  const nombre = usuario?.empresa_detalle?.razon_social
  return (
    <>
      <Encabezado titulo={usuario?.nombre ? `Hola, ${usuario.nombre}` : 'Panel'} texto={nombre ? `Así está ${nombre} en DerejFact.` : 'Así está tu empresa en DerejFact.'} />
      <div className="flex flex-col gap-4 md:gap-6">
        <Aislar que="tus cifras"><Cifras admin={admin} /></Aislar>
        <Aislar que="el conteo de comprobantes"><Comprobantes /></Aislar>
        <div className="empty:hidden"><Aislar que="la gráfica de facturas"><Envios /></Aislar></div>
        {admin && <Aislar que="los datos de tu empresa"><Datos /></Aislar>}
        <Aislar que="tus compradores"><Recientes /></Aislar>
      </div>
    </>
  )
}

function Cifras({ admin }: { admin: boolean }) {
  const compradores = useCompradores()
  const logs = useLogs()
  const [ahora] = useState(() => Date.now())
  const altas = compradores.data?.map((c) => c.creado_at)
  const dgii = logs.data ? resumenDgii(logs.data.results) : null
  const dias = logs.data ? aceptacionPorDia(logs.data.results) : []
  return (
    <section aria-label="Tus cifras" className={admin ? 'grid gap-4 sm:grid-cols-2 xl:grid-cols-4' : 'grid gap-4 sm:grid-cols-2'}>
      {admin && <Disponibles />}
      <Indicador
        titulo="Compradores"
        ruta="/compradores"
        consulta={compradores}
        valor={altas && numero(altas.length)}
        serie={altas && acumulado(altas, ahora)}
        cambio={altas && variacion(altas.length, altas.length - enPeriodo(altas, ahora, 30))}
        contra="registrados, vs. hace un mes"
      />
      <Indicador
        titulo="Aceptación de la DGII"
        ruta="/logs-dgii"
        consulta={logs}
        valor={dgii ? (dgii.aceptacion === null ? 'Sin datos' : `${dgii.aceptacion.toLocaleString('es-DO')}%`) : undefined}
        serie={logs.data && dias}
        cambio={logs.data && (dias.length > 1 ? Math.round(dias.at(-1)! - dias.at(-2)!) : null)}
        unidad=" pts"
        contra="último día, vs. el anterior"
      />
      {admin && <Equipo />}
    </section>
  )
}

function Disponibles() {
  const { usuario } = useSesion()
  const paquetes = usePaquetes()
  const suscripciones = useSuscripciones()
  const propias = suscripciones.data?.filter((s) => s.empresa === usuario?.empresa)
  const s = propias?.find((x) => x.esta_activa) ?? propias?.[0]
  const quedan = paquetes.data && propias && paquetes.data.filter((p) => p.empresa === usuario?.empresa && s && sirve(p, s.dias_gracia)).reduce((t, p) => t + p.comprobantes_restantes, 0)
  return <Indicador titulo="Comprobantes disponibles" ruta="/paquetes" consulta={paquetes} valor={quedan === undefined ? undefined : numero(quedan)} nota={s ? `Renueva el ${fecha(s.fecha_renovacion)}` : 'Sin suscripción'} />
}

function Equipo() {
  const usuarios = useUsuarios()
  return <Indicador titulo="Usuarios" ruta="/usuarios" consulta={usuarios} valor={usuarios.data && numero(usuarios.data.length)} nota={usuarios.data && `Con acceso: ${numero(usuarios.data.filter((u) => u.is_active).length)}`} />
}

/** Datos, certificado y plan: solo para quien administra la empresa. */
function Datos() {
  const { usuario } = useSesion()
  const empresas = useEmpresas()
  return (
    <Carga de={empresas} esqueleto={<EsqueletoDatos filas={5} />}>
      {() => {
        const empresa = empresas.data!.find((e) => e.id === usuario?.empresa)
        return empresa ? <Ficha empresa={empresa} /> : (
          <Nota tono="aviso" titulo="Tu usuario no tiene una empresa activa">Pide al soporte de DerejFact que lo revise.</Nota>
        )
      }}
    </Carga>
  )
}

function Recientes() {
  const compradores = useCompradores()
  return (
    <Seccion titulo="Compradores recientes" accion={<Button asChild variant="link" className="h-auto p-0"><Link to="/compradores">Ver todos</Link></Button>}>
      <Carga de={compradores} esqueleto={<EsqueletoLista filas={3} />}>
        {() => {
          const lista = [...compradores.data!].sort((a, b) => b.creado_at.localeCompare(a.creado_at)).slice(0, 5)
          return lista.length ? (
            <ItemGroup className="gap-2">
              {lista.map((c) => (
                <Item key={c.id} variant="outline" size="sm">
                  <ItemContent>
                    <ItemTitle>{c.razon_social}</ItemTitle>
                    <ItemDescription>{documento(c.rnc_cedula)} · desde el {fecha(c.creado_at)}</ItemDescription>
                  </ItemContent>
                </Item>
              ))}
            </ItemGroup>
          ) : <p className="text-tenue">Todavía no hay compradores.</p>
        }}
      </Carga>
    </Seccion>
  )
}

function Ficha({ empresa }: { empresa: Empresa }) {
  const detalle = useQuery({ queryKey: ['empresa', empresa.id], queryFn: () => api.get<EmpresaDetalle>(`/empresas/${empresa.id}/`) })
  const [cargando, setCargando] = useState(false)
  const vence = detalle.data?.certificado_vence_at
  const vencido = !!vence && new Date(vence) < new Date()
  return (
    <div className="grid gap-4 md:gap-6 lg:grid-cols-2">
      <Seccion titulo={empresa.razon_social}>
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
      </Seccion>
      <Seccion titulo="Plan y saldo">
        <Aislar que="tu plan"><Plan empresa={empresa.id} /></Aislar>
        <Aislar que="tus secuencias"><Secuencias /></Aislar>
      </Seccion>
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
