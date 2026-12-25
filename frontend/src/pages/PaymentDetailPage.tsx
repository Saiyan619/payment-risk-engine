import { useState, type ReactNode } from 'react'
import { ArrowLeft, Check, Ban } from 'lucide-react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { getErrorMessage, isNotFoundError } from '@/api/client'
import { DetailList } from '@/components/DetailList'
import { ReviewDialog } from '@/components/ReviewDialog'
import { ScoreBar } from '@/components/ScoreBar'
import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { usePayment } from '@/hooks/usePayment'
import {
  formatAmount,
  formatCategory,
  formatDateTime,
  formatReason,
  formatWalletType,
} from '@/lib/format'
import type { PaymentDetail, ReviewDecision } from '@/types'

export function PaymentDetailPage() {
  const { id } = useParams()
  const payment = usePayment(id)

  return (
    <div className="space-y-6">
      <BackLink />

      {payment.isPending ? (
        <DetailSkeleton />
      ) : payment.isError ? (
        isNotFoundError(payment.error) ? (
          <EmptyState title="Payment not found" message="It may have been removed, or the link is wrong." />
        ) : (
          <EmptyState title="Couldn't load this payment" message={getErrorMessage(payment.error)}>
            <Button variant="outline" onClick={() => payment.refetch()}>
              Try again
            </Button>
          </EmptyState>
        )
      ) : (
        <PaymentDetails payment={payment.data} />
      )}
    </div>
  )
}

// Goes back to the list the reviewer came from, keeping its filters and page.
// If the page was opened directly (no history in this app), it goes to the payments list.
function BackLink() {
  const location = useLocation()
  const navigate = useNavigate()
  const hasHistory = location.key !== 'default'

  if (hasHistory) {
    return (
      <Button variant="ghost" size="sm" className="-ml-2" onClick={() => navigate(-1)}>
        <ArrowLeft /> Back
      </Button>
    )
  }
  return (
    <Button variant="ghost" size="sm" className="-ml-2" asChild>
      <Link to="/payments">
        <ArrowLeft /> All payments
      </Link>
    </Button>
  )
}

function PaymentDetails({ payment: p }: { payment: PaymentDetail }) {
  const notScored = p.reason === 'type_not_scored' || p.reason === 'insufficient_history'
  const [decision, setDecision] = useState<ReviewDecision | null>(null)

  return (
    <>
      <title>{`${formatAmount(p.amount, p.kind)} ${p.kind} payment · Fraud Risk Engine`}</title>

      {/* Header: amount, status and what kind of payment it is */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">
            {p.kind === 'card' ? `Card · ${formatCategory(p.category)}` : `Wallet · ${formatWalletType(p.type)}`}
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">{formatAmount(p.amount, p.kind)}</h1>
          <p className="mt-1 text-sm text-muted-foreground">Paid {formatDateTime(p.paidAt)}</p>
        </div>
        <StatusBadge status={p.status} />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* What the fraud check decided, and why */}
        <Card>
          <CardHeader>
            <CardTitle>Fraud check</CardTitle>
            <CardDescription>
              {p.scoredAt ? `Scored ${formatDateTime(p.scoredAt)}` : 'Not scored yet. This page updates on its own.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {p.fraudScore !== null && p.thresholdUsed !== null && !notScored && (
              <ScoreBar score={p.fraudScore} threshold={p.thresholdUsed} />
            )}
            <DetailList
              items={[
                { label: 'Reason', value: formatReason(p.reason) },
                { label: 'Model version', value: p.modelVersion ? <code className="text-xs">{p.modelVersion}</code> : '—' },
              ]}
            />
          </CardContent>
        </Card>

        {/* The payment itself; wallet and card payments have different details */}
        <Card>
          <CardHeader>
            <CardTitle>Payment</CardTitle>
            <CardDescription className="break-all">{p.providerPaymentId}</CardDescription>
          </CardHeader>
          <CardContent>
            <DetailList
              items={
                p.kind === 'card'
                  ? [
                      { label: 'Card', value: <code className="text-xs">{p.cardRef}</code> },
                      { label: 'Merchant', value: p.merchant ?? '—' },
                      { label: 'Category', value: formatCategory(p.category) },
                    ]
                  : [
                      { label: 'Type', value: formatWalletType(p.type) },
                      { label: 'Sender before', value: balance(p.oldBalanceOrg) },
                      { label: 'Sender after', value: balance(p.newBalanceOrg) },
                      { label: 'Receiver before', value: balance(p.oldBalanceDest) },
                      { label: 'Receiver after', value: balance(p.newBalanceDest) },
                    ]
              }
            />
          </CardContent>
        </Card>
      </div>

      {/* Review: waiting for a decision, or the decision that was made */}
      <Card>
        <CardHeader>
          <CardTitle>Review</CardTitle>
          <CardDescription>{reviewSummary(p)}</CardDescription>
        </CardHeader>
        {p.status === 'flagged' && (
          <CardContent className="flex flex-wrap gap-2">
            <Button onClick={() => setDecision('approve')}>
              <Check /> Approve
            </Button>
            <Button variant="destructive" onClick={() => setDecision('block')}>
              <Ban /> Block
            </Button>
          </CardContent>
        )}
        {p.reviewedAt && (
          <CardContent>
            <DetailList
              items={[
                { label: 'Decision', value: <StatusBadge status={p.status} /> },
                { label: 'Reviewed', value: formatDateTime(p.reviewedAt) },
                { label: 'Note', value: p.reviewNote ?? '—' },
              ]}
            />
          </CardContent>
        )}
      </Card>

      {/* What happened to this payment, in order */}
      <Card>
        <CardHeader>
          <CardTitle>Timeline</CardTitle>
        </CardHeader>
        <CardContent>
          <DetailList
            items={[
              { label: 'Received', value: formatDateTime(p.createdAt) },
              { label: 'Scored', value: formatDateTime(p.scoredAt) },
              { label: 'Reviewed', value: formatDateTime(p.reviewedAt) },
            ]}
          />
        </CardContent>
      </Card>

      <ReviewDialog paymentId={p.id} decision={decision} onClose={() => setDecision(null)} />

      {/* The webhook exactly as the provider sent it, for debugging */}
      <details className="group rounded-lg border">
        <summary className="cursor-pointer select-none px-4 py-3 text-sm font-medium">Original webhook</summary>
        <pre className="overflow-x-auto border-t bg-muted p-4 text-xs">{JSON.stringify(p.rawPayload, null, 2)}</pre>
      </details>
    </>
  )
}

// Wallet balances are always in NGN
const balance = (value: number | null) => (value === null ? '—' : formatAmount(value, 'wallet'))

function reviewSummary(p: PaymentDetail): string {
  switch (p.status) {
    case 'flagged':
      return 'Flagged and waiting for a decision.'
    case 'approved':
    case 'blocked':
      return `A reviewer ${p.status} this payment.`
    case 'cleared':
      return 'Cleared by the fraud check. No review needed.'
    case 'scoring_failed':
      return 'Scoring failed after every retry, so this payment was never checked.'
    default:
      return 'Waiting for the fraud check to finish.'
  }
}

function EmptyState({ title, message, children }: { title: string; message: string; children?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed p-10 text-center">
      <h1 className="text-lg font-semibold">{title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{message}</p>
      {children && <div className="mt-4">{children}</div>}
    </div>
  )
}

function DetailSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-4 w-48" />
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <Skeleton className="h-56" />
        <Skeleton className="h-56" />
      </div>
      <Skeleton className="h-28" />
    </div>
  )
}
