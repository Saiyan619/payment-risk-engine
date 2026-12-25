import { createBrowserRouter } from 'react-router'
import { AppLayout } from '@/layouts/AppLayout'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { RouteErrorPage } from '@/pages/RouteErrorPage'

// Every page renders inside AppLayout, which holds the navigation.
// Pages load on demand ("lazy"), so opening one page doesn't download the others' code;
// the dashboard's chart library, the biggest part, only loads on the dashboard.
export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      {
        index: true,
        lazy: async () => ({ Component: (await import('@/pages/DashboardPage')).DashboardPage }),
      },
      // the review queue is this page with ?status=flagged
      {
        path: 'payments',
        lazy: async () => ({ Component: (await import('@/pages/PaymentsPage')).PaymentsPage }),
      },
      {
        path: 'payments/:id',
        lazy: async () => ({ Component: (await import('@/pages/PaymentDetailPage')).PaymentDetailPage }),
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
