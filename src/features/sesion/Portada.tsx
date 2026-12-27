import type { ReactNode } from 'react'

/** Las páginas de acceso son siempre blancas y azules, sea cual sea el tema del panel. */
export function Portada({ titulo, texto, children }: { titulo: string; texto: string; children: ReactNode }) {
  return (
    <main data-theme="light" className="grid min-h-dvh bg-fondo text-tinta lg:grid-cols-2">
      <div className="hidden flex-col items-center justify-center bg-campo p-10 text-center text-white lg:flex">
        <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="" width={280} height={220} />
        <p className="mt-6 text-5xl font-bold tracking-tight">DerejFact</p>
        <p className="mt-3 text-lg text-[#d5e2ff]">Facturación electrónica</p>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <p className="mb-10 flex items-center gap-3 text-xl font-bold lg:hidden">
            <span className="rounded-xl bg-campo p-1.5">
              <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="" className="size-11" />
            </span>
            DerejFact
          </p>
          <h1 className="text-3xl font-bold tracking-tight">{titulo}</h1>
          <p className="mt-2 mb-8 text-tenue">{texto}</p>
          {children}
        </div>
      </div>
    </main>
  )
}
