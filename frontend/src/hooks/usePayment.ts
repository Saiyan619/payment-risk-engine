import { useQuery } from '@tanstack/react-query'
import { getPayment } from '@/api/payments'
import { isNotFoundError } from '@/api/client'
import { LIVE_REFRESH_MS, queryKeys } from '@/hooks/queryKeys'

export function usePayment(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.payment(id ?? ''),
    queryFn: () => getPayment(id!),
    enabled: Boolean(id), // don't run until the route gives us an id
    // keep checking only while the worker hasn't finished scoring it
    refetchInterval: (query) => {
      const status = query.state.data?.status
      return status === 'received' || status === 'scoring' ? LIVE_REFRESH_MS : false
    },
    // retrying a payment that doesn't exist won't make it exist
    retry: (failureCount, error) => !isNotFoundError(error) && failureCount < 1,
  })
}
