import {
  BadgeDollarSign, BookOpen, Building2, ChevronsUpDown, CircleUser, Contact, FileText, Hash, KeyRound, Layers, LayoutDashboard, LogOut, Menu as MenuIcon, Moon, Package, Repeat, ScrollText, Search, Sun, UserPlus, Users,
  type LucideIcon,
} from 'lucide-react'
import { Suspense, useState } from 'react'
import { Link, Navigate, NavLink, Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router'
import { useSalud } from '@/api/consultas'
import type { Usuario } from '@/api/tipos'
import { Aislar } from '@/components/Aislar'
import { Iniciales } from '@/components/basicos'
import { ErrorCarga, EsqueletoMarco, EsqueletoPantalla } from '@/components/Cargas'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb'
import { cn } from '@/lib/cn'
import { Paleta } from './Paleta'
import { puedeVer } from './permisos'
import { useSesion } from './sesion'
import { useTema } from './tema'

const MENU: { titulo?: string; enlaces: [string, string, LucideIcon][] }[] = [
  { enlaces: [['/', 'Panel general', LayoutDashboard]] },
  {
    titulo: 'Empresas',
    enlaces: [
      ['/empresas/nueva', 'Nuevo cliente', UserPlus],
      ['/empresas', 'Empresas', Building2],
      ['/usuarios', 'Usuarios', Users],
      ['/api-keys', 'API Keys', KeyRound],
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
  { enlaces: [['/', 'Mi empresa', Building2], ['/usuarios', 'Usuarios', Users]] },
  {
    titulo: 'Facturación electrónica',
    enlaces: [
      ['/comprobantes', 'Comprobantes', FileText],
      ['/compradores', 'Compradores', Contact],
      ['/secuenciales', 'Secuenciales', Hash],
      ['/logs-dgii', 'Logs DGII', ScrollText],
      ['/catalogos', 'Catálogos DGII', BookOpen],
    ],
  },
  { titulo: 'Plan', enlaces: [['/paquetes', 'Paquetes', Package], ['/planes', 'Planes', Layers]] },
]

const MENU_USUARIO: typeof MENU = [
  {
    titulo: 'Facturación electrónica',
    enlaces: [
      ['/compradores', 'Compradores', Contact],
      ['/logs-dgii', 'Logs DGII', ScrollText],
      ['/catalogos', 'Catálogos DGII', BookOpen],
    ],
  },
]
const MENUS = { SUPERADMIN: MENU, ADMIN_EMPRESA: MENU_EMPRESA, USUARIO_EMPRESA: MENU_USUARIO }
const menuDe = (usuario: Usuario) => MENUS[usuario.rol]
const paginasDe = (usuario: Usuario) => [...menuDe(usuario).flatMap((g) => g.enlaces), ['/perfil', 'Mi perfil', CircleUser] as [string, string, LucideIcon]]
const SOBRE_AZUL = 'text-white hover:bg-white/15 hover:text-white focus-visible:ring-white/70'

export function Marco() {
  const { usuario, fallo, reintentar } = useSesion()
  const { pathname, search } = useLocation()
  const [menu, setMenu] = useState(false)
  const [buscando, setBuscando] = useState(false)

  if (fallo) return <div className="mx-auto max-w-lg p-8"><ErrorCarga titulo="No se pudo comprobar tu sesión" error={fallo} reintentar={reintentar} /></div>
  if (usuario === undefined) return <EsqueletoMarco />
  if (!usuario) return <Navigate to="/login" replace state={{ desde: pathname + search }} />

  if (!puedeVer(usuario.rol, pathname)) return <Navigate to="/" replace />

  const buscar = () => {
    setMenu(false)
    setBuscando(true)
  }
  return (
    <div className="min-h-dvh lg:pl-64">
      <ScrollRestoration getKey={(l) => l.pathname} />
      <a href="#contenido" className="sr-only z-50 rounded bg-white p-3 text-[#0a3da8] focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Ir al contenido</a>
      <Aislar alFallar={null}><Paleta paginas={paginasDe(usuario)} conEmpresas={usuario.rol === 'SUPERADMIN'} abierta={buscando} alCambiar={setBuscando} /></Aislar>

      <div className="sticky top-0 z-20 flex items-center gap-1 bg-campo px-4 py-2 text-white lg:hidden">
        <div className="flex-1"><Logo /></div>
        <Button variant="ghost" size="icon" className={SOBRE_AZUL} aria-label="Buscar" onClick={buscar}><Search className="size-5" /></Button>
        <Button variant="ghost" size="icon" className={SOBRE_AZUL} aria-label="Abrir el menú" onClick={() => setMenu(true)}><MenuIcon className="size-6" /></Button>
      </div>
      <Sheet open={menu} onOpenChange={setMenu}>
        <SheetContent side="left" aria-describedby={undefined} className="w-72 gap-0 border-0 bg-campo text-white lg:hidden">
          <SheetTitle className="sr-only">Menú</SheetTitle>
          <Menu usuario={usuario} alElegir={() => setMenu(false)} alBuscar={buscar} />
        </SheetContent>
      </Sheet>
      <aside className="fixed inset-y-0 left-0 z-30 flex w-64 flex-col bg-campo text-white max-lg:hidden">
        <Menu usuario={usuario} alBuscar={buscar} />
      </aside>

      <main id="contenido" className="mx-auto max-w-[1320px] px-4 py-6 sm:px-8 sm:py-8">
        {import.meta.env.MODE === 'demo' && (
          <p className="mb-5 rounded-lg bg-aviso-suave px-4 py-2 text-[14px] text-aviso">Demostración: los datos son inventados y los cambios se pierden al recargar.</p>
        )}
        <Ruta usuario={usuario} pathname={pathname} />
        {/* La clave cambia con la pantalla: al ir a otra, el fallo de esta desaparece. */}
        <Aislar key={pathname} que="esta pantalla">
          <Suspense fallback={<EsqueletoPantalla />}>
            <Outlet />
          </Suspense>
        </Aislar>
      </main>
    </div>
  )
}

/** El camino hasta la pantalla actual, sacado del menú. En la de inicio no hay camino que enseñar. */
function Ruta({ usuario, pathname }: { usuario: Usuario; pathname: string }) {
  const [inicio, nombreInicio] = menuDe(usuario)[0]!.enlaces[0]!
  const pagina = paginasDe(usuario).find(([ruta]) => ruta === pathname)
  if (!pagina || pathname === inicio) return null
  const titulo = menuDe(usuario).find((g) => g.enlaces.some(([ruta]) => ruta === pathname))?.titulo
  // «Empresas › Empresas» no dice nada: el grupo se omite si se llama como la página.
  const grupo = titulo === pagina[1] ? undefined : titulo
  return (
    <Breadcrumb className="mb-3">
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink asChild><Link to={inicio}>{nombreInicio}</Link></BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        {grupo && (
          <>
            <BreadcrumbItem>{grupo}</BreadcrumbItem>
            <BreadcrumbSeparator />
          </>
        )}
        <BreadcrumbItem>
          <BreadcrumbPage>{pagina[1]}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  )
}

function Menu({ usuario, alElegir, alBuscar }: { usuario: Usuario; alElegir?: () => void; alBuscar: () => void }) {
  return (
    <>
      <div className="px-5 pt-5 pb-3"><Logo /></div>
      <Button variant="ghost" onClick={alBuscar} className={cn(SOBRE_AZUL, 'mx-3 justify-start gap-3 bg-white/12 px-3 font-medium')}>
        <Search className="size-[18px]" aria-hidden />
        Buscar
        <kbd className="ml-auto max-lg:hidden font-sans text-[13px] font-normal text-[#c3d6ff]">Ctrl K</kbd>
      </Button>
      <nav aria-label="Principal" className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        {menuDe(usuario).map((g, i) => (
          <div key={i} className="mt-3">
            {g.titulo && <p className="px-3 pt-1 pb-1.5 text-[13px] text-[#c3d6ff]">{g.titulo}</p>}
            {g.enlaces.map(([ruta, texto, Icono]) => (
              <NavLink
                key={ruta}
                to={ruta}
                end={ruta === '/' || ruta === '/empresas'}
                onClick={alElegir}
                className={({ isActive }) =>
                  cn('flex min-h-10 items-center gap-3 rounded-lg px-3 font-medium focus-visible:outline-white', isActive ? 'bg-white text-[#0a3da8]' : 'hover:bg-white/12')
                }
              >
                <Icono className="size-[18px]" aria-hidden />
                {texto}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <EstadoApi />
      <Cuenta usuario={usuario} alElegir={alElegir} />
    </>
  )
}

function Cuenta({ usuario, alElegir }: { usuario: Usuario; alElegir?: () => void }) {
  const { salir } = useSesion()
  const { tema, cambiar } = useTema()
  const ir = useNavigate()
  const nombre = `${usuario.nombre} ${usuario.apellido}`.trim() || usuario.email
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex items-center gap-3 bg-campo-hondo px-4 py-3 text-left outline-none hover:bg-black/40 focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-inset">
        <Iniciales nombre={nombre} className="bg-white text-[#0a3da8]" />
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate font-semibold">{nombre}</span>
          <span className="block truncate text-[13px] text-[#c3d6ff]">{usuario.email}</span>
        </span>
        <ChevronsUpDown className="size-4 shrink-0 opacity-70" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-(--radix-dropdown-menu-trigger-width)">
        <DropdownMenuGroup>
          <DropdownMenuItem
            onSelect={() => {
              alElegir?.()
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
  )
}

const SALUD = {
  bien: ['bg-[#4ade80]', 'API en línea'],
  caida: ['bg-[#ffc53d]', 'API sin base de datos'],
  apagada: ['bg-[#ff8f8f]', 'API sin conexión'],
} as const

function EstadoApi() {
  const { data, isFetching, refetch } = useSalud()
  const [color, texto] = data ? SALUD[data] : ['bg-white/50', 'Comprobando la API']
  return (
    <button type="button" onClick={() => void refetch()} disabled={isFetching} title="Comprobar otra vez" className="flex min-h-10 items-center gap-2.5 px-6 text-left text-[14px] hover:bg-white/12 focus-visible:outline-white">
      <span className={cn('size-2.5 shrink-0 rounded-full', color)} aria-hidden />
      <span role="status">{texto}</span>
    </button>
  )
}

function Logo() {
  return (
    <span className="flex items-center gap-2 text-xl font-bold tracking-tight">
      <span className="inline-flex size-9 items-center justify-center rounded-lg bg-campo-hondo">
        <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="" className="size-8" />
      </span>
      DerejFact
    </span>
  )
}
