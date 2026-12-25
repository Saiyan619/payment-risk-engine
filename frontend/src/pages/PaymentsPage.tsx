import { useSearchParams } from 'react-router'
import { PageHeader } from '@/pages/PageHeader'

export function PaymentsPage() {
  const [searchParams] = useSearchParams()
  const isQueue = searchParams.get('status') === 'flagged'

  return isQueue ? (
    <PageHeader title="Review queue" description="Flagged payments waiting for a decision." />
  ) : (
    <PageHeader title="Payments" description="Every payment, newest first." />
  )
}
