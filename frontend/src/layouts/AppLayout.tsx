import { Link, Outlet, ScrollRestoration, useLocation, useSearchParams } from 'react-router'
import { ShieldCheck } from 'lucide-react'
import { cn } from '@/lib/utils'

export function AppLayout() {
  const { pathname } = useLocation()
  const [searchParams] = useSearchParams()

  // "Payments" and "Review queue" are the same page, told apart by ?status=flagged
  const onPayments = pathname.startsWith('/payments')
  const isQueue = onPayments && searchParams.get('status') === 'flagged'

  const links = [
    { to: '/', label: 'Dashboard', active: pathname === '/' },
    { to: '/payments?status=flagged', label: 'Review queue', active: isQueue },
    { to: '/payments', label: 'Payments', active: onPayments && !isQueue },
  ]

  return (
    <div className="min-h-svh bg-background text-foreground">
      <header className="border-b">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 sm:gap-6">
          <Link to="/" className="flex shrink-0 items-center gap-2 font-semibold" aria-label="Fraud Risk Engine home">
            <ShieldCheck className="size-5" />
            <span className="hidden sm:inline">Fraud Risk Engine</span>
          </Link>
          {/* scrolls sideways instead of breaking the layout on very narrow screens */}
          <nav className="-mx-1 flex gap-1 overflow-x-auto px-1 text-sm" aria-label="Main">
            {links.map((link) => (
              <Link
                key={link.label}
                to={link.to}
                aria-current={link.active ? 'page' : undefined}
                className={cn(
                  'shrink-0 whitespace-nowrap rounded-md px-2.5 py-1.5 transition-colors hover:bg-muted sm:px-3',
                  link.active ? 'bg-muted font-medium' : 'text-muted-foreground',
                )}
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>

      {/* new pages start at the top; going back returns to where you were */}
      <ScrollRestoration />
    </div>
  )
}
