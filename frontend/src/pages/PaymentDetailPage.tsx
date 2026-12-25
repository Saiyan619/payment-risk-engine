import { useParams } from 'react-router'
import { PageHeader } from '@/pages/PageHeader'

export function PaymentDetailPage() {
  const { id } = useParams()

  return <PageHeader title="Payment details" description={`Payment ${id}`} />
}
