import { Download, Send } from 'lucide-react'
import { useState } from 'react'
import { api, ApiError } from '@/api/cliente'
import { ESTADOS_DGII, TIPOS_ECF, textoDe } from '@/api/constantes'
import { useCambio, useLista } from '@/api/consultas'
import type { Comprobante } from '@/api/tipos'
import { avisar } from '@/components/Avisos'
import { Boton, BotonIcono, Encabezado, Estado } from '@/components/basicos'
import { Confirmar } from '@/components/Dialogo'
import { Tabla, type Columna } from '@/components/Tabla'
import { dinero, fecha } from '@/lib/formato'

const RUTA = '/comprobantes/atascados/'

const COLUMNAS: Columna<Comprobante>[] = [
  { titulo: 'e-NCF', celda: (c) => c.encf, orden: (c) => c.encf },
  { titulo: 'Tipo', celda: (c) => textoDe(TIPOS_ECF, c.tipo_ecf), orden: (c) => c.tipo_ecf },
  { titulo: 'Comprador', celda: (c) => c.razon_social_comprador || 'Consumidor final' },
  { titulo: 'Emitido', celda: (c) => fecha(c.fecha_emision), orden: (c) => c.fecha_emision },
  { titulo: 'Total', celda: (c) => <strong>{dinero(c.monto_total)}</strong>, orden: (c) => Number(c.monto_total), derecha: true },
  { titulo: 'Estado', celda: (c) => <Estado de={ESTADOS_DGII} valor={c.estado_dgii} /> },
]

/** Envíos de los que no se sabe si llegaron, o que la DGII dice no tener. El reenvío es siempre manual. */
export default function Atascados() {
  const consulta = useLista<Comprobante>(RUTA)
  const [reenviar, setReenviar] = useState<{ c: Comprobante; fueraDePlazo: boolean } | null>(null)
  const xml = useCambio((c: Comprobante) => api.descargar(`/comprobantes/${c.id}/xml/?descargar=1`, `${c.rnc_emisor}${c.encf}.xml`), { rutas: [] })
  const envio = useCambio(
    ({ c, fueraDePlazo }: { c: Comprobante; fueraDePlazo: boolean }) =>
      api.post<{ detail: string }>(`/comprobantes/${c.id}/reenviar/`, fueraDePlazo ? { confirmar_fuera_de_plazo: true } : {}),
    {
      rutas: [RUTA, '/dgii/logs/'],
      silenciarError: true,
      alTerminar: (r) => {
        avisar(r.detail)
        setReenviar(null)
      },
    },
  )
  const confirmar = () =>
    envio.mutate(reenviar!, {
      onError: (e) => {
        // Pasadas 72 horas la API pide confirmarlo aparte.
        if (e instanceof ApiError && e.codigo === 'fuera_de_plazo') return setReenviar({ c: reenviar!.c, fueraDePlazo: true })
        avisar(e.message, 'mal')
        setReenviar(null)
      },
    })
  return (
    <>
      <Encabezado titulo="Comprobantes atascados" texto="No se sabe si la DGII los recibió. No crees la venta otra vez: reenvíalos desde aquí." />
      <Tabla
        consulta={consulta}
        columnas={COLUMNAS}
        clave={(c) => c.id}
        buscar={(c) => `${c.encf} ${c.razon_social_comprador} ${c.rnc_comprador}`}
        pista="Buscar por e-NCF, comprador o RNC"
        vacio="No tienes comprobantes atascados."
        acciones={(c) => (
          <>
            <Boton variante="suave" icono={Send} aria-label={`Reenviar ${c.encf}`} className="px-2" onClick={() => setReenviar({ c, fueraDePlazo: false })}>Reenviar</Boton>
            <BotonIcono etiqueta={`Descargar el XML de ${c.encf}`} icono={Download} onClick={() => xml.mutate(c)} />
          </>
        )}
      />
      {reenviar && (
        <Confirmar
          key={String(reenviar.fueraDePlazo)}
          titulo={reenviar.fueraDePlazo ? 'Reenviar fuera de plazo' : 'Reenviar a la DGII'}
          texto={reenviar.fueraDePlazo
            ? `${reenviar.c.encf} se firmó hace más de 72 horas. Confirma que quieres enviarlo igualmente.`
            : `Se pregunta a la DGII por ${reenviar.c.encf} y, solo si no lo tiene, se envía el mismo XML firmado.`}
          boton={reenviar.fueraDePlazo ? 'Enviar igualmente' : 'Reenviar'}
          cargando={envio.isPending}
          alConfirmar={confirmar}
          alCerrar={() => setReenviar(null)}
        />
      )}
    </>
  )
}
