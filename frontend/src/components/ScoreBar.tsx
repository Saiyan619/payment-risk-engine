import { formatPercent } from '@/lib/format'
import { cn } from '@/lib/utils'

// A bar filled to the score, with a line where the threshold is
export function ScoreBar({ score, threshold }: { score: number; threshold: number }) {
  const over = score >= threshold
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between">
        <span className={cn('text-3xl font-semibold tabular-nums', over && 'text-red-600 dark:text-red-400')}>
          {formatPercent(score)}
        </span>
        <span className="text-sm text-muted-foreground">flags at {formatPercent(threshold)}</span>
      </div>
      <div
        className="relative h-2 rounded-full bg-muted"
        role="meter"
        aria-label="Fraud score"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(score * 100)}
      >
        <div
          className={cn('h-full rounded-full', over ? 'bg-red-500' : 'bg-emerald-500')}
          style={{ width: `${Math.min(score, 1) * 100}%` }}
        />
        <div
          className="absolute -top-1 h-4 w-0.5 bg-foreground"
          style={{ left: `${threshold * 100}%` }}
          aria-hidden
        />
      </div>
    </div>
  )
}
