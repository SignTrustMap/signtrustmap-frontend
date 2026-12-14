import { Navigate } from 'react-router-dom'
import { useAuth } from '@/features/auth/AuthContext'
import type { ReactNode } from 'react'
import NotAllowedPage from './NotAllowedPage'

function GuardLoadingFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8F7F7] dark:bg-[#030708]">
      <div className="w-8 h-8 rounded-full border-2 border-[#007b8b]/20 dark:border-[#00c4de]/20 border-t-[#007b8b] dark:border-t-[#00c4de] animate-spin" />
    </div>
  )
}

// ─── AuthGuard: requires login ────────────────────────────────────
export function AuthGuard({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth()

  if (isLoading) return <GuardLoadingFallback />

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  return <>{children}</>
}

// ─── AdminGuard: strictly requires admin role ─────────────────────
export function AdminGuard({ children }: { children: ReactNode }) {
  const { user, isAuthenticated, isLoading } = useAuth()

  if (isLoading) return <GuardLoadingFallback />

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  // If logged in as staff or non-admin, render in-place 403 screen (no toast, URL preserved)
  if (user?.role !== 'admin') {
    return <NotAllowedPage />
  }

  return <>{children}</>
}

// ─── StaffGuard: strictly requires staff role ─────────────────────
export function StaffGuard({ children }: { children: ReactNode }) {
  const { user, isAuthenticated, isLoading } = useAuth()

  if (isLoading) return <GuardLoadingFallback />

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  // If logged in as admin or non-staff, render in-place 403 screen (no toast, URL preserved)
  if (user?.role !== 'staff') {
    return <NotAllowedPage />
  }

  return <>{children}</>
}

