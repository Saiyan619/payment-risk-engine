import { useQuery } from '@tanstack/react-query'
import { getStats } from '@/api/stats'
import { LIVE_REFRESH_MS, queryKeys } from '@/hooks/queryKeys'

export function useStats() {
  return useQuery({
    queryKey: queryKeys.stats,
    queryFn: getStats,
    refetchInterval: LIVE_REFRESH_MS,
  })
}
