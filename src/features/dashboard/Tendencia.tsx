import { useId } from 'react'
import { Area, AreaChart, ReferenceDot, YAxis } from 'recharts'
import { ChartContainer } from '@/components/ui/chart'

/** Curva pequeña sin ejes: solo la forma. La cifra y la variación van escritas al lado. */
export function Tendencia({ valores, color }: { valores: number[]; color: string }) {
  const relleno = useId().replace(/:/g, '')
  const datos = valores.map((valor, i) => ({ i, valor }))
  return (
    <ChartContainer config={{ valor: { color } }} className="aspect-auto h-14 w-24 shrink-0" aria-hidden>
      <AreaChart data={datos} margin={{ top: 6, right: 6, bottom: 2, left: 2 }} accessibilityLayer={false}>
        <defs>
          <linearGradient id={relleno} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-valor)" stopOpacity={0.25} />
            <stop offset="100%" stopColor="var(--color-valor)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <YAxis hide domain={['dataMin', 'dataMax']} />
        <Area dataKey="valor" type="monotone" stroke="var(--color-valor)" strokeWidth={2} fill={`url(#${relleno})`} isAnimationActive={false} />
        <ReferenceDot x={datos.length - 1} y={datos.at(-1)?.valor} r={3.5} fill="var(--panel)" stroke="var(--color-valor)" strokeWidth={2} />
      </AreaChart>
    </ChartContainer>
  )
}
