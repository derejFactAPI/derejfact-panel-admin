import { Pencil, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { ROLES } from '@/api/constantes'
import { useUsuarios } from '@/api/consultas'
import type { Usuario } from '@/api/tipos'
import { useSesion } from '@/app/sesion'
import { Boton, BotonIcono, Encabezado, Estado, Iniciales, SiNo } from '@/components/basicos'
import { Filtro, Tabla, type Columna } from '@/components/Tabla'
import { FormUsuario } from './FormUsuario'

const nombreDe = (u: Usuario) => `${u.nombre} ${u.apellido}`.trim() || u.email

const COLUMNAS: Columna<Usuario>[] = [
  { titulo: 'Nombre', celda: (u) => <span className="flex items-center gap-3"><Iniciales nombre={nombreDe(u)} />{nombreDe(u)}</span>, orden: nombreDe },
  { titulo: 'Correo', celda: (u) => u.email, orden: (u) => u.email },
  { titulo: 'Rol', celda: (u) => <Estado de={ROLES} valor={u.rol} />, orden: (u) => u.rol },
  { titulo: 'Empresa', celda: (u) => u.empresa_detalle?.razon_social ?? '—', orden: (u) => u.empresa_detalle?.razon_social ?? '' },
  { titulo: 'Acceso', celda: (u) => <SiNo valor={u.is_active} />, orden: (u) => Number(u.is_active) },
]

export default function Usuarios() {
  const usuarios = useUsuarios()
  const [editar, setEditar] = useState<Usuario | 'nuevo' | null>(null)
  const [rol, setRol] = useState('')
  const superadmin = useSesion().usuario?.rol === 'SUPERADMIN'
  return (
    <>
      <Encabezado titulo="Usuarios" texto={superadmin ? 'Personas que pueden entrar a DerejFact y la empresa a la que pertenecen.' : 'Personas de tu empresa. Para dar de alta a alguien, pídelo al soporte de DerejFact.'}>
        {superadmin && <Boton icono={UserPlus} onClick={() => setEditar('nuevo')}>Nuevo usuario</Boton>}
      </Encabezado>
      <Tabla
        consulta={{ ...usuarios, data: usuarios.data?.filter((u) => !rol || u.rol === rol) }}
        columnas={superadmin ? COLUMNAS : COLUMNAS.filter((c) => c.titulo !== 'Empresa')}
        clave={(u) => u.id}
        buscar={(u) => `${nombreDe(u)} ${u.email} ${u.empresa_detalle?.razon_social ?? ''}`}
        pista="Buscar por nombre, correo o empresa"
        filtros={<Filtro etiqueta="Rol" valor={rol} alCambiar={setRol} opciones={superadmin ? ROLES : ROLES.filter((r) => r.valor !== 'SUPERADMIN')} todos="Todos los roles" />}
        vacio="No hay usuarios con este filtro."
        acciones={(u) => <BotonIcono etiqueta={`Editar ${nombreDe(u)}`} icono={Pencil} onClick={() => setEditar(u)} />}
      />
      {editar && <FormUsuario usuario={editar === 'nuevo' ? undefined : editar} alCerrar={() => setEditar(null)} />}
    </>
  )
}
