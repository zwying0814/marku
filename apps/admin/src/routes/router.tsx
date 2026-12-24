import { lazy, Suspense, type ReactNode } from 'react'
import { Route, Switch } from 'wouter'

import { PageLoader } from '@/components/PageLoader'
import { AdminLayout } from '@/layouts/AdminLayout'
import { ProtectedRoute } from '@/routes/ProtectedRoute'

const LoginPage = lazy(() =>
  import('@/pages/LoginPage').then((module) => ({
    default: module.LoginPage,
  })),
)
const DashboardPage = lazy(() =>
  import('@/pages/DashboardPage').then((module) => ({
    default: module.DashboardPage,
  })),
)
const SitesPage = lazy(() =>
  import('@/pages/SitesPage').then((module) => ({
    default: module.SitesPage,
  })),
)
const SiteDetailPage = lazy(() =>
  import('@/pages/SiteDetailPage').then((module) => ({
    default: module.SiteDetailPage,
  })),
)
const CommentsPage = lazy(() =>
  import('@/pages/CommentsPage').then((module) => ({
    default: module.CommentsPage,
  })),
)
const AnalyticsPage = lazy(() =>
  import('@/pages/AnalyticsPage').then((module) => ({
    default: module.AnalyticsPage,
  })),
)
const SettingsPage = lazy(() =>
  import('@/pages/SettingsPage').then((module) => ({
    default: module.SettingsPage,
  })),
)
const NotFoundPage = lazy(() =>
  import('@/pages/NotFoundPage').then((module) => ({
    default: module.NotFoundPage,
  })),
)

function page(element: ReactNode) {
  return <Suspense fallback={<PageLoader />}>{element}</Suspense>
}

function protectedPage(element: ReactNode) {
  return (
    <ProtectedRoute>
      <AdminLayout>{page(element)}</AdminLayout>
    </ProtectedRoute>
  )
}

export function AppRoutes() {
  return (
    <Switch>
      <Route path="/login">{page(<LoginPage />)}</Route>
      <Route path="/">{protectedPage(<DashboardPage />)}</Route>
      <Route path="/sites">{protectedPage(<SitesPage />)}</Route>
      <Route path="/sites/:siteId">
        {protectedPage(<SiteDetailPage />)}
      </Route>
      <Route path="/comments">{protectedPage(<CommentsPage />)}</Route>
      <Route path="/analytics">{protectedPage(<AnalyticsPage />)}</Route>
      <Route path="/settings">{protectedPage(<SettingsPage />)}</Route>
      <Route>{protectedPage(<NotFoundPage />)}</Route>
    </Switch>
  )
}
