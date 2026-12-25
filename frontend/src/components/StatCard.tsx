import type { ReactNode } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

interface StatCardProps {
  label: string
  value: string
  detail?: ReactNode
  highlight?: boolean // draws attention when this number needs action
}

export function StatCard({ label, value, detail, highlight = false }: StatCardProps) {
  return (
    <Card className={cn(highlight && 'border-amber-300 bg-amber-50/50 dark:border-amber-900 dark:bg-amber-950/30')}>
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-3xl tabular-nums">{value}</CardTitle>
      </CardHeader>
      {detail && <CardContent className="text-sm text-muted-foreground">{detail}</CardContent>}
    </Card>
  )
}
