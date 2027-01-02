import { lazy } from 'react'
import { createBrowserRouter, createHashRouter, Link, type RouteObject } from 'react-router'
import { Encabezado } from '@/components/basicos'
import { Button } from '@/components/ui/button'
import { Entrar } from '@/features/sesion/Entrar'
import { Recuperar } from '@/features/sesion/Recuperar'
import { Restablecer } from '@/features/sesion/Restablecer'
import { Marco } from './Marco'
import { useSesion } from './sesion'

const Panel = lazy(() => import('@/features/dashboard/Inicio'))
const MiEmpresa = lazy(() => import('@/features/miEmpresa/MiEmpresa'))
const Empresas = lazy(() => import('@/features/empresas/Empresas'))
const NuevoCliente = lazy(() => import('@/features/empresas/NuevoCliente'))
const Usuarios = lazy(() => import('@/features/usuarios/Usuarios'))
const ApiKeys = lazy(() => import('@/features/apiKeys/ApiKeys'))
const Comprobantes = lazy(() => import('@/features/comprobantes/Comprobantes'))
const Secuenciales = lazy(() => import('@/features/secuenciales/Secuenciales'))
const Compradores = lazy(() => import('@/features/compradores/Compradores'))
const LogsDgii = lazy(() => import('@/features/logsDgii/LogsDgii'))
const Perfil = lazy(() => import('@/features/perfil/Perfil'))
const Catalogos = lazy(() => import('@/features/catalogos/Catalogos'))
const Pagos = lazy(() => import('@/features/pagos/Pagos'))
const Suscripciones = lazy(() => import('@/features/suscripciones/Suscripciones'))
const Paquetes = lazy(() => import('@/features/paquetes/Paquetes'))
const Planes = lazy(() => import('@/features/planes/Planes'))
const Metricas = lazy(() => import('@/features/metricas/Metricas'))
const Recibidos = lazy(() => import('@/features/recepcion/Recibidos'))
const Aprobaciones = lazy(() => import('@/features/recepcion/Aprobaciones'))
const Atascados = lazy(() => import('@/features/atascados/Atascados'))
const Webhooks = lazy(() => import('@/features/webhooks/Webhooks'))

/** La portada depende del rol: el panel general o el de la empresa propia. */
function Inicio() {
  const rol = useSesion().usuario?.rol
  return rol === 'SUPERADMIN' ? <Panel /> : <MiEmpresa />
}

function NoExiste() {
  return (
    <Encabezado titulo="Esta página no existe" texto="Puede que la dirección haya cambiado con el panel nuevo.">
      <Link to="/" className="font-semibold text-marca underline">Ir al inicio</Link>
    </Encabezado>
  )
}

function Fallo() {
  return (
    <main className="mx-auto max-w-lg p-8">
      <h1 className="text-2xl font-semibold">Algo falló en esta pantalla</h1>
      <p className="my-3 text-tenue">Recarga la página. Si vuelve a pasar, avisa con el nombre de la pantalla en la que estabas.</p>
      <Button variant="outline" onClick={() => window.location.reload()}>Recargar</Button>
    </main>
  )
}

export const rutas: RouteObject[] = [
  {
    ErrorBoundary: Fallo,
    children: [
      { path: '/login', Component: Entrar },
      { path: '/recuperar', Component: Recuperar },
      { path: '/reset-password', Component: Restablecer },
      {
        path: '/',
        Component: Marco,
        children: [
          { index: true, Component: Inicio },
          { path: 'empresas', Component: Empresas },
          { path: 'empresas/nueva', Component: NuevoCliente },
          { path: 'usuarios', Component: Usuarios },
          { path: 'api-keys', Component: ApiKeys },
          { path: 'comprobantes', Component: Comprobantes },
          { path: 'secuenciales', Component: Secuenciales },
          { path: 'compradores', Component: Compradores },
          { path: 'logs-dgii', Component: LogsDgii },
          { path: 'perfil', Component: Perfil },
          { path: 'catalogos', Component: Catalogos },
          { path: 'pagos', Component: Pagos },
          { path: 'suscripciones', Component: Suscripciones },
          { path: 'paquetes', Component: Paquetes },
          { path: 'planes', Component: Planes },
          { path: 'metricas', Component: Metricas },
          { path: 'recibidos', Component: Recibidos },
          { path: 'aprobaciones', Component: Aprobaciones },
          { path: 'atascados', Component: Atascados },
          { path: 'webhooks', Component: Webhooks },
          { path: '*', Component: NoExiste },
        ],
      },
    ],
  },
]

/** La demostración puede abrirse desde cualquier dirección, por eso usa rutas con #. */
export const crearRutas = () => (import.meta.env.MODE === 'demo' ? createHashRouter(rutas) : createBrowserRouter(rutas))
