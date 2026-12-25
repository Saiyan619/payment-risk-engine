import { useSearchParams } from 'react-router'
import { getErrorMessage } from '@/api/client'
import { Pagination } from '@/components/Pagination'
import { PaymentsTable } from '@/components/PaymentsTable'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { usePayments } from '@/hooks/usePayments'
import { STATUS_LABELS } from '@/lib/format'
import { PageHeader } from '@/pages/PageHeader'
import { PAYMENT_STATUSES, type PaymentKind, type PaymentStatus } from '@/types'

const PAGE_SIZE = 20
const ALL = 'all' // Radix Select can't use an empty string as a value, so "all" means no filter

// The URL can be edited by hand, so anything unknown is treated as "no filter" or page 1
const parseStatus = (value: string | null) =>
  PAYMENT_STATUSES.includes(value as PaymentStatus) ? (value as PaymentStatus) : undefined
const parseKind = (value: string | null) =>
  value === 'wallet' || value === 'card' ? (value as PaymentKind) : undefined
const parsePage = (value: string | null) => {
  const page = Number(value)
  return Number.isInteger(page) && page >= 1 ? page : 1
}

export function PaymentsPage() {
  // Filters and the page number live in the URL, so refresh, back and shared links all work
  const [searchParams, setSearchParams] = useSearchParams()
  const status = parseStatus(searchParams.get('status'))
  const kind = parseKind(searchParams.get('kind'))
  const page = parsePage(searchParams.get('page'))
  const isQueue = status === 'flagged'

  const payments = usePayments({ status, kind, page, pageSize: PAGE_SIZE })

  // Changing a filter goes back to page 1; the old page number may not exist any more
  const setFilter = (key: 'status' | 'kind', value: string) =>
    setSearchParams((params) => {
      if (value === ALL) params.delete(key)
      else params.set(key, value)
      params.delete('page')
      return params
    })

  const setPage = (next: number) =>
    setSearchParams((params) => {
      if (next <= 1) params.delete('page')
      else params.set('page', String(next))
      return params
    })

  const data = payments.data
  const isEmpty = data !== undefined && data.data.length === 0

  return (
    <div className="space-y-4">
      <PageHeader
        title={isQueue ? 'Review queue' : 'Payments'}
        description={isQueue ? 'Flagged payments waiting for a decision.' : 'Every payment, newest first.'}
      />

      <div className="flex flex-wrap gap-2">
        <Select value={status ?? ALL} onValueChange={(value) => setFilter('status', value)}>
          <SelectTrigger className="w-44" aria-label="Filter by status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All statuses</SelectItem>
            {PAYMENT_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {STATUS_LABELS[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={kind ?? ALL} onValueChange={(value) => setFilter('kind', value)}>
          <SelectTrigger className="w-36" aria-label="Filter by payment type">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Wallet and card</SelectItem>
            <SelectItem value="wallet">Wallet</SelectItem>
            <SelectItem value="card">Card</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {payments.isError ? (
        <div className="rounded-lg border border-dashed p-10 text-center">
          <p className="text-sm text-destructive">{getErrorMessage(payments.error)}</p>
          <Button variant="outline" className="mt-4" onClick={() => payments.refetch()}>
            Try again
          </Button>
        </div>
      ) : isEmpty ? (
        <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
          {page > 1 ? (
            <>
              This page is empty.{' '}
              <button className="underline underline-offset-4" onClick={() => setPage(1)}>
                Go to the first page
              </button>
            </>
          ) : isQueue ? (
            'Nothing to review. No payments are flagged right now. 🎉'
          ) : (
            'No payments match these filters.'
          )}
        </div>
      ) : (
        <>
          <PaymentsTable
            payments={data?.data}
            isLoading={payments.isPending}
            isStale={payments.isPlaceholderData}
          />
          {data && (
            <Pagination page={page} totalPages={data.totalPages} total={data.total} onPageChange={setPage} />
          )}
        </>
      )}
    </div>
  )
}
