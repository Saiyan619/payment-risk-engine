import { Link, Outlet, useLocation, useSearchParams } from 'react-router'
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
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4">
          <Link to="/" className="flex items-center gap-2 font-semibold">
            <ShieldCheck className="size-5" />
            <span className="hidden sm:inline">Fraud Risk Engine</span>
          </Link>
          <nav className="flex gap-1 text-sm">
            {links.map((link) => (
              <Link
                key={link.label}
                to={link.to}
                className={cn(
                  'rounded-md px-3 py-1.5 transition-colors hover:bg-muted',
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
    </div>
  )
}
