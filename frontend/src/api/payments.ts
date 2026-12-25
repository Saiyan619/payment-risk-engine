import { api } from '@/api/client'
import type { ListPaymentsParams, PaginatedResponse, Payment, PaymentDetail, ReviewDecision } from '@/types'

export async function listPayments(params: ListPaymentsParams = {}) {
  const { data } = await api.get<PaginatedResponse<Payment>>('/payments', { params })
  return data
}

export async function getPayment(id: string) {
  const { data } = await api.get<PaymentDetail>(`/payments/${id}`)
  return data
}

// POST /api/payments/:id/approve or /block, with an optional note
export async function reviewPayment(id: string, decision: ReviewDecision, note?: string) {
  const { data } = await api.post<Payment>(`/payments/${id}/${decision}`, note ? { note } : {})
  return data
}
