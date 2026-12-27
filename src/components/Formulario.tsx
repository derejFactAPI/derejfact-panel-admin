import { zodResolver } from '@hookform/resolvers/zod'
import { ChevronDown } from 'lucide-react'
import { createContext, useContext, useId, useState, type ComponentProps, type ReactNode } from 'react'
import { useController, useForm, useWatch, type DefaultValues, type FieldValues, type Path, type UseFormReturn } from 'react-hook-form'
import type { ZodType } from 'zod'
import { ApiError } from '@/api/cliente'
import type { Opcion } from '@/api/constantes'
import { cn } from '@/lib/cn'
import { Boton, Nota } from './basicos'
import type { Consulta } from './Cargas'
import { Elegir } from './Elegir'
import { CampoFecha } from './Fechas'
import { Button } from './ui/button'
import { Checkbox } from './ui/checkbox'
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet, FieldTitle } from './ui/field'
import { Input } from './ui/input'
import { InputGroup, InputGroupAddon, InputGroupInput } from './ui/input-group'
import { Skeleton } from './ui/skeleton'
import { Textarea } from './ui/textarea'
import { useMascara } from './useMascara'

/** `suave`: aún se está escribiendo y va bien, pero falta algo. Se ve como una ayuda, no como un error. */
interface Aviso { texto: string; suave: boolean }
interface Datos {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  form: UseFormReturn<any>
  avisos: Partial<Record<string, Aviso>>
}
const Contexto = createContext<Datos | null>(null)
const useDatos = () => {
  const c = useContext(Contexto)
  if (!c) throw new Error('El campo debe ir dentro de <Formulario>')
  return c
}

interface Opciones<T extends FieldValues> {
  /** Una función cuando las reglas dependen de lo elegido: el máximo de comprobantes sale del plan. */
  esquema: ZodType<T, T> | ((valores: T) => ZodType<T, T>)
  inicial: DefaultValues<T>
}
type Form<T extends FieldValues> = UseFormReturn<T> & { esquemaDe: (valores: T) => ZodType<T, T> }

export function useFormulario<T extends FieldValues>({ esquema, inicial }: Opciones<T>): Form<T> {
  const esquemaDe = (valores: T) => (typeof esquema === 'function' ? esquema(valores) : esquema)
  const form = useForm<T>({ resolver: (v, contexto, opciones) => zodResolver(esquemaDe(v))(v, contexto, opciones), defaultValues: inicial })
  return { ...form, esquemaDe }
}

/**
 * Lo que hay que decir de cada campo con lo que lleva escrito ahora mismo, sin esperar a guardar.
 * Los campos que nadie ha tocado callan hasta que se intenta guardar.
 */
function useAvisos<T extends FieldValues>(form: Form<T>, enfocado: string | null) {
  const valores = useWatch({ control: form.control }) as T
  const { errors, dirtyFields, isSubmitted } = form.formState
  const avisos: Partial<Record<string, Aviso>> = {}
  for (const issue of form.esquemaDe(valores).safeParse(valores).error?.issues ?? []) {
    const campo = String(issue.path[0])
    if (avisos[campo] || !(isSubmitted || (dirtyFields as Record<string, unknown>)[campo])) continue
    const falta = issue.code === 'custom' && issue.params?.falta === true
    avisos[campo] = { texto: issue.message, suave: falta && !isSubmitted && enfocado === campo }
  }
  for (const [campo, e] of Object.entries(errors)) {
    if (e?.type === 'api') avisos[campo] = { texto: String(e.message), suave: false }
  }
  return avisos
}

interface Props<T extends FieldValues> {
  form: Form<T>
  alEnviar: (valores: T) => Promise<unknown>
  children: ReactNode
  boton?: string
  alCancelar?: () => void
  cancelar?: string
  /** Un único botón a todo el ancho, para las páginas de acceso. */
  botonAncho?: boolean
}

/** Coloca cada error de la API en su campo; los que no tienen campo visible salen arriba. */
export function Formulario<T extends FieldValues>({ form, alEnviar, children, boton = 'Guardar', alCancelar, cancelar = 'Cancelar', botonAncho }: Props<T>) {
  const { errors, isSubmitting } = form.formState
  const [enfocado, setEnfocado] = useState<string | null>(null)
  const avisos = useAvisos(form, enfocado)
  const enviar = form.handleSubmit(async (valores) => {
    try {
      await alEnviar(valores)
    } catch (e) {
      const sueltos: string[] = []
      const campos = e instanceof ApiError ? Object.entries(e.campos) : []
      for (const [campo, message] of campos) {
        if (campo in valores) form.setError(campo as Path<T>, { type: 'api', message })
        else sueltos.push(message)
      }
      if (!campos.length) sueltos.push(e instanceof Error ? e.message : 'No se pudo guardar.')
      if (sueltos.length) form.setError('root', { type: 'api', message: sueltos.join(' ') })
    }
  })
  return (
    <Contexto value={{ form, avisos }}>
      <form onSubmit={enviar} onFocus={(e) => setEnfocado(e.target.getAttribute('name'))} onBlur={() => setEnfocado(null)} noValidate>
        {errors.root?.message && (
          <div className="mb-4" role="alert">
            <Nota tono="mal">{errors.root.message}</Nota>
          </div>
        )}
        <FieldGroup className="grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2">{children}</FieldGroup>
        <div className="mt-7 flex flex-wrap justify-end gap-2">
          {alCancelar && <Boton variante="borde" onClick={alCancelar}>{cancelar}</Boton>}
          <Boton type="submit" size={botonAncho ? 'lg' : 'default'} cargando={isSubmitting} className={cn(botonAncho && 'w-full text-base')}>{boton}</Boton>
        </div>
      </form>
    </Contexto>
  )
}

interface CampoProps { nombre: string; etiqueta: string; ayuda?: ReactNode; ancho?: boolean; opcional?: boolean }

function Marco({ id, nombre, etiqueta, ayuda, ancho, opcional, children }: CampoProps & { id: string; children: ReactNode }) {
  const aviso = useDatos().avisos[nombre]
  const error = aviso && !aviso.suave
  return (
    <Field data-invalid={!!error} className={cn('min-w-0 content-start gap-1.5', ancho && 'sm:col-span-2')}>
      <FieldLabel htmlFor={id} className="gap-1">
        {etiqueta}
        {opcional && <span className="font-normal text-tenue">(opcional)</span>}
      </FieldLabel>
      {children}
      {error ? <FieldError id={`${id}-nota`}>{aviso.texto}</FieldError> : (aviso || ayuda) && <FieldDescription id={`${id}-nota`} className="mt-0 nth-last-2:mt-0">{aviso?.texto ?? ayuda}</FieldDescription>}
    </Field>
  )
}

const useAtributos = (nombre: string) => {
  const id = useId()
  const aviso = useDatos().avisos[nombre]
  return { id, 'aria-invalid': !!aviso && !aviso.suave, 'aria-describedby': `${id}-nota` }
}

const useCampo = (nombre: string) => {
  const atributos = useAtributos(nombre)
  return { ...atributos, ...useDatos().form.register(nombre) }
}

/** Para los controles que no guardan justo lo que se escribe: listas, fechas, casillas y números. */
const useControl = (nombre: string) => {
  const atributos = useAtributos(nombre)
  const { field } = useController({ name: nombre, control: useDatos().form.control })
  return { field, props: { ...atributos, ref: field.ref, onBlur: field.onBlur } }
}

type EntradaProps = CampoProps & { accion?: ReactNode; prefijo?: string } & Omit<ComponentProps<'input'>, 'ref'>
/** Los que llevan números abren el teclado numérico en el móvil. */
const TECLADO = { entero: 'numeric', importe: 'decimal', documento: 'numeric', telefono: 'tel' } as const

/** `accion` es un botón dentro del campo, al final; `prefijo`, un texto fijo al principio. */
export function Texto({ formato, ...p }: EntradaProps & { formato?: keyof typeof TECLADO }) {
  if (p.type === 'date' || p.type === 'datetime-local') return <Fecha {...p} />
  return formato ? <ConFormato formato={formato} {...p} /> : <Entrada {...p} />
}

function Entrada({ nombre, etiqueta, ayuda, ancho, opcional, accion, prefijo, ...entrada }: EntradaProps) {
  const props = useCampo(nombre)
  return (
    <Marco {...{ id: props.id, nombre, etiqueta, ayuda, ancho, opcional }}>
      {accion || prefijo ? (
        <InputGroup>
          {prefijo && <InputGroupAddon align="inline-start">{prefijo}</InputGroupAddon>}
          <InputGroupInput {...entrada} {...props} />
          {accion && <InputGroupAddon align="inline-end">{accion}</InputGroupAddon>}
        </InputGroup>
      ) : (
        <Input {...entrada} {...props} />
      )}
    </Marco>
  )
}

function ConFormato({ nombre, etiqueta, ayuda, ancho, opcional, formato, accion: _, prefijo: __, ...input }: EntradaProps & { formato: keyof typeof TECLADO }) {
  const { field, props } = useControl(nombre)
  const mascara = useMascara(formato, field.value as string, field.onChange, field.ref)
  return (
    <Marco {...{ id: props.id, nombre, etiqueta, ayuda, ancho, opcional }}>
      <Input
        inputMode={TECLADO[formato]}
        autoComplete="off"
        {...input}
        {...props}
        name={nombre}
        {...mascara}
      />
    </Marco>
  )
}

function Fecha({ type, min, max, ...p }: EntradaProps) {
  const { field, props } = useControl(p.nombre)
  return (
    <Marco {...p} id={props.id}>
      <CampoFecha nombre={p.nombre} valor={field.value} alCambiar={field.onChange} conHora={type === 'datetime-local'} min={min?.toString()} max={max?.toString()} {...props} />
    </Marco>
  )
}

export function Parrafo(p: CampoProps) {
  const props = useCampo(p.nombre)
  return (
    <Marco id={props.id} {...p}>
      <Textarea rows={3} {...props} />
    </Marco>
  )
}

/** Con `consulta`, las opciones vienen de la API: mientras llegan se ve el esqueleto y, si fallan, cómo pedirlas otra vez. */
export function Lista({ opciones, vacio, disabled, consulta, ...p }: CampoProps & { opciones: Opcion[]; vacio?: string; disabled?: boolean; consulta?: Consulta }) {
  const { field, props } = useControl(p.nombre)
  return (
    <Marco id={props.id} {...p}>
      {consulta?.error && !consulta.data ? (
        <div role="alert" className="flex min-h-10 flex-wrap items-center gap-x-2 text-[14px] text-mal">
          No se pudo cargar la lista.
          <Button type="button" variant="link" onClick={() => void consulta.refetch()} className="h-auto p-0 text-current underline">Volver a intentar</Button>
        </div>
      ) : consulta?.isPending ? (
        <div role="status"><span className="sr-only">Cargando la lista</span><Skeleton className="h-10" /></div>
      ) : (
        <Elegir valor={field.value} alCambiar={field.onChange} opciones={opciones} vacio={vacio} sePuedeVaciar={p.opcional} disabled={disabled} {...props} />
      )}
    </Marco>
  )
}

/** Con `valor`, varias casillas del mismo nombre forman una lista; sin él, es un sí o no. */
export function Casilla({ nombre, etiqueta, ayuda, valor }: { nombre: string; etiqueta: string; ayuda?: string; valor?: string }) {
  const { field, props } = useControl(nombre)
  const { id } = props
  const lista = field.value as string[]
  const marcada = valor === undefined ? (field.value as boolean) : lista.includes(valor)
  const cambiar = (si: boolean) => field.onChange(valor === undefined ? si : si ? [...lista, valor] : lista.filter((v) => v !== valor))
  return (
    <FieldLabel htmlFor={id} className="cursor-pointer *:data-[slot=field]:p-3">
      <Field orientation="horizontal">
        <Checkbox checked={marcada} onCheckedChange={(v) => cambiar(v === true)} {...props} aria-describedby={ayuda && `${id}-ayuda`} />
        <FieldContent className="gap-0.5">
          <FieldTitle>{etiqueta}</FieldTitle>
          {ayuda && <FieldDescription id={`${id}-ayuda`}>{ayuda}</FieldDescription>}
        </FieldContent>
      </Field>
    </FieldLabel>
  )
}

export function Grupo({ nombre, titulo, extra, children }: { nombre: string; titulo: string; extra?: ReactNode; children: ReactNode }) {
  const aviso = useDatos().avisos[nombre]
  return (
    <FieldSet className="min-w-0 gap-2 sm:col-span-2">
      <FieldLegend variant="label" className="mb-1.5 data-[variant=label]:text-[15px]">{titulo}</FieldLegend>
      {extra}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{children}</div>
      <FieldError>{aviso?.texto}</FieldError>
    </FieldSet>
  )
}

/** Opciones que casi nunca hacen falta. Se abre solo si alguno de sus `campos` tiene un error. */
export function MasOpciones({ campos, titulo = 'Más opciones', children }: { campos: string[]; titulo?: string; children: ReactNode }) {
  const [abierto, setAbierto] = useState(false)
  const { avisos } = useDatos()
  const visible = abierto || campos.some((c) => avisos[c])
  const id = useId()
  return (
    <div className="sm:col-span-2">
      <button type="button" aria-expanded={visible} aria-controls={id} onClick={() => setAbierto(!visible)} className="flex min-h-10 items-center gap-2 rounded-lg font-semibold text-marca">
        <ChevronDown className={cn('size-4 transition-transform', visible && 'rotate-180')} aria-hidden />
        {titulo}
      </button>
      {/* Oculto, no desmontado: sus valores se conservan y el foco puede ir al campo con error. */}
      <div id={id} hidden={!visible} className="mt-3 grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2 [&[hidden]]:hidden">{children}</div>
    </div>
  )
}
