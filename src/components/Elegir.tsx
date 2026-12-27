import { Check, ChevronsUpDown } from 'lucide-react'
import { useState, type Ref } from 'react'
import type { Opcion } from '@/api/constantes'
import { cn } from '@/lib/cn'
import { palabras, sinAcentos } from '@/lib/formato'
import { Button } from './ui/button'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from './ui/command'
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from './ui/select'

export interface ElegirProps {
  valor: string
  alCambiar: (valor: string) => void
  opciones: Opcion[]
  /** Lo que se lee cuando no hay nada elegido. */
  vacio?: string
  /** Añade `vacio` como una opción más, para quitar lo elegido. */
  sePuedeVaciar?: boolean
  className?: string
  disabled?: boolean
  id?: string
  ref?: Ref<HTMLButtonElement>
  onBlur?: () => void
  'aria-label'?: string
  'aria-invalid'?: boolean
  'aria-describedby'?: string
}

/** A partir de esta cantidad, la lista permite escribir para buscar. */
const MUCHAS = 8

export const Elegir = (p: ElegirProps) => (p.opciones.length > MUCHAS ? <Buscador {...p} /> : <ListaCorta {...p} />)

/** Radix no admite una opción con valor vacío. */
const NADA = '__nada'

function ListaCorta({ valor, alCambiar, opciones, vacio, sePuedeVaciar, className, disabled, ...boton }: ElegirProps) {
  return (
    <Select value={valor || (sePuedeVaciar ? NADA : '')} onValueChange={(v) => alCambiar(v === NADA ? '' : v)} disabled={disabled}>
      <SelectTrigger className={cn('w-full min-w-0', className)} {...boton}>
        <SelectValue placeholder={vacio} />
      </SelectTrigger>
      <SelectContent position="popper">
        <SelectGroup>
          {sePuedeVaciar && <SelectItem value={NADA}>{vacio}</SelectItem>}
          {opciones.map((o) => <SelectItem key={o.valor} value={o.valor}>{o.texto}</SelectItem>)}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}

/** El RNC se encuentra con guiones o sin ellos. */
const coincide = (_: string, busqueda: string, claves?: string[]) => {
  const texto = sinAcentos(claves?.join(' ') ?? '')
  const donde = `${texto} ${texto.replace(/(\d)-(?=\d)/g, '$1')}`
  return palabras(busqueda).every((p) => donde.includes(p)) ? 1 : 0
}

function Buscador({ valor, alCambiar, opciones, vacio, sePuedeVaciar, className, 'aria-label': etiqueta, ...boton }: ElegirProps) {
  const [abierto, setAbierto] = useState(false)
  const elegida = opciones.find((o) => o.valor === valor)
  const elegir = (v: string) => {
    alCambiar(v)
    setAbierto(false)
  }
  return (
    <Popover open={abierto} onOpenChange={setAbierto}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={abierto}
          aria-label={etiqueta && `${etiqueta}: ${elegida?.texto ?? vacio ?? ''}`}
          className={cn('w-full min-w-0 justify-between border-input px-3 font-normal', !elegida && !sePuedeVaciar && 'text-muted-foreground', className)}
          {...boton}
        >
          <span className="truncate">{elegida?.texto ?? vacio}</span>
          <ChevronsUpDown className="opacity-50" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) min-w-72 p-0" align="start">
        <Command filter={coincide} defaultValue={valor || undefined}>
          <CommandInput placeholder="Escribe para buscar" />
          <CommandList>
            <CommandEmpty>Nada coincide.</CommandEmpty>
            <CommandGroup>
              {sePuedeVaciar && <CommandItem value={NADA} keywords={[vacio ?? '']} onSelect={() => elegir('')}>{vacio}{!valor && <Check className="ml-auto" />}</CommandItem>}
              {opciones.map((o) => (
                <CommandItem key={o.valor} value={o.valor} keywords={[o.texto]} onSelect={() => elegir(o.valor)}>
                  <span className="min-w-0 flex-1">{o.texto}</span>
                  {valor === o.valor && <Check />}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
