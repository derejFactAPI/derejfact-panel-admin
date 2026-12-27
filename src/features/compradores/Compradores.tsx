import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { z } from 'zod'
import { api } from '@/api/cliente'
import { useCambio, useCompradores } from '@/api/consultas'
import type { Comprador } from '@/api/tipos'
import { useSesion } from '@/app/sesion'
import { Boton, BotonIcono, Encabezado, Nota } from '@/components/basicos'
import { Confirmar, Dialogo } from '@/components/Dialogo'
import { Formulario, Texto, useFormulario } from '@/components/Formulario'
import { Tabla, type Columna } from '@/components/Tabla'
import { correoOpcional, opcional, requerido, rnc, telefonoOpcional } from '@/lib/validar'
import { documento, MASCARAS, telefono } from '@/lib/mascaras'

const COLUMNAS: Columna<Comprador>[] = [
  { titulo: 'Nombre o razón social', celda: (c) => c.razon_social, orden: (c) => c.razon_social },
  { titulo: 'RNC o cédula', celda: (c) => <span className="whitespace-nowrap">{documento(c.rnc_cedula)}</span>, orden: (c) => c.rnc_cedula },
  { titulo: 'Correo', celda: (c) => c.email || '—', orden: (c) => c.email ?? '' },
  { titulo: 'Teléfono', celda: (c) => <span className="whitespace-nowrap">{telefono(c.telefono)}</span> },
  { titulo: 'Dirección', celda: (c) => c.direccion || '—' },
]

export default function Compradores() {
  const compradores = useCompradores()
  const [editar, setEditar] = useState<Comprador | 'nuevo' | null>(null)
  const rol = useSesion().usuario?.rol
  const superadmin = rol === 'SUPERADMIN'
  const [borrar, setBorrar] = useState<Comprador | null>(null)
  const borrando = useCambio(() => api.borrar(`/clientes/${borrar!.rnc_cedula}/`), { rutas: ['/clientes/'], exito: 'Comprador eliminado', alTerminar: () => setBorrar(null) })
  return (
    <>
      <Encabezado titulo="Compradores" texto={superadmin ? 'Personas y negocios a los que facturan tus clientes. Los registra cada empresa.' : 'Personas y negocios a los que les facturas.'}>
        {!superadmin && <Boton icono={Plus} onClick={() => setEditar('nuevo')}>Nuevo comprador</Boton>}
      </Encabezado>
      {superadmin && compradores.data?.length === 0 ? (
        <Nota tono="aviso" titulo="La API todavía no entrega compradores al superadministrador">
          <p className="max-w-[70ch]">Cada empresa ve solo los suyos, y a este usuario le llega la lista vacía. Hay que cambiarlo en la API; en cuanto los entregue, aparecerán aquí.</p>
        </Nota>
      ) : (
        <Tabla
          consulta={compradores}
          columnas={COLUMNAS}
          clave={(c) => c.id}
          buscar={(c) => `${c.razon_social} ${c.rnc_cedula} ${c.email ?? ''} ${c.telefono ?? ''}`}
          pista="Buscar por nombre, RNC, correo o teléfono"
          vacio="No hay compradores."
          acciones={(c) => (
            <>
              <BotonIcono etiqueta={`Editar ${c.razon_social}`} icono={Pencil} onClick={() => setEditar(c)} />
              {rol !== 'USUARIO_EMPRESA' && <BotonIcono etiqueta={`Eliminar ${c.razon_social}`} icono={Trash2} peligro onClick={() => setBorrar(c)} />}
            </>
          )}
        />
      )}
      {editar && <FormComprador comprador={editar === 'nuevo' ? undefined : editar} alCerrar={() => setEditar(null)} />}
      {borrar && (
        <Confirmar titulo={`Eliminar «${borrar.razon_social}»`} texto="No se puede deshacer." boton="Eliminar comprador" peligro cargando={borrando.isPending} alConfirmar={() => borrando.mutate(undefined)} alCerrar={() => setBorrar(null)} />
      )}
    </>
  )
}

const esquema = (ocupado: (documento: string) => string | undefined) =>
  z.object({ rnc_cedula: rnc(ocupado), razon_social: requerido(undefined, 150), direccion: opcional(100), email: correoOpcional(), telefono: telefonoOpcional })

function FormComprador({ comprador: c, alCerrar }: { comprador?: Comprador; alCerrar: () => void }) {
  const compradores = useCompradores()
  const form = useFormulario({
    // Un comprador repetido hace responder 500 a la API: se avisa antes de enviar.
    esquema: esquema((doc) => compradores.data?.find((x) => x.rnc_cedula === doc && x.id !== c?.id)?.razon_social),
    inicial: { rnc_cedula: c?.rnc_cedula ?? '', razon_social: c?.razon_social ?? '', direccion: c?.direccion ?? '', email: c?.email ?? '', telefono: MASCARAS.telefono.limpiar(c?.telefono ?? '') },
  })
  const guardar = useCambio((d: object) => (c ? api.patch(`/clientes/${c.rnc_cedula}/`, d) : api.post('/clientes/', d)), {
    rutas: ['/clientes/'],
    exito: c ? 'Comprador actualizado' : 'Comprador registrado',
    alTerminar: alCerrar,
    silenciarError: true,
  })
  return (
    <Dialogo titulo={c ? 'Editar comprador' : 'Nuevo comprador'} alCerrar={alCerrar}>
      <Formulario form={form} alCancelar={alCerrar} alEnviar={(v) => guardar.mutateAsync(v)}>
        <Texto nombre="razon_social" etiqueta="Nombre o razón social" ancho />
        <Texto nombre="rnc_cedula" etiqueta="RNC o cédula" formato="documento" />
        <Texto nombre="telefono" etiqueta="Teléfono" formato="telefono" opcional />
        <Texto nombre="email" etiqueta="Correo" type="email" opcional ancho />
        <Texto nombre="direccion" etiqueta="Dirección" opcional ancho />
      </Formulario>
    </Dialogo>
  )
}
