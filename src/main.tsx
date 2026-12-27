import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'
import { ApiError } from './api/cliente'
import { crearRutas } from './app/rutas'
import { ProveedorSesion } from './app/sesion'
import { CLAVE } from './app/tema'
import { Toaster } from './components/ui/sonner'
import { TooltipProvider } from './components/ui/tooltip'
import './index.css'

if (import.meta.env.MODE === 'demo') {
  const { activarDemo } = await import('./demo/servidor')
  activarDemo()
}
document.documentElement.dataset.theme = localStorage.getItem(CLAVE) === 'dark' ? 'dark' : 'light'

const consultas = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      // La API limita a 1000 peticiones por hora: no se repite al cambiar de ventana.
      refetchOnWindowFocus: false,
      retry: (veces, e) => veces < 1 && !(e instanceof ApiError && e.estado >= 400 && e.estado < 500),
    },
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={consultas}>
      <TooltipProvider>
        <ProveedorSesion>
          <RouterProvider router={crearRutas()} />
        </ProveedorSesion>
        {/* En el teléfono, abajo taparía los botones de los formularios. */}
        <Toaster position={window.matchMedia('(min-width: 1024px)').matches ? 'bottom-left' : 'top-center'} />
      </TooltipProvider>
    </QueryClientProvider>
  </StrictMode>,
)
