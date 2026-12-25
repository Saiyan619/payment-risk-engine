import { createBrowserRouter } from 'react-router'
import { AppLayout } from '@/layouts/AppLayout'
import { DashboardPage } from '@/pages/DashboardPage'
import { PaymentsPage } from '@/pages/PaymentsPage'
import { PaymentDetailPage } from '@/pages/PaymentDetailPage'
import { NotFoundPage } from '@/pages/NotFoundPage'

// Every page renders inside AppLayout, which holds the navigation
export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <DashboardPage /> },
      // the review queue is this page with ?status=flagged
      { path: 'payments', element: <PaymentsPage /> },
      { path: 'payments/:id', element: <PaymentDetailPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
