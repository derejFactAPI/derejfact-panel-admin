import { z } from 'zod'
import { api } from '@/api/cliente'
import { ESTADOS_EMPRESA } from '@/api/constantes'
import { useCambio, useEmpresas } from '@/api/consultas'
import type { Empresa } from '@/api/tipos'
import { Dialogo } from '@/components/Dialogo'
import { Casilla, Formulario, Lista, Texto, useFormulario } from '@/components/Formulario'
import { correoOpcional, opcional, requerido, rnc, telefonoEmpresa } from '@/lib/validar'

const esquema = (deOtra: (rnc: string) => string | undefined) =>
  z.object({
    rnc: rnc(deOtra),
    razon_social: requerido(),
    nombre_comercial: opcional(),
    direccion: opcional(100),
    correo: correoOpcional(80),
    telefono: telefonoEmpresa,
    estado: z.string(),
    activa: z.boolean(),
  })

export function FormEmpresa({ empresa, alCerrar }: { empresa: Empresa; alCerrar: () => void }) {
  const empresas = useEmpresas()
  const form = useFormulario({
    esquema: esquema((rnc) => empresas.data?.find((e) => e.rnc === rnc && e.id !== empresa.id)?.razon_social),
    inicial: {
      rnc: empresa.rnc.replace(/-/g, ''),
      razon_social: empresa.razon_social,
      nombre_comercial: empresa.nombre_comercial ?? '',
      direccion: '',
      correo: '',
      telefono: '',
      estado: empresa.estado,
      activa: empresa.activa,
    },
  })
  const guardar = useCambio((d: object) => api.patch(`/empresas/${empresa.id}/`, d), {
    rutas: ['/empresas/', 'empresa'],
    exito: 'Empresa actualizada',
    alTerminar: alCerrar,
    silenciarError: true,
  })
  return (
    <Dialogo titulo="Editar empresa" texto={empresa.razon_social} alCerrar={alCerrar}>
      <Formulario
        form={form}
        alCancelar={alCerrar}
        // La API guarda dirección, correo y teléfono, pero la ficha no los trae: vacíos no se envían para no borrarlos.
        alEnviar={({ direccion, correo, telefono, ...v }) => guardar.mutateAsync({ ...v, ...(direccion && { direccion }), ...(correo && { correo }), ...(telefono && { telefono }) })}
      >
        <Texto nombre="razon_social" etiqueta="Razón social" ancho />
        <Texto nombre="rnc" etiqueta="RNC o cédula" formato="documento" />
        <Texto nombre="nombre_comercial" etiqueta="Nombre comercial" opcional ayuda="Si se conoce por otro nombre." />
        <Texto nombre="direccion" etiqueta="Dirección" opcional ancho ayuda="Sale en sus facturas. La API no enseña la que ya está guardada: déjala vacía para no cambiarla." />
        <Texto nombre="correo" etiqueta="Correo" type="email" opcional ayuda="Sale en sus facturas. Vacío: no cambia." />
        <Texto nombre="telefono" etiqueta="Teléfono" formato="telefono" opcional ayuda="Vacío: no cambia." />
        {/* «Pendiente de certificado» lo pone y lo quita la API al cargar el certificado. */}
        <Lista nombre="estado" etiqueta="Estado" opciones={ESTADOS_EMPRESA.filter((o) => o.valor !== 'PENDIENTE_CERTIFICADO' || empresa.estado === o.valor)} ayuda="Suspendida o cancelada, no puede facturar." />
        {/* Repite lo que ya hace el estado: solo se enseña para poder desbloquear a quien lo tenga apagado. */}
        {!empresa.activa && (
          <div className="sm:col-span-2">
            <Casilla nombre="activa" etiqueta="Desbloquear la empresa" ayuda="Está bloqueada y no puede facturar, aunque su estado diga otra cosa." />
          </div>
        )}
      </Formulario>
    </Dialogo>
  )
}
