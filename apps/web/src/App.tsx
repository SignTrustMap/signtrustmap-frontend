import { useEffect, lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, useLocation, Navigate } from 'react-router-dom'
import { I18nextProvider, useTranslation } from 'react-i18next'
import i18n from '@/i18n'
import { ThemeProvider, useTheme } from '@/context/ThemeContext'
import { I18nProvider } from '@/context/I18nContext'
import { AuthProvider, useAuth } from '@/context/AuthContext'
import { ToastProvider } from '@/context/ToastContext'
import { AnnouncementBar } from '@/components/layout/AnnouncementBar'
import { Navbar } from '@/components/layout/Navbar'
import { Footer } from '@/components/layout/Footer'
import { ScrollToTop } from '@/components/common/ScrollToTop'
import { opsPortalUrl } from '@/config/env'
import { ErrorBoundary } from '@shared/ui'

// Lazy-loaded pages for bundle splitting
const Home = lazy(() => import('@/features/home/HomePage'))
const ProductMap = lazy(() => import('@/features/product/ProductMapPage'))
const ProductApp = lazy(() => import('@/features/product/ProductAppPage'))
const Login = lazy(() => import('@/features/auth/LoginPage'))
const Signup = lazy(() => import('@/features/auth/SignupPage'))
const AboutPage = lazy(() => import('@/features/about/AboutPage'))
const SurveyStudioPage = lazy(() => import('@/features/survey/SurveyStudioPage'))
const WorkspacePage = lazy(() => import('@/features/workspace/WorkspacePage'))
const SurveyHistoryPage = lazy(() => import('@/features/survey/SurveyHistoryPage'))
const SurveyRevalidationPage = lazy(() => import('@/features/survey/SurveyRevalidationPage'))
const SurveyRecapturesPage = lazy(() => import('@/features/survey/SurveyRecapturesPage'))
const SurveyReturnedListPage = lazy(() => import('@/features/survey/SurveyReturnedListPage'))
const SurveyReturnedDetailPage = lazy(() => import('@/features/survey/SurveyReturnedDetailPage'))
const ReviewBountyPage = lazy(() => import('@/features/review/ReviewBountyPage'))
const ReviewHistoryPage = lazy(() => import('@/features/review/ReviewHistoryPage'))
const ReviewStatsPage = lazy(() => import('@/features/review/ReviewStatsPage'))
const CandidateReviewPage = lazy(() =>
  import('@/features/review/CandidateReviewPage').then((m) => ({ default: m.CandidateReviewPage }))
)
const RevalidationReviewPage = lazy(() =>
  import('@/features/review/RevalidationReviewPage').then((m) => ({ default: m.RevalidationReviewPage }))
)
const WalletPage = lazy(() => import('@/features/wallet/WalletPage'))
const CatalogPage = lazy(() => import('@/features/catalog/CatalogPage'))
const CatalogSignDetailPage = lazy(() => import('@/features/catalog/CatalogSignDetailPage'))
const TermsPage = lazy(() => import('@/features/legal/TermsPage'))
const PrivacyPage = lazy(() => import('@/features/legal/PrivacyPage'))
const ProfilePage = lazy(() => import('@/features/profile/ProfilePage'))
const Forbidden403Page = lazy(() => import('@/features/auth/Forbidden403Page'))
const NotFound404Page = lazy(() => import('@/features/auth/NotFound404Page'))
const UnexpectedError500Page = lazy(() => import('@/features/auth/UnexpectedError500Page'))
const ForgotPasswordPage = lazy(() => import('@/features/auth/ForgotPasswordPage'))
const ResetPasswordPage = lazy(() => import('@/features/auth/ResetPasswordPage'))

function PageLoadingFallback() {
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

type CommunityRole = 'driver' | 'surveyor' | 'reviewer'
type AppRole = CommunityRole | 'staff' | 'admin'

/**
 * Route guard strictly enforcing specific roles.
 * Unauthenticated users -> /login with return target.
 * Authenticated users without permission -> /403.
 */
function RoleRoute({
  allow,
  children,
}: {
  allow: AppRole[]
  children: React.ReactNode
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
function ProtectedRoute({ children }: { children: React.ReactNode }) {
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
function GuestOnlyRoute({ children }: { children: React.ReactNode }) {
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
function OpsRouteRedirectHandler() {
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

function AppLayout() {
  const { pathname } = useLocation()
  const { isDark } = useTheme()
  const isFullscreenMap = pathname === '/product/map' || pathname === '/survey/revalidation'
  const showGlobalWireframe =
    !isFullscreenMap && pathname !== '/' && pathname !== '/login' && pathname !== '/signup'

  return (
    <div
      className={`flex flex-col w-full relative transition-colors ${
        isFullscreenMap ? 'h-[100dvh] overflow-hidden' : 'min-h-[100dvh]'
      }`}
    >
      <div className="sticky top-0 z-[1100] w-full shrink-0">
        <AnnouncementBar />
        <Navbar />
      </div>
      <main
        className={`flex-1 w-full flex flex-col relative transition-colors ${
          isFullscreenMap
            ? 'min-h-0 overflow-hidden'
            : isDark
              ? 'bg-[#030708] text-white'
              : 'bg-[#F8F7F7] text-gray-900'
        }`}
      >
        {showGlobalWireframe && (
          <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
            <img
              src="/images/hero-wireframe.jpg"
              alt="3D Wireframe Terrain Mesh"
              className={`w-full h-full object-cover object-bottom transition-all ${
                isDark
                  ? 'opacity-35 brightness-[0.75] contrast-[1.2] mix-blend-screen'
                  : 'opacity-30 mix-blend-multiply filter invert hue-rotate-180 brightness-95 contrast-125'
              }`}
            />
            <div
              className={`absolute top-0 left-1/2 -translate-x-1/2 w-[850px] h-[420px] blur-[130px] ${
                isDark
                  ? 'bg-gradient-to-b from-[#00c4de]/15 via-[#007b8b]/6 to-transparent'
                  : 'bg-gradient-to-b from-[#007b8b]/12 via-[#d3f7ff]/25 to-transparent'
              }`}
            />
            <div
              className={`absolute inset-0 bg-gradient-to-b ${
                isDark
                  ? 'from-[#030708]/70 via-transparent to-[#030708]/85'
                  : 'from-[#F8F7F7]/75 via-transparent to-[#F8F7F7]/85'
              }`}
            />
          </div>
        )}
        <div className={`relative z-10 flex-1 w-full flex flex-col ${isFullscreenMap ? 'min-h-0 overflow-hidden' : ''}`}>
          <ErrorBoundary variant="full-page">
            <Suspense fallback={<PageLoadingFallback />}>
            <Routes>
            {/* Public & Information Routes */}
            <Route path="/" element={<Home />} />
            <Route path="/product/map" element={<ProductMap />} />
            <Route path="/product/app" element={<ProductApp />} />
            <Route path="/catalog" element={<CatalogPage />} />
            <Route path="/catalog/:id" element={<CatalogSignDetailPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            {/* Error Routes */}
            <Route path="/403" element={<Forbidden403Page />} />
            <Route path="/404" element={<NotFound404Page />} />
            <Route path="/500" element={<UnexpectedError500Page />} />

            {/* Guest-only routes: Logged in users are automatically redirected to '/' */}
            <Route
              path="/login"
              element={
                <GuestOnlyRoute>
                  <Login />
                </GuestOnlyRoute>
              }
            />
            <Route
              path="/signup"
              element={
                <GuestOnlyRoute>
                  <Signup />
                </GuestOnlyRoute>
              }
            />
            <Route
              path="/forgot-password"
              element={
                <GuestOnlyRoute>
                  <ForgotPasswordPage />
                </GuestOnlyRoute>
              }
            />
            <Route
              path="/reset-password"
              element={<ResetPasswordPage />}
            />

            {/* Unified Workspace Route */}
            <Route
              path="/workspace"
              element={
                <RoleRoute allow={['surveyor', 'reviewer']}>
                  <WorkspacePage />
                </RoleRoute>
              }
            />

            {/* Surveyor Workspace Routes */}
            <Route
              path="/survey/workspace"
              element={
                <RoleRoute allow={['surveyor', 'reviewer']}>
                  <Navigate to="/workspace?tab=survey" replace />
                </RoleRoute>
              }
            />
            <Route
              path="/survey/upload"
              element={
                <RoleRoute allow={['surveyor']}>
                  <SurveyStudioPage />
                </RoleRoute>
              }
            />
            <Route
              path="/survey"
              element={
                <RoleRoute allow={['surveyor']}>
                  <Navigate to="/survey/upload" replace />
                </RoleRoute>
              }
            />
            <Route
              path="/survey/history"
              element={
                <RoleRoute allow={['surveyor']}>
                  <SurveyHistoryPage />
                </RoleRoute>
              }
            />
            <Route
              path="/survey/revalidation"
              element={
                <RoleRoute allow={['surveyor']}>
                  <SurveyRevalidationPage />
                </RoleRoute>
              }
            />
            <Route
              path="/survey/recaptures"
              element={
                <RoleRoute allow={['surveyor']}>
                  <SurveyRecapturesPage />
                </RoleRoute>
              }
            />
            <Route
              path="/survey/returned"
              element={
                <RoleRoute allow={['surveyor']}>
                  <SurveyReturnedListPage />
                </RoleRoute>
              }
            />
            <Route
              path="/survey/returned/:id"
              element={
                <RoleRoute allow={['surveyor']}>
                  <SurveyReturnedDetailPage />
                </RoleRoute>
              }
            />

            {/* Reviewer Workspace Routes - Direct Focus Mode */}
            <Route
              path="/review/workspace"
              element={
                <RoleRoute allow={['surveyor', 'reviewer']}>
                  <Navigate to="/workspace?tab=review" replace />
                </RoleRoute>
              }
            />
            <Route
              path="/review/bounty"
              element={
                <RoleRoute allow={['reviewer']}>
                  <ReviewBountyPage />
                </RoleRoute>
              }
            />
            <Route
              path="/review/history"
              element={
                <RoleRoute allow={['reviewer']}>
                  <ReviewHistoryPage />
                </RoleRoute>
              }
            />
            <Route
              path="/review/stats"
              element={
                <RoleRoute allow={['reviewer']}>
                  <ReviewStatsPage />
                </RoleRoute>
              }
            />
            <Route
              path="/review"
              element={
                <RoleRoute allow={['reviewer']}>
                  <CandidateReviewPage />
                </RoleRoute>
              }
            />
            <Route
              path="/review/candidate"
              element={
                <RoleRoute allow={['reviewer']}>
                  <CandidateReviewPage />
                </RoleRoute>
              }
            />
            <Route
              path="/review/revalidate"
              element={
                <RoleRoute allow={['reviewer']}>
                  <RevalidationReviewPage />
                </RoleRoute>
              }
            />

            {/* Community Wallet (Driver, Surveyor, Reviewer) */}
            <Route
              path="/wallet"
              element={
                <RoleRoute allow={['driver', 'surveyor', 'reviewer']}>
                  <WalletPage />
                </RoleRoute>
              }
            />

            {/* Authenticated Common Profile */}
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/account"
              element={
                <ProtectedRoute>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />

            {/* Fallback Catch-all: Unmatched routes display dedicated 404 page */}
            <Route path="*" element={<NotFound404Page />} />
          </Routes>
          </Suspense>
          </ErrorBoundary>
        </div>
      </main>
      {!isFullscreenMap && <Footer />}
      {!isFullscreenMap && <ScrollToTop />}
    </div>
  )
}

export default function App() {
  return (
    <I18nextProvider i18n={i18n}>
      <ThemeProvider>
        <I18nProvider>
          <AuthProvider>
            <ToastProvider>
              <BrowserRouter>
                <OpsRouteRedirectHandler />
                <AppLayout />
              </BrowserRouter>
            </ToastProvider>
          </AuthProvider>
        </I18nProvider>
      </ThemeProvider>
    </I18nextProvider>
  )
}

