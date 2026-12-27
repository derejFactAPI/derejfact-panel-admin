import { CalendarDays } from 'lucide-react'
import { useState } from 'react'
import { es } from 'react-day-picker/locale'
import { aFechaInput, fecha } from '@/lib/formato'
import { esDia } from '@/lib/mascaras'
import { Button } from './ui/button'
import { Calendar } from './ui/calendar'
import { Input } from './ui/input'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from './ui/input-group'
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover'
import { useMascara } from './useMascara'

/** AAAA-MM-DD ↔ fecha local. Nunca pasa por UTC. */
const leer = (s: string) => (s ? new Date(`${s}T00:00:00`) : undefined)
const ANO = new Date().getFullYear()

interface Props {
  nombre: string
  /** AAAA-MM-DD, o lo que se lleve escrito si aún no es una fecha. */
  valor: string
  alCambiar: (valor: string) => void
  /** Con hora, el valor es AAAA-MM-DDTHH:MM. */
  conHora?: boolean
  min?: string
  max?: string
  id?: string
  ref?: (el: HTMLInputElement | null) => void
  onBlur?: () => void
  'aria-invalid'?: boolean
  'aria-describedby'?: string
}

/** Se escribe como día/mes/año o se elige en el calendario. */
export function CampoFecha({ nombre, valor, alCambiar, conHora, min, max, ref, ...props }: Props) {
  const [abierto, setAbierto] = useState(false)
  const [dia = '', hora = ''] = valor.split('T')
  const poner = (d: string, h = hora) => alCambiar(d && conHora ? `${d}T${h || '23:59'}` : d)
  const mascara = useMascara('fecha', dia, poner, ref)
  const elegido = esDia(dia) ? leer(dia) : undefined
  return (
    <div className="flex gap-2">
      <InputGroup className="flex-1">
        <InputGroupInput
          {...props}
          name={nombre}
          inputMode="numeric"
          autoComplete="off"
          placeholder="dd/mm/aaaa"
          {...mascara}
        />
        <InputGroupAddon align="inline-end">
          <Popover open={abierto} onOpenChange={setAbierto}>
            <PopoverTrigger asChild>
              <InputGroupButton size="icon-sm" aria-label="Abrir el calendario"><CalendarDays /></InputGroupButton>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="end">
              <Calendar
                mode="single"
                locale={es}
                captionLayout="dropdown"
                startMonth={min ? leer(min) : new Date(ANO - 5, 0)}
                endMonth={max ? leer(max) : new Date(ANO + 10, 11)}
                defaultMonth={elegido}
                disabled={[...(min ? [{ before: leer(min)! }] : []), ...(max ? [{ after: leer(max)! }] : [])]}
                selected={elegido}
                onSelect={(d) => {
                  if (d) poner(aFechaInput(d))
                  setAbierto(false)
                }}
              />
            </PopoverContent>
          </Popover>
        </InputGroupAddon>
      </InputGroup>
      {conHora && dia && <Input type="time" aria-label="Hora" value={hora} onChange={(e) => poner(dia, e.target.value)} className="w-32" />}
    </div>
  )
}

const ATAJOS: [string, number][] = [['Hoy', 0], ['Últimos 7 días', 6], ['Últimos 30 días', 29]]
const haceDias = (n: number) => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return aFechaInput(d)
}

export function Periodo({ desde, hasta, alCambiar }: { desde: string; hasta: string; alCambiar: (desde: string, hasta: string) => void }) {
  const texto = !desde && !hasta ? 'Cualquier fecha' : desde === hasta ? fecha(desde) : `${desde ? fecha(desde) : '…'} – ${hasta ? fecha(hasta) : '…'}`
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" aria-label={`Fechas: ${texto}`} className="justify-start border-input px-3 font-normal">
          <CalendarDays className="opacity-60" aria-hidden />
          {texto}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <div className="flex flex-wrap gap-1 border-b p-2">
          {ATAJOS.map(([nombre, dias]) => (
            <Button key={nombre} type="button" variant="ghost" size="sm" onClick={() => alCambiar(haceDias(dias), haceDias(0))}>{nombre}</Button>
          ))}
        </div>
        <Calendar
          mode="range"
          locale={es}
          className="mx-auto"
          defaultMonth={leer(hasta || desde)}
          disabled={{ after: new Date() }}
          selected={{ from: leer(desde), to: leer(hasta) }}
          onSelect={(r) => alCambiar(r?.from ? aFechaInput(r.from) : '', r?.to ? aFechaInput(r.to) : '')}
        />
      </PopoverContent>
    </Popover>
  )
}
