import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ThemeProvider } from '@/context/ThemeContext'
import { ToastProvider } from '@/context/ToastContext'
import { SidebarProvider } from '@/context/SidebarContext'
import { AppShell } from '@/components/layout/AppShell'
import { AuthProvider } from '@/features/auth/AuthContext'
import NotAllowedPage from '@/features/auth/NotAllowedPage'
import { AuthGuard, AdminGuard, StaffGuard } from '@/features/auth/Guards'
import { ErrorBoundary } from '@shared/ui'

// Lazy-loaded pages for bundle splitting
const LoginPage = lazy(() => import('@/features/auth/LoginPage'))
const ForgotPasswordPage = lazy(() => import('@/features/auth/ForgotPasswordPage'))
const ResetPasswordPage = lazy(() => import('@/features/auth/ResetPasswordPage'))
const NotFound404Page = lazy(() => import('@/features/auth/NotFound404Page'))
const UnexpectedError500Page = lazy(() => import('@/features/auth/UnexpectedError500Page'))

const DashboardPage = lazy(() => import('@/features/dashboard/DashboardPage'))
const UsersPage = lazy(() => import('@/features/users/UsersPage'))
const UserDetailPage = lazy(() => import('@/features/users/UserDetailPage'))
const RolesPage = lazy(() => import('@/features/roles/RolesPage'))
const CatalogPage = lazy(() => import('@/features/catalog/CatalogPage'))
const CatalogSignDetailPage = lazy(() => import('@/features/catalog/CatalogSignDetailPage'))
const CatalogSignCreatePage = lazy(() => import('@/features/catalog/CatalogSignCreatePage'))
const MissingSignsPage = lazy(() => import('@/features/catalog/MissingSignsPage'))
const MissingSignDetailPage = lazy(() => import('@/features/catalog/MissingSignDetailPage'))
const AdminEscalationsPage = lazy(() => import('@/features/escalations/AdminEscalationsPage'))
const AdminEscalationDetailPage = lazy(() => import('@/features/escalations/AdminEscalationDetailPage'))
const CreditRulesPage = lazy(() => import('@/features/economy/CreditRulesPage'))
const PaymentOrderDetailPage = lazy(() => import('@/features/economy/PaymentOrderDetailPage'))
const AiopsPage = lazy(() => import('@/features/aiops/AiopsPage'))
const ClassifierVersionDetailPage = lazy(() => import('@/features/aiops/ClassifierVersionDetailPage'))
const SystemSettingsPage = lazy(() => import('@/features/settings/SystemSettingsPage'))
const AuditLogsPage = lazy(() => import('@/features/audit/AuditLogsPage'))
const AuditLogDetailPage = lazy(() => import('@/features/audit/AuditLogDetailPage'))
const TaskHistoryDetailPage = lazy(() => import('@/features/audit/TaskHistoryDetailPage'))
const BountyBoardPage = lazy(() => import('@/features/bounty-board/BountyBoardPage'))
const BountyQuestDetailPage = lazy(() => import('@/features/bounty-board/BountyQuestDetailPage'))
const CandidatesListPage = lazy(() => import('@/features/candidates/CandidatesListPage'))
const CandidateDetailPage = lazy(() => import('@/features/candidates/CandidateDetailPage'))
const ManualAnnotationsPage = lazy(() => import('@/features/manual-annotations/ManualAnnotationsPage'))
const ManualAnnotationDetailPage = lazy(() => import('@/features/manual-annotations/ManualAnnotationDetailPage'))
const MapPage = lazy(() => import('@/features/map/MapPage'))
const TasksPage = lazy(() => import('@/features/tasks/TasksPage'))
const TaskDetailPage = lazy(() => import('@/features/tasks/TaskDetailPage'))
const ReportsPage = lazy(() => import('@/features/reports/ReportsPage'))

function PageLoadingFallback() {
  const { t } = useTranslation()
  return (
    <div className="flex items-center justify-center min-h-[50vh] w-full">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 rounded-full border-2 border-[#00c4de]/20 border-t-[#00c4de] animate-spin" />
        <span className="text-xs text-gray-400 dark:text-gray-500 font-mono tracking-wider">
          {t('ops:core.loading_page')}
        </span>
      </div>
    </div>
  )
}

function ProtectedLayout() {
  return (
    <AuthGuard>
      <AppShell>
        <ErrorBoundary variant="full-page">
          <Suspense fallback={<PageLoadingFallback />}>
            <Routes>
          {/* ─── Shared Overview Dashboard ─────────────────────────── */}
          <Route path="/" element={<DashboardPage />} />

          {/* ─── Identity & Access (Admin) ─────────────────────────── */}
          <Route
            path="/users"
            element={
              <AdminGuard>
                <UsersPage />
              </AdminGuard>
            }
          />
          <Route
            path="/users/:id"
            element={
              <AdminGuard>
                <UserDetailPage />
              </AdminGuard>
            }
          />
          <Route
            path="/roles"
            element={
              <AdminGuard>
                <RolesPage />
              </AdminGuard>
            }
          />

          {/* ─── Traffic Sign Governance (Admin / Staff Accessible) ── */}
          <Route path="/catalog" element={<CatalogPage />} />
          <Route
            path="/catalog/new"
            element={
              <AdminGuard>
                <CatalogSignCreatePage />
              </AdminGuard>
            }
          />
          <Route
            path="/new-types"
            element={
              <StaffGuard>
                <MissingSignsPage />
              </StaffGuard>
            }
          />
          <Route
            path="/new-types/:id"
            element={
              <StaffGuard>
                <MissingSignDetailPage />
              </StaffGuard>
            }
          />
          <Route path="/catalog/new-types" element={<Navigate to="/new-types" replace />} />
          <Route path="/catalog/missing-types" element={<Navigate to="/new-types" replace />} />
          <Route path="/catalog/:signId" element={<CatalogSignDetailPage />} />
          <Route
            path="/escalations"
            element={
              <AdminGuard>
                <AdminEscalationsPage />
              </AdminGuard>
            }
          />
          <Route
            path="/escalations/:id"
            element={
              <AdminGuard>
                <AdminEscalationDetailPage />
              </AdminGuard>
            }
          />

          {/* ─── Economy ───────────────────────────────────────────── */}
          <Route
            path="/credits"
            element={
              <AdminGuard>
                <CreditRulesPage />
              </AdminGuard>
            }
          />
          <Route
            path="/credits/rules"
            element={
              <AdminGuard>
                <CreditRulesPage defaultTab="rules" />
              </AdminGuard>
            }
          />
          <Route
            path="/credits/payments"
            element={
              <AdminGuard>
                <CreditRulesPage defaultTab="orders" />
              </AdminGuard>
            }
          />
          <Route
            path="/credits/orders/:orderId"
            element={
              <AdminGuard>
                <PaymentOrderDetailPage />
              </AdminGuard>
            }
          />

          {/* ─── AI Pipeline & AIOps ─────────────────────────────── */}
          <Route
            path="/aiops"
            element={
              <AdminGuard>
                <AiopsPage />
              </AdminGuard>
            }
          />
          <Route
            path="/aiops/classifier/versions/:versionId"
            element={
              <AdminGuard>
                <ClassifierVersionDetailPage />
              </AdminGuard>
            }
          />
          <Route
            path="/mlops"
            element={
              <AdminGuard>
                <AiopsPage />
              </AdminGuard>
            }
          />
          <Route
            path="/mlops/classifier/versions/:versionId"
            element={
              <AdminGuard>
                <ClassifierVersionDetailPage />
              </AdminGuard>
            }
          />

          {/* ─── System Configuration & Audit ──────────────────────── */}
          <Route
            path="/settings"
            element={
              <AdminGuard>
                <SystemSettingsPage />
              </AdminGuard>
            }
          />
          <Route
            path="/audit-logs"
            element={
              <AdminGuard>
                <AuditLogsPage />
              </AdminGuard>
            }
          />
          <Route
            path="/audit-logs/tasks/:taskId"
            element={
              <AdminGuard>
                <TaskHistoryDetailPage />
              </AdminGuard>
            }
          />
          <Route
            path="/audit-logs/:id"
            element={
              <AdminGuard>
                <AuditLogDetailPage />
              </AdminGuard>
            }
          />
          <Route
            path="/bounty-board"
            element={
              <AdminGuard>
                <BountyBoardPage />
              </AdminGuard>
            }
          />
          <Route
            path="/bounty-board/:targetType/:targetId"
            element={
              <AdminGuard>
                <BountyQuestDetailPage />
              </AdminGuard>
            }
          />

          {/* ─── Staff Operations ──────────────────────────────────── */}
          <Route
            path="/candidates"
            element={
              <StaffGuard>
                <CandidatesListPage />
              </StaffGuard>
            }
          />
          <Route
            path="/candidates/:id"
            element={
              <StaffGuard>
                <CandidateDetailPage />
              </StaffGuard>
            }
          />
          <Route
            path="/map"
            element={<MapPage />}
          />
          <Route
            path="/revalidation-tasks"
            element={
              <StaffGuard>
                <TasksPage />
              </StaffGuard>
            }
          />
          <Route
            path="/revalidation-tasks/:taskId"
            element={
              <StaffGuard>
                <TaskDetailPage />
              </StaffGuard>
            }
          />
          <Route
            path="/manual-annotations"
            element={
              <StaffGuard>
                <ManualAnnotationsPage />
              </StaffGuard>
            }
          />
          <Route
            path="/manual-annotations/:id"
            element={
              <StaffGuard>
                <ManualAnnotationDetailPage />
              </StaffGuard>
            }
          />
          <Route
            path="/tasks"
            element={<Navigate to="/revalidation-tasks" replace />}
          />
          <Route
            path="/staff"
            element={<Navigate to="/users" replace />}
          />
          <Route
            path="/staff/:id"
            element={<Navigate to="/users" replace />}
          />
          <Route
            path="/reports"
            element={
              <StaffGuard>
                <ReportsPage />
              </StaffGuard>
            }
          />

          {/* Error Routes & Catch-all (Rendered within AppShell right viewport, keeping left sidebar intact) */}
          <Route path="/403" element={<NotAllowedPage />} />
          <Route path="/404" element={<NotFound404Page />} />
          <Route path="/500" element={<UnexpectedError500Page />} />
          <Route path="*" element={<NotFound404Page />} />
        </Routes>
        </Suspense>
        </ErrorBoundary>
      </AppShell>
    </AuthGuard>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <SidebarProvider>
              <ErrorBoundary variant="full-page">
                <Suspense fallback={<PageLoadingFallback />}>
                  <Routes>
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                    <Route path="/reset-password" element={<ResetPasswordPage />} />
                    <Route path="/*" element={<ProtectedLayout />} />
                  </Routes>
                </Suspense>
              </ErrorBoundary>
            </SidebarProvider>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </BrowserRouter>
  )
}

