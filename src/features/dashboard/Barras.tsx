import { Bar, BarChart, LabelList, XAxis, YAxis } from 'recharts'
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart'
import { numero } from '@/lib/formato'
import type { Barra } from './resumen'

const SERIES = { valor: { label: 'Cantidad', color: 'var(--grafica)' } }

/** Barras de un solo color: comparan cantidades y cada una lleva su nombre y su cifra. */
export function Barras({ datos }: { datos: Barra[] }) {
  const total = datos.reduce((t, d) => t + d.valor, 0)
  const filas = datos.map((d) => ({ ...d, cifra: `${numero(d.valor)} · ${Math.round((d.valor / total) * 100)}%` }))
  return (
    <>
      <ChartContainer config={SERIES} className="aspect-auto w-full text-[13px]" style={{ height: filas.length * 36 }} aria-hidden>
        <BarChart data={filas} layout="vertical" margin={{ top: 0, right: 64, bottom: 0, left: 0 }} accessibilityLayer={false}>
          <XAxis type="number" dataKey="valor" hide />
          <YAxis type="category" dataKey="texto" width={158} tickLine={false} axisLine={false} interval={0} tick={{ fill: 'var(--color-tinta)' }} />
          <ChartTooltip content={<ChartTooltipContent />} />
          <Bar dataKey="valor" fill="var(--color-valor)" radius={[0, 4, 4, 0]} barSize={16}>
            <LabelList dataKey="cifra" position="right" offset={8} className="fill-tinta" />
          </Bar>
        </BarChart>
      </ChartContainer>
      {/* El dibujo no se lee con un lector de pantalla: las mismas cifras, en texto. */}
      <dl className="sr-only">
        {filas.map((d) => (
          <div key={d.texto}>
            <dt>{d.texto}</dt>
            <dd>{d.cifra}</dd>
          </div>
        ))}
      </dl>
    </>
  )
}
