import {
  BadgeDollarSign, ChartColumn, BookOpen, Building2, ChevronsUpDown, CircleUser, Contact, FileText, Hash, KeyRound, Layers, LayoutDashboard, LogOut, Moon, PanelLeftClose, PanelLeftOpen, Package, Repeat, ScrollText, Search, Sun, UserPlus, Users, Webhook, Inbox, MessageSquareReply, TriangleAlert,
  type LucideIcon,
} from 'lucide-react'
import { Suspense, useState } from 'react'
import { Link, Navigate, Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router'
import { useSalud } from '@/api/consultas'
import type { Usuario } from '@/api/tipos'
import { Aislar } from '@/components/Aislar'
import { Iniciales } from '@/components/basicos'
import { ErrorCarga, EsqueletoMarco, EsqueletoPantalla } from '@/components/Cargas'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Separator } from '@/components/ui/separator'
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarInset, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarRail, SidebarTrigger, useSidebar } from '@/components/ui/sidebar'
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb'
import { cn } from '@/lib/cn'
import { Paleta } from './Paleta'
import { puedeVer } from './permisos'
import { useSesion } from './sesion'
import { useTema } from './tema'

const MENU: { titulo?: string; enlaces: [string, string, LucideIcon][] }[] = [
  { enlaces: [['/', 'Panel general', LayoutDashboard], ['/metricas', 'Métricas', ChartColumn]] },
  {
    titulo: 'Empresas',
    enlaces: [
      ['/empresas/nueva', 'Nuevo cliente', UserPlus],
      ['/empresas', 'Empresas', Building2],
      ['/usuarios', 'Usuarios', Users],
      ['/api-keys', 'API Keys', KeyRound],
      ['/webhooks', 'Webhooks', Webhook],
    ],
  },
  {
    titulo: 'Facturación electrónica',
    enlaces: [
      ['/comprobantes', 'Comprobantes', FileText],
      ['/secuenciales', 'Secuenciales', Hash],
      ['/logs-dgii', 'Logs DGII', ScrollText],
      ['/compradores', 'Compradores', Contact],
      ['/catalogos', 'Catálogos DGII', BookOpen],
    ],
  },
  {
    titulo: 'Cobros',
    enlaces: [
      ['/pagos', 'Pagos', BadgeDollarSign],
      ['/suscripciones', 'Suscripciones', Repeat],
      ['/paquetes', 'Paquetes', Package],
      ['/planes', 'Planes', Layers],
    ],
  },
]

const MENU_EMPRESA: typeof MENU = [
  { enlaces: [['/', 'Panel', LayoutDashboard]] },
  {
    titulo: 'Facturación electrónica',
    enlaces: [
      ['/comprobantes', 'Comprobantes', FileText],
      ['/atascados', 'Atascados', TriangleAlert],
      ['/secuenciales', 'Secuenciales', Hash],
      ['/logs-dgii', 'Logs DGII', ScrollText],
      ['/catalogos', 'Catálogos DGII', BookOpen],
    ],
  },
  {
    titulo: 'Recepción',
    enlaces: [
      ['/recibidos', 'e-CF recibidos', Inbox],
      ['/aprobaciones', 'Respuestas de compradores', MessageSquareReply],
    ],
  },
  { titulo: 'Consumo', enlaces: [['/paquetes', 'Paquetes', Package], ['/pagos', 'Pagos y recibos', BadgeDollarSign]] },
]

const MENU_USUARIO: typeof MENU = [
  { enlaces: [['/', 'Panel', LayoutDashboard]] },
  {
    titulo: 'Facturación electrónica',
    enlaces: [
      ['/logs-dgii', 'Logs DGII', ScrollText],
      ['/catalogos', 'Catálogos DGII', BookOpen],
    ],
  },
]
const MENUS = { SUPERADMIN: MENU, ADMIN_EMPRESA: MENU_EMPRESA, USUARIO_EMPRESA: MENU_USUARIO }
const menuDe = (usuario: Usuario) => MENUS[usuario.rol]
const paginasDe = (usuario: Usuario) => [...menuDe(usuario).flatMap((g) => g.enlaces), ['/perfil', 'Mi perfil', CircleUser] as [string, string, LucideIcon]]

export function Marco() {
  const { usuario, fallo, reintentar } = useSesion()
  const { pathname, search } = useLocation()
  const [buscando, setBuscando] = useState(false)

  if (fallo) return <div className="mx-auto max-w-lg p-8"><ErrorCarga titulo="No se pudo comprobar tu sesión" error={fallo} reintentar={reintentar} /></div>
  if (usuario === undefined) return <EsqueletoMarco />
  if (!usuario) return <Navigate to="/login" replace state={{ desde: pathname + search }} />

  if (!puedeVer(usuario.rol, pathname)) return <Navigate to="/" replace />

  return (
    // El menú recuerda en una cookie si se dejó plegado.
    <SidebarProvider defaultOpen={!document.cookie.includes('sidebar_state=false')}>
      <ScrollRestoration getKey={(l) => l.pathname} />
      <a href="#contenido" className="sr-only z-50 rounded-md border bg-background p-3 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Ir al contenido</a>
      <Aislar alFallar={null}><Paleta paginas={paginasDe(usuario)} conEmpresas={usuario.rol === 'SUPERADMIN'} abierta={buscando} alCambiar={setBuscando} /></Aislar>
      <Menu usuario={usuario} pathname={pathname} alBuscar={() => setBuscando(true)} />
      <SidebarInset className="min-w-0">
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background px-4">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-2 data-[orientation=vertical]:h-4" />
          <Ruta usuario={usuario} pathname={pathname} />
          <Button variant="ghost" size="icon" className="ml-auto md:hidden" aria-label="Buscar" onClick={() => setBuscando(true)}><Search /></Button>
        </header>
        <div id="contenido" className="mx-auto w-full max-w-[1320px] px-4 py-6 md:px-6">
          {import.meta.env.MODE === 'demo' && (
            <p className="mb-5 rounded-lg bg-aviso-suave px-4 py-2 text-[13px] text-aviso">Demostración: los datos son inventados y los cambios se pierden al recargar.</p>
          )}
          {/* La clave cambia con la pantalla: al ir a otra, el fallo de esta desaparece. */}
          <Aislar key={pathname} que="esta pantalla">
            <Suspense fallback={<EsqueletoPantalla />}>
              <Outlet />
            </Suspense>
          </Aislar>
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}

/** El camino hasta la pantalla actual, sacado del menú. */
function Ruta({ usuario, pathname }: { usuario: Usuario; pathname: string }) {
  const [inicio, nombreInicio] = menuDe(usuario)[0]!.enlaces[0]!
  const pagina = paginasDe(usuario).find(([ruta]) => ruta === pathname)
  if (!pagina) return null
  const titulo = menuDe(usuario).find((g) => g.enlaces.some(([ruta]) => ruta === pathname))?.titulo
  // «Empresas › Empresas» no dice nada: el grupo se omite si se llama como la página.
  const grupo = titulo === pagina[1] ? undefined : titulo
  return (
    <Breadcrumb className="min-w-0">
      <BreadcrumbList>
        {pathname !== inicio && (<>
        <BreadcrumbItem className="max-sm:hidden">
          <BreadcrumbLink asChild><Link to={inicio}>{nombreInicio}</Link></BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator className="max-sm:hidden" />
        {grupo && (
          <>
            <BreadcrumbItem className="max-sm:hidden">{grupo}</BreadcrumbItem>
            <BreadcrumbSeparator className="max-sm:hidden" />
          </>
        )}
        </>)}
        <BreadcrumbItem>
          <BreadcrumbPage>{pagina[1]}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  )
}

function Menu({ usuario, pathname, alBuscar }: { usuario: Usuario; pathname: string; alBuscar: () => void }) {
  // En el móvil el menú tapa la pantalla: se cierra al elegir algo.
  const { setOpenMobile } = useSidebar()
  const cerrar = () => setOpenMobile(false)
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link to="/" onClick={cerrar}><Logo /></Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              variant="outline"
              tooltip="Buscar"
              onClick={() => {
                cerrar()
                alBuscar()
              }}
            >
              <Search aria-hidden />
              <span>Buscar</span>
              <kbd className="ml-auto font-sans text-xs text-muted-foreground group-data-[collapsible=icon]:hidden max-md:hidden">Ctrl K</kbd>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <nav aria-label="Principal">
          {menuDe(usuario).map((g, i) => (
            <SidebarGroup key={i} className="py-1">
              {g.titulo && <SidebarGroupLabel>{g.titulo}</SidebarGroupLabel>}
              <SidebarGroupContent>
                <SidebarMenu>
                  {g.enlaces.map(([ruta, texto, Icono]) => (
                    <SidebarMenuItem key={ruta}>
                      <SidebarMenuButton asChild isActive={pathname === ruta} tooltip={texto}>
                        <Link to={ruta} onClick={cerrar} aria-current={pathname === ruta ? 'page' : undefined}>
                          <Icono aria-hidden />
                          <span>{texto}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </nav>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <Contraer />
          <EstadoApi />
          <Cuenta usuario={usuario} alElegir={cerrar} />
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}

/** En el móvil el menú ya se cierra solo: el botón es para pantallas anchas. */
function Contraer() {
  const { state, toggleSidebar } = useSidebar()
  const abierto = state === 'expanded'
  const texto = abierto ? 'Contraer menú' : 'Abrir menú'
  return (
    <SidebarMenuItem className="max-md:hidden">
      <SidebarMenuButton onClick={toggleSidebar} tooltip={texto} aria-expanded={abierto}>
        {abierto ? <PanelLeftClose aria-hidden /> : <PanelLeftOpen aria-hidden />}
        <span>{texto}</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}

function Cuenta({ usuario, alElegir }: { usuario: Usuario; alElegir: () => void }) {
  const { salir } = useSesion()
  const { tema, cambiar } = useTema()
  const ir = useNavigate()
  const nombre = `${usuario.nombre} ${usuario.apellido}`.trim() || usuario.email
  return (
    <SidebarMenuItem>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <SidebarMenuButton size="lg" className="data-[state=open]:bg-sidebar-accent">
            <Iniciales nombre={nombre} />
            <span className="grid min-w-0 flex-1 leading-tight">
              <span className="truncate font-medium">{nombre}</span>
              <span className="truncate text-xs text-muted-foreground">{usuario.email}</span>
            </span>
            <ChevronsUpDown className="ml-auto" aria-hidden />
          </SidebarMenuButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="start" className="min-w-56">
          <DropdownMenuGroup>
            <DropdownMenuItem
              onSelect={() => {
                alElegir()
                void ir('/perfil')
              }}
            >
              <CircleUser />Mi perfil y contraseña
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={cambiar}>
              {tema === 'dark' ? <Sun /> : <Moon />}
              {tema === 'dark' ? 'Usar el tema claro' : 'Usar el tema oscuro'}
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => salir()}><LogOut />Cerrar sesión</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </SidebarMenuItem>
  )
}

const SALUD = {
  bien: ['bg-[#22c55e]', 'API en línea'],
  caida: ['bg-[#f59e0b]', 'API sin base de datos'],
  apagada: ['bg-[#ef4444]', 'API sin conexión'],
} as const

function EstadoApi() {
  const { data, isFetching, refetch } = useSalud()
  const [color, texto] = data ? SALUD[data] : ['bg-muted-foreground', 'Comprobando la API']
  return (
    <SidebarMenuItem>
      <SidebarMenuButton onClick={() => void refetch()} disabled={isFetching} title="Comprobar otra vez" tooltip={texto}>
        <span className="flex size-4 shrink-0 items-center justify-center" aria-hidden><span className={cn('size-2 rounded-full', color)} /></span>
        <span role="status">{texto}</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}

function Logo() {
  return (
    <>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary">
        <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="" className="size-7" />
      </span>
      <span className="truncate text-base font-semibold tracking-tight">DerejFact</span>
    </>
  )
}
