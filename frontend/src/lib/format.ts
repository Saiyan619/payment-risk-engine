import type { PaymentKind, PaymentStatus } from '@/types'

// Each model was trained on one currency, so the kind of payment tells us its currency
const currencyFormat: Record<PaymentKind, Intl.NumberFormat> = {
  wallet: new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }),
  card: new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }),
}

export function formatAmount(amount: number, kind: PaymentKind): string {
  return currencyFormat[kind].format(amount)
}

const dateTimeFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' })

// Shown in the viewer's own time zone
export function formatDateTime(iso: string | null): string {
  return iso ? dateTimeFormat.format(new Date(iso)) : '—'
}

// 0.8234 -> "82%"
export function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`
}

export const STATUS_LABELS: Record<PaymentStatus, string> = {
  received: 'Received',
  scoring: 'Scoring',
  cleared: 'Cleared',
  flagged: 'Flagged',
  scoring_failed: 'Scoring failed',
  approved: 'Approved',
  blocked: 'Blocked',
}

// The ML service's reason codes (ml-service/app.py), in plain words
const REASON_LABELS: Record<string, string> = {
  model: 'High model score',
  rule: 'Account emptied',
  burst: 'Burst of payments',
  amount_out_of_range: 'Over $2,000',
  insufficient_history: 'New card, not scored',
  type_not_scored: 'Type not scored',
}

// "none" and null both mean nothing was found, so they show as a dash
export function formatReason(reason: string | null): string {
  if (!reason || reason === 'none') return '—'
  return REASON_LABELS[reason] ?? reason
}

// Card categories from the training data; "_net" is online and "_pos" is in store
const CATEGORY_LABELS: Record<string, string> = {
  entertainment: 'Entertainment',
  food_dining: 'Food & dining',
  gas_transport: 'Gas & transport',
  grocery_net: 'Grocery (online)',
  grocery_pos: 'Grocery (in store)',
  health_fitness: 'Health & fitness',
  home: 'Home',
  kids_pets: 'Kids & pets',
  misc_net: 'Other (online)',
  misc_pos: 'Other (in store)',
  personal_care: 'Personal care',
  shopping_net: 'Shopping (online)',
  shopping_pos: 'Shopping (in store)',
  travel: 'Travel',
}

export function formatCategory(category: string | null): string {
  if (!category) return '—'
  return CATEGORY_LABELS[category] ?? category
}

// "CASH_OUT" -> "Cash out"
export function formatWalletType(type: string): string {
  const words = type.toLowerCase().replace(/_/g, ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}
