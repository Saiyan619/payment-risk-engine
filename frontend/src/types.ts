// Shapes of the data the backend API returns.
// Keep these in step with backend/src/db/schema.ts and the controllers.

export const PAYMENT_STATUSES = [
  'received', 'scoring', 'cleared', 'flagged', 'scoring_failed', 'approved', 'blocked',
] as const
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number]

export type PaymentKind = 'wallet' | 'card'

export type ReviewDecision = 'approve' | 'block'

// One row from GET /api/payments. Dates are ISO strings.
// Wallet-only fields are null on card payments, and the other way round.
export interface Payment {
  id: string
  providerPaymentId: string
  kind: PaymentKind
  type: string // TRANSFER, CASH_OUT... for wallet payments; "CARD" for card payments
  amount: number // NGN for wallet payments, USD for card payments
  paidAt: string | null
  status: PaymentStatus

  // wallet payments
  step: number | null
  oldBalanceOrg: number | null
  newBalanceOrg: number | null
  oldBalanceDest: number | null
  newBalanceDest: number | null

  // card payments
  cardRef: string | null
  merchant: string | null
  category: string | null

  // filled in by the worker once scored
  fraudScore: number | null
  thresholdUsed: number | null
  reason: string | null
  modelVersion: string | null
  scoredAt: string | null

  // filled in when a reviewer approves or blocks it
  reviewedAt: string | null
  reviewNote: string | null

  createdAt: string
  updatedAt: string
}

// GET /api/payments/:id also returns the original webhook body
export interface PaymentDetail extends Payment {
  rawPayload: unknown
}

export interface PaginatedResponse<T> {
  data: T[]
  page: number
  pageSize: number
  total: number
  totalPages: number
}

export interface ListPaymentsParams {
  status?: PaymentStatus
  kind?: PaymentKind
  page?: number
  pageSize?: number
}

export interface Stats {
  total: number
  byStatus: Record<PaymentStatus, number>
}

// Every error response from the API has this shape
export interface ApiErrorBody {
  error: string
  details?: { field: string; message: string }[]
  status?: PaymentStatus // only on 409: the payment's current status
}
