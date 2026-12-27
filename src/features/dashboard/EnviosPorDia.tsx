import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import type { LogDgii } from '@/api/tipos'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart'
import { aFechaInput } from '@/lib/formato'

const SERIES = { aceptados: { label: 'Aceptados', color: 'var(--grafica)' }, rechazados: { label: 'Rechazados', color: 'var(--mal)' } }

export function EnviosPorDia({ logs }: { logs: LogDgii[] }) {
  const dias = new Map<string, { dia: string; aceptados: number; rechazados: number }>()
  const vistos = new Set<string>()
  for (const l of logs) {
    if (!l.comprobante || vistos.has(l.comprobante)) continue
    vistos.add(l.comprobante)
    const dia = aFechaInput(new Date(l.creado_at))
    const d = dias.get(dia) ?? { dia, aceptados: 0, rechazados: 0 }
    if (l.estado_respuesta.startsWith('ACEPTADO')) d.aceptados++
    else if (l.estado_respuesta === 'RECHAZADO') d.rechazados++
    dias.set(dia, d)
  }
  const datos = [...dias.values()].sort((a, b) => a.dia.localeCompare(b.dia)).slice(-14)
  if (!datos.length) return null
  const corta = (d: unknown) => new Date(`${String(d)}T00:00:00`).toLocaleDateString('es-DO', { day: 'numeric', month: 'short' })
  return (
    <Card className="h-full gap-4">
      <CardHeader><CardTitle><h2 className="text-base font-semibold">Facturas por día según la DGII</h2></CardTitle><CardDescription>Aceptadas y rechazadas en los últimos días con envíos.</CardDescription></CardHeader>
      <CardContent><ChartContainer config={SERIES} className="aspect-auto h-64 w-full">
        <BarChart data={datos} accessibilityLayer>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="dia" tickLine={false} axisLine={false} tickMargin={8} tick={{ fill: 'var(--color-tenue)' }} tickFormatter={corta} />
          <YAxis tick={{ fill: 'var(--color-tenue)' }} allowDecimals={false} tickLine={false} axisLine={false} width={28} />
          <ChartTooltip content={<ChartTooltipContent labelFormatter={(_, p) => corta(p[0]?.payload.dia)} />} />
          <ChartLegend content={<ChartLegendContent />} />
          <Bar dataKey="aceptados" stackId="a" fill="var(--color-aceptados)" stroke="var(--panel)" strokeWidth={2} maxBarSize={36} />
          <Bar dataKey="rechazados" stackId="a" fill="var(--color-rechazados)" stroke="var(--panel)" strokeWidth={2} radius={[4, 4, 0, 0]} maxBarSize={36} />
        </BarChart>
      </ChartContainer></CardContent>
    </Card>
  )
}
