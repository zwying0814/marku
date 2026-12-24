import { useEffect, type ReactNode } from 'react'
import { Redirect, useLocation, useSearch } from 'wouter'

import { useAuthStore } from '@/stores/auth'

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const [pathname] = useLocation()
  const search = useSearch()
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const expiresAt = useAuthStore((state) => state.expiresAt)
  const logout = useAuthStore((state) => state.logout)
  const expired = Boolean(
    expiresAt && new Date(expiresAt).getTime() <= Date.now(),
  )

  useEffect(() => {
    if (expired) logout()
  }, [expired, logout])

  if (!isAuthenticated || expired) {
    const next = `${pathname}${search ? `?${search}` : ''}`
    return <Redirect to={`/login?next=${encodeURIComponent(next)}`} replace />
  }
  return children
}
