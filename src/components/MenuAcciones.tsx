import { Ellipsis, type LucideIcon } from 'lucide-react'
import { Button } from './ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from './ui/dropdown-menu'

export interface Accion {
  texto: string
  icono: LucideIcon
  alElegir: () => void
  /** Va en rojo y separada de las demás, al final. */
  peligro?: boolean
  desactivada?: boolean
}

/** El menú de tres puntos de una fila. Sin acciones no se dibuja. */
export function MenuAcciones({ acciones }: { acciones: Accion[] }) {
  if (!acciones.length) return null
  const opcion = ({ texto, icono: Icono, alElegir, peligro, desactivada }: Accion) => (
    <DropdownMenuItem key={texto} variant={peligro ? 'destructive' : 'default'} disabled={desactivada} onSelect={alElegir}>
      <Icono aria-hidden />
      {texto}
    </DropdownMenuItem>
  )
  const peligrosas = acciones.filter((a) => a.peligro)
  return (
    // No modal: casi todas las opciones abren una ventana, y dos capas modales se estorban al cerrar.
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon" aria-label="Acciones" className="text-tenue"><Ellipsis aria-hidden /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {acciones.filter((a) => !a.peligro).map(opcion)}
        {peligrosas.length > 0 && peligrosas.length < acciones.length && <DropdownMenuSeparator />}
        {peligrosas.map(opcion)}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
