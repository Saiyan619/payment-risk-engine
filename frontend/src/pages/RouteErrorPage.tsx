import { isRouteErrorResponse, useRouteError } from 'react-router'
import { Button } from '@/components/ui/button'

// Shown instead of React Router's developer error screen when a page crashes while rendering
export function RouteErrorPage() {
  const error = useRouteError()
  const detail = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : null

  return (
    <div className="flex min-h-svh items-center justify-center bg-background p-4 text-foreground">
      <title>Something went wrong · Fraud Risk Engine</title>
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold">Something went wrong</h1>
        <p className="mt-2 text-sm text-muted-foreground">This page hit an error. Reloading usually fixes it.</p>
        {detail && <pre className="mt-4 overflow-x-auto rounded-md bg-muted p-3 text-left text-xs">{detail}</pre>}
        <div className="mt-6 flex justify-center gap-2">
          <Button onClick={() => window.location.reload()}>Reload</Button>
          <Button variant="outline" asChild>
            <a href="/">Go to the dashboard</a>
          </Button>
        </div>
      </div>
    </div>
  )
}
