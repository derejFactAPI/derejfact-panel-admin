import { useState, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { Aislar } from './Aislar'
import { Boton } from './basicos'
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from './ui/alert-dialog'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog'
import { Field, FieldLabel } from './ui/field'
import { Input } from './ui/input'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from './ui/sheet'

interface Props {
  titulo: string
  texto?: string
  alCerrar: () => void
  children: ReactNode
  /** «lateral» abre una ficha a la derecha; «centro», una ventana. */
  tipo?: 'centro' | 'lateral'
  ancho?: string
  /** Tampoco se cierra con Escape ni con la X: solo con sus botones. */
  fijo?: boolean
}

const enUnAviso = (e: CustomEvent) => (e.target as Element | null)?.closest('[data-sonner-toaster]')

export function Dialogo({ titulo, texto, alCerrar, children, tipo = 'centro', ancho = 'sm:max-w-xl', fijo }: Props) {
  const alCambiar = (abierto: boolean) => !abierto && alCerrar()
  const sinTexto = texto ? {} : { 'aria-describedby': undefined }
  if (tipo === 'lateral') {
    return (
      <Sheet open onOpenChange={alCambiar}>
        <SheetContent {...sinTexto} onInteractOutside={(e) => enUnAviso(e) && e.preventDefault()} className="w-full gap-0 sm:max-w-lg">
          <SheetHeader className="p-6 pr-12 pb-4">
            <SheetTitle className="text-lg leading-snug font-semibold break-words">{titulo}</SheetTitle>
            {texto && <SheetDescription className="text-sm">{texto}</SheetDescription>}
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6"><Aislar>{children}</Aislar></div>
        </SheetContent>
      </Sheet>
    )
  }
  return (
    <Dialog open onOpenChange={alCambiar}>
      <DialogContent
        {...sinTexto}
        showCloseButton={!fijo}
        onEscapeKeyDown={(e) => fijo && e.preventDefault()}
        // Un clic fuera de una ventana no debe borrar lo que se está escribiendo.
        onInteractOutside={(e) => e.preventDefault()}
        className={cn('flex max-h-[calc(100dvh-2rem)] flex-col gap-0 p-0', ancho)}
      >
        <DialogHeader className="p-6 pr-12 pb-4 text-left">
          <DialogTitle className="text-lg leading-snug font-semibold break-words">{titulo}</DialogTitle>
          {texto && <DialogDescription className="text-sm">{texto}</DialogDescription>}
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pt-1 pb-6"><Aislar>{children}</Aislar></div>
      </DialogContent>
    </Dialog>
  )
}

interface ConfirmarProps {
  titulo: string
  texto: string
  boton: string
  peligro?: boolean
  cargando?: boolean
  /** Si se indica, pide un motivo obligatorio y lo entrega al confirmar. */
  motivo?: string
  /** Largo mínimo del motivo, cuando la API exige uno. */
  minimo?: number
  /** Largo máximo del motivo. */
  maximo?: number
  alConfirmar: (motivo: string) => void
  alCerrar: () => void
}

export function Confirmar({ titulo, texto, boton, peligro, cargando, motivo, minimo = 1, maximo = 255, alConfirmar, alCerrar }: ConfirmarProps) {
  const [valor, setValor] = useState('')
  return (
    <AlertDialog open onOpenChange={(abierto) => !abierto && alCerrar()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="text-lg font-semibold">{titulo}</AlertDialogTitle>
          <AlertDialogDescription className="text-sm">{texto}</AlertDialogDescription>
        </AlertDialogHeader>
        <form
          className="flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault()
            alConfirmar(valor.trim())
          }}
        >
          {motivo && (
            <Field>
              <FieldLabel htmlFor="motivo">{motivo}</FieldLabel>
              <Input id="motivo" value={valor} maxLength={maximo} onChange={(e) => setValor(e.target.value)} />
            </Field>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel type="button">Cancelar</AlertDialogCancel>
            <Boton type="submit" variante={peligro ? 'peligro' : 'principal'} cargando={cargando} disabled={!!motivo && valor.trim().length < minimo}>
              {boton}
            </Boton>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  )
}
