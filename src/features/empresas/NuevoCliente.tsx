import { useQueryClient } from '@tanstack/react-query'
import { cn } from '@/lib/cn'
import { Check, KeyRound, Repeat, UserPlus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { z } from 'zod'
import { api } from '@/api/cliente'
import { duenoDelCorreo, useEmpresas, useUsuarios } from '@/api/consultas'
import type { Empresa } from '@/api/tipos'
import { Item, ItemContent, ItemMedia, ItemTitle } from '@/components/ui/item'
import { Encabezado, Nota } from '@/components/basicos'
import { Clave } from '@/components/Clave'
import { Formulario, Texto, useFormulario } from '@/components/Formulario'
import { clave, correo, correoOpcional, opcional, requerido, rnc, telefonoEmpresa } from '@/lib/validar'

const BORRADOR = 'df_nuevo_cliente'
const PASOS = ['Datos de la empresa', 'Administrador', 'Listo']

/** Los límites de dirección y correo son los de la DGII. */
const esquemaEmpresa = (yaRegistrada: (rnc: string) => string | undefined) =>
  z.object({
    rnc: rnc(yaRegistrada),
    razon_social: requerido(),
    nombre_comercial: opcional(),
    direccion: requerido('La DGII exige la dirección en cada factura.', 100),
    correo: correoOpcional(80),
    telefono: telefonoEmpresa,
  })
type DatosEmpresa = z.infer<ReturnType<typeof esquemaEmpresa>>
const VACIA: DatosEmpresa = { rnc: '', razon_social: '', nombre_comercial: '', direccion: '', correo: '', telefono: '' }

const esquemaAdmin = (yaRegistrado: (correo: string) => string | undefined) => z.object({ nombre: requerido(undefined, 100), apellido: requerido(undefined, 100), email: correo(yaRegistrado), password: clave })

/** El borrador guarda la empresa ya creada para no duplicarla al recargar. Nunca guarda contraseñas. */
interface Borrador { datos: DatosEmpresa; empresa?: { id: string; razon_social: string } }
const leer = (): Borrador => {
  try {
    return (JSON.parse(sessionStorage.getItem(BORRADOR) ?? 'null') as Borrador | null) ?? { datos: VACIA }
  } catch {
    return { datos: VACIA }
  }
}

export default function NuevoCliente() {
  const [borrador, setBorrador] = useState(leer)
  const [admin, setAdmin] = useState<string | null>(null)
  const [vuelta, setVuelta] = useState(0)
  const paso = admin !== null ? 2 : borrador.empresa ? 1 : 0

  useEffect(() => sessionStorage.setItem(BORRADOR, JSON.stringify(borrador)), [borrador])
  const terminar = (texto: string) => setAdmin(texto)
  const empezar = () => {
    setBorrador({ datos: VACIA })
    setAdmin(null)
    setVuelta((v) => v + 1)
  }

  return (
    <div className="max-w-2xl">
      <Encabezado titulo="Nuevo cliente" texto="Registra la empresa y la persona que la administrará." />
      <ol className="mb-8 flex flex-wrap gap-x-6 gap-y-2">
        {PASOS.map((p, i) => (
          <li key={p} aria-current={i === paso ? 'step' : undefined} className={cn('flex items-center gap-2 font-semibold', i > paso ? 'text-tenue' : 'text-tinta')}>
            <span className={cn('inline-flex size-7 items-center justify-center rounded-full text-[14px]', i <= paso ? 'bg-primary text-primary-foreground' : 'bg-suave')}>
              {i < paso ? <Check className="size-4" aria-label="Hecho" /> : i + 1}
            </span>
            {p}
          </li>
        ))}
      </ol>
      {paso === 0 && (
        <PasoEmpresa
          key={vuelta}
          inicial={borrador.datos}
          alEscribir={(datos) => setBorrador((b) => ({ ...b, datos }))}
          alCrear={(empresa) => setBorrador((b) => ({ ...b, empresa }))}
        />
      )}
      {paso === 1 && <PasoAdmin empresa={borrador.empresa!} alCrear={terminar} />}
      {paso === 2 && <Listo empresa={borrador.empresa!} admin={admin!} alEmpezar={empezar} />}
    </div>
  )
}

function PasoEmpresa({ inicial, alEscribir, alCrear }: { inicial: DatosEmpresa; alEscribir: (d: DatosEmpresa) => void; alCrear: (e: { id: string; razon_social: string }) => void }) {
  const cache = useQueryClient()
  const empresas = useEmpresas()
  // El borrador guardado puede ser de antes de que existiera algún campo.
  const form = useFormulario({ esquema: esquemaEmpresa((rnc) => empresas.data?.find((e) => e.rnc === rnc)?.razon_social), inicial: { ...VACIA, ...inicial } })
  const { watch } = form
  useEffect(() => {
    const s = watch((v) => alEscribir({ ...VACIA, ...v }))
    return () => s.unsubscribe()
    // alEscribir solo llama a un setState estable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watch])
  return (
    <Formulario
      form={form}
      boton="Crear empresa y seguir"
      alEnviar={async (v) => {
        await api.post('/empresas/', { ...v, activa: true })
        // La API no devuelve el id de la empresa creada: se busca por su RNC.
        const lista = await api.todos<Empresa>('/empresas/')
        cache.setQueryData(['/empresas/', {}], lista)
        const creada = lista.find((e) => e.rnc === v.rnc)
        if (!creada) throw new Error('La empresa se creó, pero la API no la devolvió en la lista. Búscala en Empresas.')
        alCrear({ id: creada.id, razon_social: creada.razon_social })
      }}
    >
      <Texto nombre="razon_social" etiqueta="Razón social" ancho ayuda="Tal como aparece en la DGII." />
      <Texto nombre="rnc" etiqueta="RNC o cédula" formato="documento" ayuda="9 u 11 dígitos. Los guiones se ponen solos." />
      <Texto nombre="nombre_comercial" etiqueta="Nombre comercial" opcional ayuda="Si se conoce por otro nombre." />
      <Texto nombre="direccion" etiqueta="Dirección" ancho ayuda="Se imprime en las facturas. Máximo 100 caracteres." />
      <Texto nombre="correo" etiqueta="Correo de la empresa" type="email" opcional ayuda="Sale en sus facturas." />
      <Texto nombre="telefono" etiqueta="Teléfono" formato="telefono" opcional />
    </Formulario>
  )
}

function PasoAdmin({ empresa, alCrear }: { empresa: { id: string; razon_social: string }; alCrear: (email: string) => void }) {
  const usuarios = useUsuarios()
  const cache = useQueryClient()
  const form = useFormulario({ esquema: esquemaAdmin((email) => duenoDelCorreo(usuarios.data, email)), inicial: { nombre: '', apellido: '', email: '', password: '' } })
  return (
    <>
      <div className="mb-6"><Nota tono="ok">«{empresa.razon_social}» ya está creada. Falta quién la administra.</Nota></div>
      <Formulario
        form={form}
        boton="Crear administrador"
        cancelar="Hacerlo después"
        alCancelar={() => alCrear('')}
        alEnviar={async (v) => {
          await api.post('/usuarios/', { ...v, rol: 'ADMIN_EMPRESA', empresa: empresa.id, is_active: true })
          void cache.invalidateQueries({ queryKey: ['/usuarios/'] })
          alCrear(v.email)
        }}
      >
        <Texto nombre="nombre" etiqueta="Nombre" autoComplete="off" />
        <Texto nombre="apellido" etiqueta="Apellido" autoComplete="off" />
        <Texto nombre="email" etiqueta="Correo para entrar" type="email" autoComplete="off" ancho />
        <Clave visible etiqueta="Contraseña inicial" autoComplete="new-password" ayuda="Al menos 8 caracteres. Dásela a esa persona; después podrá cambiarla." />
      </Formulario>
    </>
  )
}

function Listo({ empresa, admin, alEmpezar }: { empresa: { id: string; razon_social: string }; admin: string; alEmpezar: () => void }) {
  // Al salir de esta pantalla el borrador ya no sirve.
  useEffect(() => () => sessionStorage.removeItem(BORRADOR), [])
  return (
    <>
      <Nota tono="ok" titulo={`${empresa.razon_social} está registrada`}>
        {admin ? `${admin} la administra.` : 'Puedes añadir su administrador desde la ficha de la empresa.'}
      </Nota>
      <h2 className="mt-7 mb-3 text-lg font-semibold">Para que pueda facturar</h2>
      <div className="grid gap-3">
        <Item asChild variant="outline">
          <Link to={`/suscripciones?nueva&empresa=${empresa.id}`}>
            <ItemMedia><Repeat className="size-5 text-marca" aria-hidden /></ItemMedia>
            <ItemContent><ItemTitle>Asignar un plan y su primer paquete</ItemTitle></ItemContent>
          </Link>
        </Item>
        <Item asChild variant="outline">
          <Link to={`/api-keys?nueva&empresa=${empresa.id}`}>
            <ItemMedia><KeyRound className="size-5 text-marca" aria-hidden /></ItemMedia>
            <ItemContent><ItemTitle>Crear la API Key de su punto de venta</ItemTitle></ItemContent>
          </Link>
        </Item>
        <Item asChild variant="outline" className="text-left hover:bg-accent/50">
          <button type="button" onClick={alEmpezar}>
            <ItemMedia><UserPlus className="size-5 text-marca" aria-hidden /></ItemMedia>
            <ItemContent><ItemTitle>Registrar otro cliente</ItemTitle></ItemContent>
          </button>
        </Item>
      </div>
    </>
  )
}
