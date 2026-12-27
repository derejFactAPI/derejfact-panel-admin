import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { z } from 'zod'
import { api } from '@/api/cliente'
import { useCambio, useLista } from '@/api/consultas'
import { useSesion } from '@/app/sesion'
import { Boton, BotonIcono, Encabezado } from '@/components/basicos'
import { Confirmar, Dialogo } from '@/components/Dialogo'
import { Formulario, Lista, Texto, useFormulario } from '@/components/Formulario'
import { Pestanas, Tabla, type Columna } from '@/components/Tabla'
import { codigoDe, monedaIso, opcional, requerido } from '@/lib/validar'
import { CATALOGOS, type Campo, type Catalogo, type Fila } from './definicion'

export default function Catalogos() {
  const [q, setQ] = useSearchParams()
  const catalogo = CATALOGOS.find((c) => c.ruta === q.get('ver')) ?? CATALOGOS[0]!
  const superadmin = useSesion().usuario?.rol === 'SUPERADMIN'
  return (
    <>
      <Encabezado titulo="Catálogos DGII" texto={superadmin ? 'Códigos oficiales que se usan en las facturas. Cámbialos solo si la DGII los cambia.' : 'Códigos oficiales que se usan en las facturas.'} />
      <Pestanas valor={catalogo.ruta} alCambiar={(ver) => setQ({ ver }, { replace: true })} opciones={CATALOGOS.map((c) => ({ valor: c.ruta, texto: c.nombre }))}>
        <Catalogo key={catalogo.ruta} catalogo={catalogo} editable={superadmin} />
      </Pestanas>
    </>
  )
}

function Catalogo({ catalogo, editable }: { catalogo: Catalogo; editable: boolean }) {
  const ruta = `/${catalogo.ruta}/`
  const filas = useLista<Fila>(ruta)
  const [editar, setEditar] = useState<Fila | 'nuevo' | null>(null)
  const [borrar, setBorrar] = useState<Fila | null>(null)
  const id = (f: Fila) => String(f[catalogo.clave])
  const nombre = (f: Fila) => String(f.nombre || f.descripcion || id(f))
  const borrando = useCambio(() => api.borrar(`${ruta}${encodeURIComponent(id(borrar!))}/`), {
    rutas: catalogo.ruta === 'provincias' ? [ruta, '/municipios/'] : [ruta],
    exito: 'Registro eliminado',
    alTerminar: () => setBorrar(null),
  })
  const columnas = useMemo<Columna<Fila>[]>(
    () =>
      catalogo.campos.map((c) => {
        const texto = (f: Fila) => String((c.mostrar ? f[c.mostrar] : c.opciones?.find((o) => o.valor === f[c.nombre])?.texto) ?? f[c.nombre] ?? '') || '—'
        return { titulo: c.etiqueta, celda: texto, orden: (f) => (typeof f[c.nombre] === 'number' ? Number(f[c.nombre]) : texto(f)) }
      }),
    [catalogo],
  )
  return (
    <>
      <Tabla
        consulta={filas}
        columnas={columnas}
        clave={id}
        buscar={(f) => Object.values(f).join(' ')}
        pista={`Buscar en ${catalogo.nombre.toLowerCase()}`}
        filtros={editable && <Boton icono={Plus} onClick={() => setEditar('nuevo')}>Añadir</Boton>}
        vacio="Este catálogo está vacío en la API."
        acciones={editable ? (f) => (
          <>
            <BotonIcono etiqueta={`Editar ${nombre(f)}`} icono={Pencil} onClick={() => setEditar(f)} />
            <BotonIcono etiqueta={`Eliminar ${nombre(f)}`} icono={Trash2} peligro onClick={() => setBorrar(f)} />
          </>
        ) : undefined}
      />
      {editar && <FormCatalogo catalogo={catalogo} fila={editar === 'nuevo' ? undefined : editar} alCerrar={() => setEditar(null)} />}
      {borrar && (
        <Confirmar
          titulo={`Eliminar «${nombre(borrar)}»`}
          texto={catalogo.ruta === 'provincias' ? 'También se borran todos sus municipios. No se puede deshacer.' : 'Las facturas que usen este código dejarán de validarse. No se puede deshacer.'}
          boton="Eliminar"
          peligro
          cargando={borrando.isPending}
          alConfirmar={() => borrando.mutate(undefined)}
          alCerrar={() => setBorrar(null)}
        />
      )}
    </>
  )
}

const validador = (c: Campo) => {
  if (c.nombre === 'codigo') return codigoDe(c.largo!)
  if (c.nombre === 'codigo_iso') return monedaIso
  return c.opcional ? opcional(c.largo) : requerido(undefined, c.largo)
}

function FormCatalogo({ catalogo, fila, alCerrar }: { catalogo: Catalogo; fila?: Fila; alCerrar: () => void }) {
  const ruta = `/${catalogo.ruta}/`
  const provincias = useLista<Fila>('/provincias/', {}, catalogo.ruta === 'municipios')
  const esquema = useMemo(() => z.object(Object.fromEntries(catalogo.campos.map((c) => [c.nombre, validador(c)]))), [catalogo])
  const form = useFormulario<Record<string, string>>({
    esquema: esquema as never,
    inicial: Object.fromEntries(catalogo.campos.map((c) => [c.nombre, String(fila?.[c.nombre] ?? c.opciones?.[0]?.valor ?? '')])),
  })
  const guardar = useCambio((d: object) => (fila ? api.patch(`${ruta}${encodeURIComponent(String(fila[catalogo.clave]))}/`, d) : api.post(ruta, d)), {
    rutas: [ruta],
    exito: fila ? 'Registro actualizado' : 'Registro añadido',
    alTerminar: alCerrar,
    silenciarError: true,
  })
  return (
    <Dialogo titulo={`${fila ? 'Editar' : 'Añadir'} en ${catalogo.nombre.toLowerCase()}`} alCerrar={alCerrar}>
      <Formulario
        form={form}
        alCancelar={alCerrar}
        // El código es la clave del registro: cambiarlo crearía otro distinto.
        alEnviar={(v) => guardar.mutateAsync(fila ? Object.fromEntries(Object.entries(v).filter(([k]) => k !== catalogo.clave)) : v)}
      >
        {catalogo.campos
          .filter((c) => !fila || c.nombre !== catalogo.clave)
          .map((c) =>
            c.nombre === 'provincia' ? (
              <Lista key={c.nombre} nombre={c.nombre} etiqueta={c.etiqueta} ancho consulta={provincias} vacio="Elige una provincia" opciones={(provincias.data ?? []).map((p) => ({ valor: String(p.codigo), texto: String(p.nombre) }))} />
            ) : c.opciones ? (
              <Lista key={c.nombre} nombre={c.nombre} etiqueta={c.etiqueta} opciones={c.opciones} />
            ) : (
              <Texto key={c.nombre} nombre={c.nombre} etiqueta={c.etiqueta} opcional={c.opcional} ancho={(c.largo ?? 0) > 20} />
            ),
          )}
      </Formulario>
    </Dialogo>
  )
}
