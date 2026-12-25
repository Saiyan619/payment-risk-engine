import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/pages/PageHeader'

export function NotFoundPage() {
  return (
    <div>
      <PageHeader title="Page not found" description="This page doesn't exist." />
      <Button asChild variant="outline">
        <Link to="/">Back to the dashboard</Link>
      </Button>
    </div>
  )
}
