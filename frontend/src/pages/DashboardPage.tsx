import { AlertTriangle, ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import { getErrorMessage } from '@/api/client'
import { PaymentsTable } from '@/components/PaymentsTable'
import { StatCard } from '@/components/StatCard'
import { StatusChart } from '@/components/StatusChart'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { usePayments } from '@/hooks/usePayments'
import { useStats } from '@/hooks/useStats'
import { PageHeader } from '@/pages/PageHeader'
import type { Stats } from '@/types'

// Kept outside the component so the query key is the same object on every render
const LATEST_FLAGGED = { status: 'flagged', pageSize: 5 } as const

export function DashboardPage() {
  const stats = useStats()
  const latestFlagged = usePayments(LATEST_FLAGGED)

  return (
    <div className="space-y-6">
      <PageHeader title="Dashboard" description="Updates every few seconds." />

      {stats.isError ? (
        <div className="rounded-lg border border-dashed p-10 text-center">
          <p className="text-sm text-destructive">{getErrorMessage(stats.error)}</p>
          <Button variant="outline" className="mt-4" onClick={() => stats.refetch()}>
            Try again
          </Button>
        </div>
      ) : stats.isPending ? (
        <DashboardSkeleton />
      ) : (
        <>
          <StatCards stats={stats.data} />

          {stats.data.byStatus.scoring_failed > 0 && (
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
              <AlertTriangle className="size-4 shrink-0" />
              <span className="flex-1">
                {stats.data.byStatus.scoring_failed} {stats.data.byStatus.scoring_failed === 1 ? 'payment' : 'payments'} couldn't be
                scored after every retry, so nothing has checked them.
              </span>
              <Link to="/payments?status=scoring_failed" className="font-medium underline underline-offset-4">
                View them
              </Link>
            </div>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Payments by status</CardTitle>
              <CardDescription>All {stats.data.total.toLocaleString()} payments received so far.</CardDescription>
            </CardHeader>
            <CardContent>
              <StatusChart byStatus={stats.data.byStatus} />
            </CardContent>
          </Card>
        </>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Latest flagged payments</CardTitle>
          <CardDescription>The newest payments waiting for a decision.</CardDescription>
          <CardAction>
            <Button variant="outline" size="sm" asChild>
              <Link to="/payments?status=flagged">
                Review queue <ArrowRight />
              </Link>
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent>
          {latestFlagged.isError ? (
            <p className="text-sm text-destructive">{getErrorMessage(latestFlagged.error)}</p>
          ) : latestFlagged.data?.data.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Nothing to review. 🎉</p>
          ) : (
            <PaymentsTable payments={latestFlagged.data?.data} isLoading={latestFlagged.isPending} />
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function StatCards({ stats }: { stats: Stats }) {
  const s = stats.byStatus
  const inProgress = s.received + s.scoring
  const scored = stats.total - inProgress - s.scoring_failed
  // flagged includes payments a reviewer has since approved or blocked
  const everFlagged = s.flagged + s.approved + s.blocked
  const flagRate = scored > 0 ? everFlagged / scored : 0

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <StatCard
        label="Total payments"
        value={stats.total.toLocaleString()}
        detail={inProgress > 0 ? `${inProgress.toLocaleString()} still being scored` : 'All scored'}
      />
      <StatCard
        label="Waiting for review"
        value={s.flagged.toLocaleString()}
        highlight={s.flagged > 0}
        detail={
          s.flagged > 0 ? (
            <Link to="/payments?status=flagged" className="font-medium text-foreground underline underline-offset-4">
              Open the review queue
            </Link>
          ) : (
            'Queue is empty'
          )
        }
      />
      <StatCard
        label="Flag rate"
        value={`${(flagRate * 100).toFixed(1)}%`}
        detail={`${everFlagged.toLocaleString()} of ${scored.toLocaleString()} scored payments`}
      />
      <StatCard
        label="Reviewed"
        value={(s.approved + s.blocked).toLocaleString()}
        detail={`${s.approved.toLocaleString()} approved · ${s.blocked.toLocaleString()} blocked`}
      />
    </div>
  )
}

function DashboardSkeleton() {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-32" />
        ))}
      </div>
      <Skeleton className="h-96" />
    </>
  )
}
