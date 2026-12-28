import type { ReactNode } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

/** Marco de las pantallas sin sesión: la marca a un lado y el formulario al otro. */
export function Portada({ titulo, texto, children }: { titulo: string; texto: string; children: ReactNode }) {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center bg-muted p-4 md:p-10">
      <Card className="grid w-full max-w-sm gap-0 overflow-hidden p-0 md:min-h-136 md:max-w-4xl md:grid-cols-2">
        {/* Fondo oscuro en los dos temas: el logo tiene partes blancas. */}
        <div className="flex flex-col items-center justify-center gap-3 bg-portada p-8 text-center text-white md:gap-5 md:p-10">
          <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="" width={248} height={195} className="h-auto w-24 md:w-48" />
          <p className="text-2xl font-semibold tracking-tight md:text-4xl">DerejFact</p>
          <p className="max-w-64 text-sm text-white/70 max-md:hidden">Facturación electrónica ante la DGII.</p>
        </div>
        <div className="flex flex-col justify-center gap-6 py-8 md:p-4">
          <CardHeader>
            <CardTitle><h1 className="text-2xl font-semibold tracking-tight">{titulo}</h1></CardTitle>
            <CardDescription>{texto}</CardDescription>
          </CardHeader>
          <CardContent>{children}</CardContent>
        </div>
      </Card>
    </main>
  )
}
