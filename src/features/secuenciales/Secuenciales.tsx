import { Lock, LockOpen, Pencil, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { z } from 'zod'
import { api } from '@/api/cliente'
import { textoDe, tiposParaElegir, TIPOS_CON_VENCIMIENTO, TIPOS_ECF } from '@/api/constantes'
import { useCambio, useEmpresas, useNombres, useSecuenciales } from '@/api/consultas'
import type { Secuencial } from '@/api/tipos'
import { useSesion } from '@/app/sesion'
import { Boton, BotonIcono, Encabezado, Etiqueta, Nota, Uso } from '@/components/basicos'
import { Confirmar, Dialogo } from '@/components/Dialogo'
import { Formulario, Lista, Texto, useFormulario } from '@/components/Formulario'
import { Filtro, Tabla, type Columna } from '@/components/Tabla'
import { aFechaInput, fecha, numero } from '@/lib/formato'
import { dia, diaOpcional, enCampo, entero, requerido } from '@/lib/validar'
import { documento } from '@/lib/mascaras'
import { FormRango } from './FormRango'

const usados = (s: Secuencial) => Math.max(0, s.ultimo_numero - s.minimo_asignado + 1)
const total = (s: Secuencial) => s.maximo_asignado - s.minimo_asignado + 1
const situacion = (s: Secuencial) => (s.cerrado_at ? 'cerrado' : s.bloqueado ? 'bloqueado' : s.casi_agotado ? 'agotandose' : 'disponible')
const SITUACIONES = [
  { valor: 'disponible', texto: 'Disponible', tono: 'ok' as const },
  { valor: 'agotandose', texto: 'Casi agotado', tono: 'aviso' as const },
  { valor: 'bloqueado', texto: 'Bloqueado', tono: 'mal' as const },
  { valor: 'cerrado', texto: 'Reemplazado', tono: 'neutro' as const },
]

export default function Secuenciales() {
  const secuenciales = useSecuenciales()
  const nombres = useNombres()
  const superadmin = useSesion().usuario?.rol === 'SUPERADMIN'
  const [q] = useSearchParams()
  const [filtro, setFiltro] = useState(q.get('estado') ?? '')
  const [editar, setEditar] = useState<Secuencial | 'nuevo' | null>(null)
  const [cambiar, setCambiar] = useState<Secuencial | null>(null)
  const [registrar, setRegistrar] = useState(false)
  const nombre = (s: Secuencial) => (superadmin ? `${nombres.empresa(s.empresa)}, tipo ${s.tipo_ecf}` : `Tipo ${s.tipo_ecf}`)

  const cambiando = useCambio(
    (motivo: string) => (cambiar!.bloqueado ? api.post(`/secuenciales/${cambiar!.id}/desbloquear/`) : api.post(`/secuenciales/${cambiar!.id}/bloquear/`, { motivo })),
    { rutas: ['/secuenciales/'], exito: cambiar?.bloqueado ? 'Secuencia desbloqueada' : 'Secuencia bloqueada', alTerminar: () => setCambiar(null) },
  )
  const columnas = useMemo<Columna<Secuencial>[]>(
    () => [
      { titulo: 'Empresa', celda: (s) => nombres.empresa(s.empresa), orden: (s) => nombres.empresa(s.empresa) },
      { titulo: 'Tipo', celda: (s) => textoDe(TIPOS_ECF, s.tipo_ecf), orden: (s) => s.tipo_ecf },
      { titulo: 'Rango', celda: (s) => `${numero(s.minimo_asignado)} a ${numero(s.maximo_asignado)}` },
      { titulo: 'Próximo e-NCF', celda: (s) => s.proximo_encf ?? '—' },
      { titulo: 'Usados', celda: (s) => <Uso usado={usados(s)} total={total(s)} />, orden: (s) => usados(s) / total(s) },
      { titulo: 'Vence', celda: (s) => fecha(s.fecha_vencimiento_secuencia), orden: (s) => s.fecha_vencimiento_secuencia ?? '9' },
      {
        titulo: 'Estado',
        celda: (s) => {
          const e = SITUACIONES.find((x) => x.valor === situacion(s))!
          return (
            <>
              <Etiqueta tono={e.tono}>{e.texto}</Etiqueta>
              {s.bloqueado && s.motivo_bloqueo && <span className="mt-0.5 block text-[13px] text-tenue">{s.motivo_bloqueo}</span>}
            </>
          )
        },
        orden: situacion,
      },
    ],
    [nombres],
  )
  const visibles = superadmin ? columnas : columnas.filter((c) => c.titulo !== 'Empresa')
  return (
    <>
      <Encabezado titulo="Secuenciales" texto={superadmin ? 'Rangos de e-NCF que la DGII autorizó a cada empresa. Los registra su punto de venta.' : 'Rangos de e-NCF que la DGII te autorizó. Normalmente los envía tu punto de venta; también puedes registrarlos aquí.'}>
        {superadmin
          ? <Boton variante="suave" icono={Plus} onClick={() => setEditar('nuevo')}>Registrar por soporte</Boton>
          : <Boton icono={Plus} onClick={() => setRegistrar(true)}>Registrar secuencia</Boton>}
      </Encabezado>
      <Tabla
        consulta={{ ...secuenciales, isPending: secuenciales.isPending || nombres.cargando, data: secuenciales.data?.filter((s) => !filtro || situacion(s) === filtro) }}
        columnas={visibles}
        clave={(s) => s.id}
        buscar={(s) => `${nombres.empresa(s.empresa)} ${nombres.rnc(s.empresa)} ${textoDe(TIPOS_ECF, s.tipo_ecf)}`}
        pista={superadmin ? 'Buscar por empresa, RNC o tipo' : 'Buscar por tipo'}
        filtros={<Filtro etiqueta="Estado" valor={filtro} alCambiar={setFiltro} opciones={SITUACIONES} todos="Todos los estados" />}
        vacio="No hay secuencias con este filtro."
        // Los reemplazados quedan como historial: la API no deja tocarlos.
        acciones={(s) => !s.cerrado_at && (
          <>
            <BotonIcono etiqueta={`Cambiar vencimiento de ${nombre(s)}`} icono={Pencil} onClick={() => setEditar(s)} />
            <BotonIcono etiqueta={`${s.bloqueado ? 'Desbloquear' : 'Bloquear'} ${nombre(s)}`} icono={s.bloqueado ? LockOpen : Lock} peligro={!s.bloqueado} onClick={() => setCambiar(s)} />
          </>
        )}
      />
      {editar && <FormSecuencial secuencial={editar === 'nuevo' ? undefined : editar} alCerrar={() => setEditar(null)} />}
      {registrar && <FormRango alCerrar={() => setRegistrar(false)} />}
      {cambiar && (
        <Confirmar
          titulo={`${cambiar.bloqueado ? 'Desbloquear' : 'Bloquear'} secuencia`}
          texto={cambiar.bloqueado ? `${nombre(cambiar)}. Podrá volver a facturar con este tipo.` : `${nombre(cambiar)}. No podrá emitir este tipo de comprobante hasta que la desbloquees.`}
          motivo={cambiar.bloqueado ? undefined : 'Motivo'}
          boton={cambiar.bloqueado ? 'Desbloquear' : 'Bloquear'}
          peligro={!cambiar.bloqueado}
          cargando={cambiando.isPending}
          alConfirmar={(m) => cambiando.mutate(m)}
          alCerrar={() => setCambiar(null)}
        />
      )}
    </>
  )
}

/** El primero cabe en un entero normal de la base de datos; el último llega a los 10 dígitos del e-NCF. */
const esquema = (v: Valores) =>
  z
    .object({
      empresa: requerido('Elige una empresa.'),
      tipo_ecf: z.string(),
      minimo_asignado: entero(1),
      maximo_asignado: entero(1, 9_999_999_999),
      fecha_vencimiento_secuencia: TIPOS_CON_VENCIMIENTO.includes(v.tipo_ecf) ? dia({ min: aFechaInput(new Date()) }) : diaOpcional({ min: aFechaInput(new Date()) }),
    })
    .refine((x) => !/^\d+$/.test(x.minimo_asignado) || !/^\d+$/.test(x.maximo_asignado) || Number(x.maximo_asignado) >= Number(x.minimo_asignado), enCampo('maximo_asignado', 'Tiene que ser igual o mayor que el primero.', { falta: true }))
interface Valores { empresa: string; tipo_ecf: string; minimo_asignado: string; maximo_asignado: string; fecha_vencimiento_secuencia: string }

function FormSecuencial({ secuencial: s, alCerrar }: { secuencial?: Secuencial; alCerrar: () => void }) {
  const empresas = useEmpresas()
  const form = useFormulario<Valores>({
    esquema,
    inicial: {
      empresa: s?.empresa ?? '',
      tipo_ecf: String(s?.tipo_ecf ?? '31'),
      minimo_asignado: String(s?.minimo_asignado ?? '1'),
      maximo_asignado: String(s?.maximo_asignado ?? ''),
      fecha_vencimiento_secuencia: s?.fecha_vencimiento_secuencia ?? '',
    },
  })
  const guardar = useCambio((d: object) => (s ? api.patch(`/secuenciales/${s.id}/`, d) : api.post('/secuenciales/', d)), {
    rutas: ['/secuenciales/'],
    exito: s ? 'Vencimiento actualizado' : 'Rango creado',
    alTerminar: alCerrar,
    silenciarError: true,
  })
  const tipo = form.watch('tipo_ecf')
  return (
    <Dialogo
      titulo={s ? 'Cambiar vencimiento' : 'Registrar rango por soporte'}
      texto={s ? 'La empresa, el tipo y el rango no se pueden cambiar después de crearlos.' : 'Copia los números de la autorización de la DGII. Después no se podrán cambiar.'}
      alCerrar={alCerrar}
    >
      {!s && (
        <div className="mb-5">
          <Nota tono="aviso" titulo="Úsalo solo si el punto de venta no puede">Lo normal es que lo registre el punto de venta con su API Key. Mientras este rango siga vigente, la API rechazará otro del mismo tipo.</Nota>
        </div>
      )}
      <Formulario
        form={form}
        alCancelar={alCerrar}
        alEnviar={(v) => {
          const fecha_vencimiento_secuencia = v.fecha_vencimiento_secuencia || null
          return guardar.mutateAsync(
            s ? { fecha_vencimiento_secuencia } : { ...v, tipo_ecf: Number(v.tipo_ecf), minimo_asignado: Number(v.minimo_asignado), maximo_asignado: Number(v.maximo_asignado), fecha_vencimiento_secuencia },
          )
        }}
      >
        {!s && (
          <>
            <Lista nombre="empresa" consulta={empresas} etiqueta="Empresa" ancho vacio="Elige una empresa" opciones={(empresas.data ?? []).map((e) => ({ valor: e.id, texto: `${e.razon_social} · ${documento(e.rnc)}` }))} />
            <Lista nombre="tipo_ecf" etiqueta="Tipo de comprobante" ancho opciones={tiposParaElegir()} />
            <Texto nombre="minimo_asignado" etiqueta="Desde el número" formato="entero" maxLength={13} ayuda="Sin la letra ni el tipo: E310000000001 es 1." />
            <Texto nombre="maximo_asignado" etiqueta="Hasta el número" formato="entero" maxLength={13} />
          </>
        )}
        <Texto nombre="fecha_vencimiento_secuencia" etiqueta="Vencimiento" type="date" min={aFechaInput(new Date())} ancho opcional={!TIPOS_CON_VENCIMIENTO.includes(tipo)} ayuda={TIPOS_CON_VENCIMIENTO.includes(tipo) ? 'La que aparece en la autorización de la DGII.' : 'Las facturas de este tipo pueden no tener fecha.'} />
      </Formulario>
    </Dialogo>
  )
}
