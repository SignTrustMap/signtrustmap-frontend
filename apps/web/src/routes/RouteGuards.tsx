import { useEffect, lazy, type ReactNode } from 'react'
import { useLocation, Navigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/context/AuthContext'
import { opsPortalUrl } from '@/config/env'

const Forbidden403Page = lazy(() => import('@/features/auth/Forbidden403Page'))

export function PageLoadingFallback() {
  const { t } = useTranslation()
  return (
    <div className="flex items-center justify-center min-h-[50vh] w-full">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 rounded-full border-2 border-[#00c4de]/20 border-t-[#00c4de] animate-spin" />
        <span className="text-xs text-gray-400 dark:text-gray-500 font-mono tracking-wider">
          {t('common.loading_page')}
        </span>
      </div>
    </div>
  )
}

export type CommunityRole = 'driver' | 'surveyor' | 'reviewer'
export type AppRole = CommunityRole | 'staff' | 'admin'

/**
 * Route guard strictly enforcing specific roles.
 * Unauthenticated users -> /login with return target.
 * Authenticated users without permission -> in-place 403 render.
 */
export function RoleRoute({
  allow,
  children,
}: {
  allow: AppRole[]
  children: ReactNode
}) {
  const { user, isAuthenticated, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) return <PageLoadingFallback />

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />
  }

  const userRoles = (
    Array.isArray(user?.roles) && user.roles.length > 0 ? user.roles : [user?.role]
  )
    .map((r) => String(r || '').trim().toLowerCase() as AppRole)
    .filter(Boolean)

  if (userRoles.length === 0 || !userRoles.some((r) => allow.includes(r))) {
    // In-place render: Keep original URL in address bar (standard practice for easy access sharing & refresh)
    return <Forbidden403Page />
  }

  return <>{children}</>
}

/**
 * Route guard for general authenticated users (Profile, Account).
 */
export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) return <PageLoadingFallback />
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />
  }
  return <>{children}</>
}

/**
 * Route guard for guests only (unauthenticated).
 * If user is already logged in, redirects them immediately to Home '/'.
 */
export function GuestOnlyRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth()
  if (isLoading) return <PageLoadingFallback />
  if (isAuthenticated) {
    return <Navigate to="/" replace />
  }
  return <>{children}</>
}

/**
 * Automatically redirect any Ops Portal specific routes (e.g. /reports, /tasks, /users...)
 * to the Ops Portal subdomain in case user types or deletes the "ops." prefix.
 */
export function OpsRouteRedirectHandler() {
  const { pathname, search } = useLocation()

  useEffect(() => {
    const opsPrefixes = [
      '/reports',
      '/tasks',
      '/candidates',
      '/credits',
      '/audit-logs',
      '/settings',
      '/roles',
      '/staff',
      '/users',
      '/exports',
      '/escalations',
      '/spatial-data',
      '/mlops',
      '/aiops',
      '/catalog/new-types',
      '/catalog/missing-types',
    ]

    const isOpsRoute = opsPrefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`))

    if (isOpsRoute) {
      const destination = `${opsPortalUrl}${pathname}${search}`
      window.location.replace(destination)
    }
  }, [pathname, search])

  return null
}
