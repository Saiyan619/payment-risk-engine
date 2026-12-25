import { Bar, BarChart, Cell, LabelList, XAxis, YAxis } from 'recharts'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { STATUS_LABELS } from '@/lib/format'
import type { PaymentStatus } from '@/types'

// Same colours as the status badges: green fine, amber needs a decision, red stopped or broken
const chartConfig = {
  count: { label: 'Payments' },
  cleared: { label: STATUS_LABELS.cleared, color: '#10b981' },
  flagged: { label: STATUS_LABELS.flagged, color: '#f59e0b' },
  approved: { label: STATUS_LABELS.approved, color: '#0ea5e9' },
  blocked: { label: STATUS_LABELS.blocked, color: '#ef4444' },
  scoring_failed: { label: STATUS_LABELS.scoring_failed, color: '#b91c1c' },
  received: { label: STATUS_LABELS.received, color: '#a1a1aa' },
  scoring: { label: STATUS_LABELS.scoring, color: '#71717a' },
} satisfies ChartConfig

// The order the bars appear in, top to bottom
const ORDER: PaymentStatus[] = ['cleared', 'flagged', 'approved', 'blocked', 'scoring_failed', 'received', 'scoring']

export function StatusChart({ byStatus }: { byStatus: Record<PaymentStatus, number> }) {
  const data = ORDER.map((status) => ({
    status,
    label: STATUS_LABELS[status],
    count: byStatus[status],
    countText: byStatus[status].toLocaleString(), // "1,073" rather than "1073"
  }))

  return (
    <ChartContainer config={chartConfig} className="aspect-auto h-72 w-full">
      <BarChart data={data} layout="vertical" margin={{ left: 8, right: 48 }}>
        <YAxis dataKey="label" type="category" width={110} tickLine={false} axisLine={false} />
        <XAxis dataKey="count" type="number" hide />
        <ChartTooltip cursor={false} content={<ChartTooltipContent hideIndicator />} />
        {/* no animation: the chart refreshes every few seconds, and replaying it each time is distracting */}
        {/* minPointSize: Recharts draws nothing for a 0 bar, so it would get no "0" label either */}
        <Bar dataKey="count" radius={4} isAnimationActive={false} minPointSize={2}>
          {/* ChartContainer turns each config colour into a --color-<status> CSS variable */}
          {data.map((row) => (
            <Cell key={row.status} fill={`var(--color-${row.status})`} />
          ))}
          <LabelList dataKey="countText" position="right" className="fill-foreground tabular-nums" fontSize={12} />
        </Bar>
      </BarChart>
    </ChartContainer>
  )
}
