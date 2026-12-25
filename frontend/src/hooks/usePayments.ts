import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { listPayments } from '@/api/payments'
import { LIVE_REFRESH_MS, queryKeys } from '@/hooks/queryKeys'
import type { ListPaymentsParams } from '@/types'

export function usePayments(params: ListPaymentsParams) {
  return useQuery({
    queryKey: queryKeys.paymentList(params),
    queryFn: () => listPayments(params),
    refetchInterval: LIVE_REFRESH_MS,
    // keep showing the current page while the next one loads, so the table doesn't flash empty
    placeholderData: keepPreviousData,
  })
}
