/** Monta el panel entero contra la API de demostración. Solo para pruebas. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { tokens } from '@/api/cliente'
import { rutas } from '@/app/rutas'
import { ProveedorSesion } from '@/app/sesion'
import { TooltipProvider } from '@/components/ui/tooltip'
import { activarDemo } from '@/demo/servidor'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, ResizeObserver: class { observe() {} unobserve() {} disconnect() {} } })
window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never
window.scrollTo = () => {}
activarDemo()

/** Espera a que se cumpla algo: las pantallas se cargan aparte y la demostración tarda como una API. */
export async function hasta<T>(buscar: () => T | null | undefined | false): Promise<T> {
  for (let i = 0; i < 200; i++) {
    const r = buscar()
    if (r) return r
    await act(() => new Promise((listo) => setTimeout(listo, 50)))
  }
  throw new Error('No apareció lo esperado en la pantalla')
}

export async function montar(correo: string, ruta: string) {
  sessionStorage.setItem('df_demo', correo)
  tokens.guardar('demo', 'demo')
  const raiz = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () =>
    raiz.render(
      <QueryClientProvider client={new QueryClient()}>
        <TooltipProvider>
          <ProveedorSesion>
            <RouterProvider router={createMemoryRouter(rutas, { initialEntries: [ruta] })} />
          </ProveedorSesion>
        </TooltipProvider>
      </QueryClientProvider>,
    ),
  )
  return () => {
    act(() => raiz.unmount())
    document.body.innerHTML = ''
  }
}

export const pulsar = (el: Element) => act(async () => (el as HTMLElement).click())
