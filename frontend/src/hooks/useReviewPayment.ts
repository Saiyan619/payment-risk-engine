import { useMutation, useQueryClient } from '@tanstack/react-query'
import { reviewPayment } from '@/api/payments'
import { queryKeys } from '@/hooks/queryKeys'
import type { ReviewDecision } from '@/types'

interface ReviewVariables {
  id: string
  decision: ReviewDecision
  note?: string
}

export function useReviewPayment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, decision, note }: ReviewVariables) => reviewPayment(id, decision, note),
    // refresh lists, details and stats whether it worked or not:
    // on a 409 the payment changed, so the screen should show its real status
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.payments }),
        queryClient.invalidateQueries({ queryKey: queryKeys.stats }),
      ]),
  })
}
