import { createColumnHelper, tableFeatures, useTable } from '@tanstack/react-table'
import { Link, useNavigate } from 'react-router'
import { StatusBadge } from '@/components/StatusBadge'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  formatAmount,
  formatCategory,
  formatDateTime,
  formatPercent,
  formatReason,
  formatWalletType,
} from '@/lib/format'
import { cn } from '@/lib/utils'
import type { Payment } from '@/types'

// Features, columns and the empty fallback live outside the component so they stay the same
// object between renders; TanStack Table recalculates everything when they change.
const features = tableFeatures({})
const column = createColumnHelper<typeof features, Payment>()
const NO_PAYMENTS: Payment[] = []

const columns = column.columns([
  column.accessor('paidAt', {
    header: 'Paid at',
    // a real link, so the row can be opened with the keyboard or in a new tab
    cell: ({ row }) => (
      <Link to={`/payments/${row.original.id}`} className="whitespace-nowrap font-medium hover:underline">
        {formatDateTime(row.original.paidAt)}
      </Link>
    ),
  }),
  column.display({
    id: 'payment',
    header: 'Payment',
    cell: ({ row }) => {
      const p = row.original
      return p.kind === 'card' ? (
        <div className="min-w-40">
          <div>Card · {formatCategory(p.category)}</div>
          <div className="text-xs text-muted-foreground">{p.merchant}</div>
        </div>
      ) : (
        <div className="min-w-40">Wallet · {formatWalletType(p.type)}</div>
      )
    },
  }),
  column.accessor('amount', {
    header: () => <div className="text-right">Amount</div>,
    cell: ({ row }) => (
      <div className="whitespace-nowrap text-right tabular-nums">
        {formatAmount(row.original.amount, row.original.kind)}
      </div>
    ),
  }),
  column.accessor('fraudScore', {
    header: 'Score',
    cell: ({ row }) => {
      const { fraudScore, thresholdUsed, reason } = row.original
      // these payments skip the model, so their 0 isn't a real score
      const notScored = reason === 'type_not_scored' || reason === 'insufficient_history'
      if (fraudScore === null || thresholdUsed === null || notScored) {
        return <span className="text-muted-foreground">—</span>
      }
      return (
        <div className="whitespace-nowrap tabular-nums">
          <span className={cn(fraudScore >= thresholdUsed && 'font-medium text-red-600 dark:text-red-400')}>
            {formatPercent(fraudScore)}
          </span>
          <span className="text-xs text-muted-foreground"> / {formatPercent(thresholdUsed)}</span>
        </div>
      )
    },
  }),
  column.accessor('reason', {
    header: 'Reason',
    cell: ({ row }) => <span className="whitespace-nowrap">{formatReason(row.original.reason)}</span>,
  }),
  column.accessor('status', {
    header: 'Status',
    cell: ({ row }) => <StatusBadge status={row.original.status} />,
  }),
])

interface PaymentsTableProps {
  payments: Payment[] | undefined
  isLoading: boolean
  isStale?: boolean // true while the next page is loading and the old one is still shown
}

export function PaymentsTable({ payments, isLoading, isStale = false }: PaymentsTableProps) {
  return (
    <div className={cn('transition-opacity', isStale && 'opacity-60')}>
      {/* Phones get a stacked list; a six-column table would scroll sideways and hide the status */}
      <div className="md:hidden">
        <PaymentList payments={payments ?? NO_PAYMENTS} isLoading={isLoading} />
      </div>
      <div className="hidden md:block">
        <DesktopTable payments={payments ?? NO_PAYMENTS} isLoading={isLoading} />
      </div>
    </div>
  )
}

function DesktopTable({ payments, isLoading }: { payments: Payment[]; isLoading: boolean }) {
  const navigate = useNavigate()
  const table = useTable({ features, columns, data: payments })

  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          {table.getHeaderGroups().map((group) => (
            <TableRow key={group.id}>
              {group.headers.map((header) => (
                <TableHead key={header.id}>
                  {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {isLoading
            ? Array.from({ length: 8 }, (_, i) => (
                <TableRow key={i}>
                  {columns.map((_, j) => (
                    <TableCell key={j}>
                      <Skeleton className="h-5 w-full" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            : table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  className="cursor-pointer"
                  onClick={(event) => {
                    // the date cell is already a link; don't navigate twice
                    if ((event.target as HTMLElement).closest('a')) return
                    navigate(`/payments/${row.original.id}`)
                  }}
                >
                  {row.getAllCells().map((cell) => (
                    <TableCell key={cell.id}>
                      <table.FlexRender cell={cell} />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
        </TableBody>
      </Table>
    </div>
  )
}

function PaymentList({ payments, isLoading }: { payments: Payment[]; isLoading: boolean }) {
  if (isLoading) {
    return (
      <div className="divide-y rounded-lg border">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="space-y-2 p-4">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        ))}
      </div>
    )
  }

  return (
    <ul className="divide-y rounded-lg border">
      {payments.map((p) => (
        <li key={p.id}>
          <Link to={`/payments/${p.id}`} className="flex items-start justify-between gap-3 p-4 hover:bg-muted/50">
            <div className="min-w-0">
              <div className="truncate font-medium">
                {p.kind === 'card' ? `Card · ${formatCategory(p.category)}` : `Wallet · ${formatWalletType(p.type)}`}
              </div>
              <div className="mt-0.5 truncate text-xs text-muted-foreground">
                {formatDateTime(p.paidAt)}
                {formatReason(p.reason) !== '—' && ` · ${formatReason(p.reason)}`}
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1.5">
              <span className="font-medium tabular-nums">{formatAmount(p.amount, p.kind)}</span>
              <StatusBadge status={p.status} />
            </div>
          </Link>
        </li>
      ))}
    </ul>
  )
}
