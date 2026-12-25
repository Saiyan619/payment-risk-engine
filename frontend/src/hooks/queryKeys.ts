import type { ListPaymentsParams } from '@/types'

// Every cache key in one place, so refreshing after a change can target them.
// Keys are nested: invalidating ['payments'] refreshes every list and every detail.
export const queryKeys = {
  payments: ['payments'] as const,
  paymentList: (params: ListPaymentsParams) => ['payments', 'list', params] as const,
  payment: (id: string) => ['payments', 'detail', id] as const,
  stats: ['stats'] as const,
}

// How often lists and stats refresh on their own, so new payments show up
export const LIVE_REFRESH_MS = 5_000
