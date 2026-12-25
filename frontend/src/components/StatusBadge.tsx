import { Badge } from '@/components/ui/badge'
import { STATUS_LABELS } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { PaymentStatus } from '@/types'

// One colour per meaning: green is fine, amber needs a decision, red is stopped or broken
const STATUS_STYLES: Record<PaymentStatus, string> = {
  received: 'text-muted-foreground',
  scoring: 'text-muted-foreground',
  cleared: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300',
  flagged: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300',
  approved: 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900 dark:bg-sky-950 dark:text-sky-300',
  blocked: 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300',
  scoring_failed: 'border-red-200 text-red-700 dark:border-red-900 dark:text-red-300',
}

export function StatusBadge({ status }: { status: PaymentStatus }) {
  return (
    <Badge variant="outline" className={cn('font-medium', STATUS_STYLES[status])}>
      {STATUS_LABELS[status]}
    </Badge>
  )
}
