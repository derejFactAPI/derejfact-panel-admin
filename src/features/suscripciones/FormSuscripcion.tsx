import { useEffect } from 'react'
import { z } from 'zod'
import { api } from '@/api/cliente'
import { CICLOS, ESTADOS_SUSCRIPCION } from '@/api/constantes'
import { useCambio, useEmpresas, usePlanes } from '@/api/consultas'
import type { Suscripcion } from '@/api/tipos'
import { avisar } from '@/components/Avisos'
import { Dialogo } from '@/components/Dialogo'
import { Casilla, Formulario, Lista, MasOpciones, Texto, useFormulario } from '@/components/Formulario'
import { paqueteDePlan } from '@/features/paquetes/vigentes'
import { aFechaInput, dinero, fecha, numero, primeraRenovacion, sumarMeses } from '@/lib/formato'
import { dia, enCampo, enteroOpcional, requerido } from '@/lib/validar'
import { documento, esDia } from '@/lib/mascaras'

const esquema = z
  .object({
    empresa: requerido('Elige una empresa.'),
    plan: requerido('Elige un plan.'),
    ciclo: z.string(),
    estado: z.string(),
    fecha_inicio: dia(),
    fecha_renovacion: dia(),
    fecha_corte: enteroOpcional(1, 31),
    asignar: z.boolean(),
  })
  .refine((v) => !esDia(v.fecha_inicio) || !esDia(v.fecha_renovacion) || v.fecha_renovacion >= v.fecha_inicio, enCampo('fecha_renovacion', 'No puede ser anterior al inicio.'))

export function FormSuscripcion({ suscripcion: s, empresa, alCerrar }: { suscripcion?: Suscripcion; empresa: string; alCerrar: () => void }) {
  const empresas = useEmpresas()
  const planes = usePlanes()
  const hoy = aFechaInput(new Date())
  const form = useFormulario({
    esquema,
    inicial: {
      empresa: s?.empresa ?? empresa,
      plan: s?.plan ?? '',
      ciclo: s?.ciclo ?? 'MENSUAL',
      estado: s?.estado ?? 'ACTIVA',
      fecha_inicio: s?.fecha_inicio ?? hoy,
      fecha_renovacion: s?.fecha_renovacion ?? sumarMeses(hoy, 1),
      fecha_corte: String(s?.fecha_corte ?? ''),
      asignar: true,
    },
  })
  const { setValue } = form
  const [idPlan, ciclo, inicio, renueva, corte] = form.watch(['plan', 'ciclo', 'fecha_inicio', 'fecha_renovacion', 'fecha_corte'])
  const yaPaso = renueva < hoy
  const plan = planes.data?.find((p) => p.id === idPlan)
  const precio = ciclo === 'ANUAL' ? plan?.precio_anual : plan?.precio_mensual
  const ciclos = CICLOS.filter((c) => !plan || plan.ciclo_disponible === 'AMBOS' || plan.ciclo_disponible === c.valor)

  useEffect(() => {
    if (plan && plan.ciclo_disponible !== 'AMBOS') setValue('ciclo', plan.ciclo_disponible)
  }, [plan, setValue])
  const nueva = !s
  useEffect(() => {
    if (nueva && esDia(inicio)) setValue('fecha_renovacion', primeraRenovacion(inicio, ciclo, Number(corte) >= 1 && Number(corte) <= 31 ? Number(corte) : null))
  }, [nueva, inicio, ciclo, corte, setValue])

  const guardar = useCambio((d: object) => api.patch(`/suscripciones/${s!.id}/`, d), { rutas: ['/suscripciones/'], exito: 'Suscripción actualizada', alTerminar: alCerrar, silenciarError: true })
  const crear = useCambio(
    async ({ datos, asignar }: { datos: { empresa: string; plan: string; fecha_renovacion: string }; asignar: boolean }) => {
      const creada = await api.post<Suscripcion>('/suscripciones/', datos)
      if (!asignar) return avisar('Suscripción creada, sin comprobantes.')
      try {
        await api.post('/paquetes/', paqueteDePlan(creada, plan!.limite_comprobantes, datos.fecha_renovacion))
        avisar(`Suscripción creada con ${numero(plan!.limite_comprobantes)} comprobantes.`)
      } catch (e) {
        // La suscripción ya existe: repetir el formulario la duplicaría.
        avisar(`La suscripción se creó, pero no sus comprobantes: ${(e as Error).message} Asígnalos en Paquetes.`, 'mal')
      }
    },
    { rutas: ['/suscripciones/', '/paquetes/'], alTerminar: alCerrar, silenciarError: true },
  )
  const deQuien = s && empresas.data?.find((e) => e.id === s.empresa)?.razon_social
  return (
    <Dialogo titulo={s ? 'Editar suscripción' : 'Nueva suscripción'} texto={deQuien || undefined} alCerrar={alCerrar}>
      <Formulario
        form={form}
        alCancelar={alCerrar}
        // El inicio lo mueve cada pago y el día de corte no cambia después de crearla: al editar no se envían.
        alEnviar={({ fecha_inicio, fecha_corte, empresa, asignar, ...v }) =>
          s
            ? guardar.mutateAsync(v)
            : crear.mutateAsync({ datos: { ...v, empresa, fecha_inicio, fecha_corte: fecha_corte ? Number(fecha_corte) : null, precio_pagado: precio || null } as never, asignar: asignar && !yaPaso })
        }
      >
        {!s && <Lista nombre="empresa" consulta={empresas} etiqueta="Empresa" ancho vacio="Elige una empresa" opciones={(empresas.data ?? []).map((e) => ({ valor: e.id, texto: `${e.razon_social} · ${documento(e.rnc)}` }))} />}
        <Lista nombre="plan" consulta={planes} etiqueta="Plan" vacio="Elige un plan" opciones={(planes.data ?? []).filter((p) => p.activo || p.id === s?.plan).map((p) => ({ valor: p.id, texto: p.nombre }))} />
        <Lista nombre="ciclo" etiqueta="Cómo paga" opciones={ciclos} ayuda={plan && `Precio: ${dinero(precio)}`} />
        {s ? (
          <>
            <Texto nombre="fecha_renovacion" etiqueta="Renueva el" type="date" min={s.fecha_inicio} ayuda="La mueve cada pago. Cámbiala solo para corregirla." />
            <Lista nombre="estado" etiqueta="Estado" opciones={ESTADOS_SUSCRIPCION} ayuda="Solo «Activa» permite facturar." />
          </>
        ) : (
          <>
            <Texto nombre="fecha_inicio" etiqueta="Empieza el" type="date" ancho ayuda={esDia(inicio) && (yaPaso ? `Su primer periodo acabó el ${fecha(renueva)}: tendrá que pagar para facturar.` : `Se renueva el ${fecha(renueva)}.`)} />
            {!yaPaso && (
              <div className="sm:col-span-2">
                <Casilla nombre="asignar" etiqueta="Asignarle ya su primer paquete" ayuda={plan ? `${numero(plan.limite_comprobantes)} comprobantes hasta el ${fecha(renueva)}. Después, cada pago confirmado le da otro paquete igual.` : 'Para que pueda facturar desde hoy. Después, cada pago confirmado le da otro.'} />
              </div>
            )}
            <MasOpciones campos={['fecha_corte']}>
              <Texto nombre="fecha_corte" etiqueta="Cobrar siempre el mismo día del mes" opcional formato="entero" ancho placeholder="Del 1 al 31" ayuda="Solo si quieres un día fijo, por ejemplo el 15. El primer pago será proporcional y después no se puede cambiar." />
            </MasOpciones>
          </>
        )}
      </Formulario>
    </Dialogo>
  )
}
