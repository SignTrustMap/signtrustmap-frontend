import { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/features/auth/AuthContext'
import { useTranslation } from 'react-i18next'
import PageHeader from '@/components/common/PageHeader'
import { ArrowsClockwise } from '@phosphor-icons/react'
import {
  AiopsService,
  auditService,
  candidatesService,
  catalogService,
  escalationService,
  revalidationService,
  userService,
  type AuditLogRecord,
  type MetricItem,
  type MissingTypeReportItem,
  type ModerationCaseItem,
  type ModelVersionItem,
  type PlatformUsersSummary,
  type RevalidationTasksSummary,
} from '@/api/services'
import {
  ClassifierVersionsChartCard,
  DonutChartCard,
  SimpleHorizontalBarCard,
  type ClassifierVersionMetricPoint,
  type DonutSegment,
  type SimpleBarItem,
} from './components/DashboardCharts'

interface KpiCardItem {
  label: string
  value: string
  subtext: string
  to: string
  accent?: 'default' | 'warning'
}

interface StaffDashboardState {
  pendingCandidates: number
  inReviewCandidates: number
  resolvedCandidates: number
  totalCandidates: number
  missingReportsTotal: number
  missingReports: MissingTypeReportItem[]
  revalidationSummary: RevalidationTasksSummary | null
  openCasesTotal: number
  openCases: ModerationCaseItem[]
}

interface AdminDashboardState {
  summary: PlatformUsersSummary | null
  lowReliabilityCount: number
  auditLogs: AuditLogRecord[]
}

function formatDate(dateStr?: string | null): string {
  if (!dateStr) return '—'
  const d = new Date(dateStr)
  if (Number.isNaN(d.getTime())) return String(dateStr)
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  const mo = String(d.getMonth() + 1).padStart(2, '0')
  return `${hh}:${mm} · ${dd}/${mo}/${d.getFullYear()}`
}

function formatCount(value?: number | null): string {
  if (value === undefined || value === null || Number.isNaN(value)) return '0'
  return Number(value).toLocaleString('vi-VN')
}

function pickMetricValue(metrics: MetricItem[], metricName: string): number | null {
  const byName = metrics.filter((m) => m.metric_name === metricName)
  if (byName.length === 0) return null
  const testMatch = byName.find((m) => String(m.split || '').toUpperCase() === 'TEST')
  const valMatch = byName.find((m) => String(m.split || '').toUpperCase() === 'VAL')
  const picked = testMatch ?? valMatch ?? byName[0]
  return typeof picked.metric_value === 'number' && !Number.isNaN(picked.metric_value)
    ? picked.metric_value
    : null
}

function selectVersionsForChart(versions: ModelVersionItem[], limit = 10): ModelVersionItem[] {
  const sortedAsc = [...versions].sort((a, b) => {
    const tA = a.created_at ? new Date(a.created_at).getTime() : 0
    const tB = b.created_at ? new Date(b.created_at).getTime() : 0
    return tA - tB || a.id - b.id
  })
  if (sortedAsc.length <= limit) return sortedAsc
  const recent = sortedAsc.slice(-limit)
  const activeVer = sortedAsc.find((v) => v.is_active)
  if (activeVer && !recent.some((v) => v.id === activeVer.id)) {
    return [activeVer, ...recent.slice(1)]
  }
  return recent
}

function KpiGrid({ items, isLoading }: { items: KpiCardItem[]; isLoading: boolean }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {items.map((kpi) => (
        <Link
          key={kpi.label}
          to={kpi.to}
          className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl p-5 shadow-xs hover:border-[#007b8b]/50 dark:hover:border-[#00c4de]/40 transition-colors block"
        >
          <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider block">
            {kpi.label}
          </span>
          {isLoading ? (
            <>
              <div className="mt-3 h-8 w-20 rounded-md bg-gray-200/80 dark:bg-white/10 animate-pulse" />
              <div className="mt-2 h-3.5 w-36 rounded bg-gray-100 dark:bg-white/10 animate-pulse" />
            </>
          ) : (
            <>
              <div className="mt-3 text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white tracking-tight font-mono">
                {kpi.value}
              </div>
              <div
                className={`mt-2 text-xs font-medium truncate ${
                  kpi.accent === 'warning'
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-gray-500 dark:text-gray-400'
                }`}
              >
                {kpi.subtext}
              </div>
            </>
          )}
        </Link>
      ))}
    </div>
  )
}

const SKELETON_ROW_WIDTHS = ['w-44', 'w-56', 'w-40', 'w-52', 'w-36']

function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="divide-y divide-gray-100 dark:divide-white/5 animate-pulse">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="py-3 flex items-center justify-between gap-4">
          <span
            className={`h-3.5 rounded bg-gray-200/80 dark:bg-white/10 ${
              SKELETON_ROW_WIDTHS[idx % SKELETON_ROW_WIDTHS.length]
            }`}
          />
          <span className="h-3 w-24 rounded bg-gray-100 dark:bg-white/10 shrink-0" />
        </div>
      ))}
    </div>
  )
}

export default function DashboardPage() {
  const { user } = useAuth()
  const { t, i18n } = useTranslation('ops')
  const navigate = useNavigate()
  const isEn = i18n.language?.startsWith('en')
  const isAdmin = user?.role === 'admin'

  const [isLoading, setIsLoading] = useState(true)
  const [adminData, setAdminData] = useState<AdminDashboardState>({
    summary: null,
    lowReliabilityCount: 0,
    auditLogs: [],
  })
  const [classifierVersions, setClassifierVersions] = useState<ClassifierVersionMetricPoint[]>([])
  const [isClassifierLoading, setIsClassifierLoading] = useState(false)
  const [classifierError, setClassifierError] = useState(false)
  const [staffData, setStaffData] = useState<StaffDashboardState>({
    pendingCandidates: 0,
    inReviewCandidates: 0,
    resolvedCandidates: 0,
    totalCandidates: 0,
    missingReportsTotal: 0,
    missingReports: [],
    revalidationSummary: null,
    openCasesTotal: 0,
    openCases: [],
  })

  const loadClassifierVersions = useCallback(async () => {
    if (!isAdmin) return
    setIsClassifierLoading(true)
    setClassifierError(false)
    try {
      const list = await AiopsService.getClassifierVersions()
      if (!Array.isArray(list) || list.length === 0) {
        setClassifierVersions([])
        return
      }
      const selected = selectVersionsForChart(list, 10)
      const evalResults = await Promise.allSettled(
        selected.map((v) => AiopsService.getClassifierEvaluation(v.id))
      )
      const points: ClassifierVersionMetricPoint[] = selected.map((v, idx) => {
        const res = evalResults[idx]
        const metrics =
          res?.status === 'fulfilled' && Array.isArray(res.value?.metrics) ? res.value.metrics : []
        return {
          id: v.id,
          versionTag: v.version_tag,
          isActive: v.is_active,
          top1Accuracy: pickMetricValue(metrics, 'top1_accuracy'),
          top5Accuracy: pickMetricValue(metrics, 'top5_accuracy'),
          macroF1: pickMetricValue(metrics, 'macro_f1'),
        }
      })
      setClassifierVersions(points)
    } catch {
      setClassifierError(true)
      setClassifierVersions([])
    } finally {
      setIsClassifierLoading(false)
    }
  }, [isAdmin])

  const loadDashboard = useCallback(async () => {
    setIsLoading(true)
    if (isAdmin) {
      loadClassifierVersions()
    }
    try {
      if (isAdmin) {
        const [summaryRes, lowRelRes, logsRes] = await Promise.allSettled([
          userService.getUsersSummary(),
          userService.getLowReliabilityUsers({ page: 1, pageSize: 1 }),
          auditService.getAuditLogs({ page: 1, pageSize: 6 }),
        ])

        const summary =
          summaryRes.status === 'fulfilled'
            ? ((summaryRes.value as any)?.data ?? summaryRes.value ?? null)
            : null
        const lowReliabilityCount =
          lowRelRes.status === 'fulfilled' ? (lowRelRes.value?.total ?? 0) : 0
        const auditLogs =
          logsRes.status === 'fulfilled' && Array.isArray(logsRes.value?.items)
            ? logsRes.value.items
            : []

        setAdminData({ summary, lowReliabilityCount, auditLogs })
      } else {
        const [candRes, missingRes, revalRes, casesRes] = await Promise.allSettled([
          candidatesService.getCandidates({ page: 1, pageSize: 1 }),
          catalogService.getMissingReports({ page: 1, pageSize: 5, status: 'PENDING' }),
          revalidationService.getTasksSummary(),
          escalationService.getCases({ page: 1, pageSize: 5, status: 'OPEN' }),
        ])

        const candVal = candRes.status === 'fulfilled' ? candRes.value : null
        const counts = candVal?.counts
        const pendingCandidates = counts?.PENDING_REVIEW ?? counts?.unprocessed ?? 0
        const inReviewCandidates = counts?.IN_CONSENSUS ?? counts?.inReview ?? 0
        const resolvedCandidates = counts?.RESOLVED ?? counts?.reviewed ?? 0
        const totalCandidates = counts?.ALL ?? candVal?.total ?? 0

        const missingVal = missingRes.status === 'fulfilled' ? missingRes.value : null
        const revalidationSummary =
          revalRes.status === 'fulfilled'
            ? ((revalRes.value as any)?.data ?? revalRes.value ?? null)
            : null
        const casesVal = casesRes.status === 'fulfilled' ? casesRes.value : null

        setStaffData({
          pendingCandidates,
          inReviewCandidates,
          resolvedCandidates,
          totalCandidates,
          missingReportsTotal: missingVal?.total ?? 0,
          missingReports: Array.isArray(missingVal?.items) ? missingVal.items : [],
          revalidationSummary,
          openCasesTotal: casesVal?.total ?? 0,
          openCases: Array.isArray(casesVal?.items) ? casesVal.items : [],
        })
      }
    } finally {
      setIsLoading(false)
    }
  }, [isAdmin, loadClassifierVersions])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  const viewAllLabel = t('dashboard.view_all', isEn ? 'View all' : 'Xem tất cả')
  const refreshLabel = t('dashboard.refresh', isEn ? 'Refresh' : 'Làm mới')

  const refreshButton = (
    <button
      type="button"
      onClick={loadDashboard}
      disabled={isLoading}
      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-white/5 border border-[#E8E4E3] dark:border-white/10 text-gray-700 dark:text-gray-200 hover:bg-gray-100/80 dark:hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
    >
      <ArrowsClockwise size={15} className={isLoading ? 'animate-spin' : ''} />
      <span>{refreshLabel}</span>
    </button>
  )

  if (isAdmin) {
    const s = adminData.summary
    const staffAndReviewers = (s?.usersByRole?.staff ?? 0) + (s?.usersByRole?.reviewer ?? 0)
    const navTotal = s?.navigationSummary?.totalSessions ?? 0
    const navCompleted = s?.navigationSummary?.completedSessions ?? 0
    const navCompletionRate = navTotal > 0 ? Number(((navCompleted / navTotal) * 100).toFixed(1)) : 0

    const adminKpis: KpiCardItem[] = [
      {
        label: t('dashboard.kpi_admin_users_label'),
        value: formatCount(s?.totalUsers ?? 0),
        subtext: `${t('dashboard.active_users', isEn ? 'Active' : 'Đang hoạt động')}: ${formatCount(s?.usersByStatus?.active ?? 0)}`,
        to: '/users',
      },
      {
        label: t('dashboard.kpi_admin_staff_label'),
        value: formatCount(staffAndReviewers),
        subtext: `${t('dashboard.admin_count', isEn ? 'Admin' : 'Quản trị viên')}: ${formatCount(s?.usersByRole?.admin ?? 0)}`,
        to: '/roles',
      },
      {
        label: t('dashboard.kpi_admin_signs_label', isEn ? 'Verified Signs' : 'Biển báo đã xác minh'),
        value: formatCount(s?.surveysSummary?.totalVerifiedSignsGenerated ?? 0),
        subtext: `${t('dashboard.survey_submissions', isEn ? 'Submissions' : 'Bản khảo sát')}: ${formatCount(s?.surveysSummary?.totalSubmissions ?? 0)}`,
        to: '/catalog',
      },
      {
        label: t('dashboard.kpi_admin_security_label'),
        value: formatCount(adminData.lowReliabilityCount),
        subtext: `${t('dashboard.banned_users', isEn ? 'Banned' : 'Đã khóa')}: ${formatCount(s?.usersByStatus?.banned ?? 0)}`,
        to: '/users',
        accent: adminData.lowReliabilityCount > 0 ? 'warning' : 'default',
      },
    ]

    const roleSegments: DonutSegment[] = [
      {
        label: t('dashboard.legend_driver'),
        value: s?.usersByRole?.driver ?? 0,
        color: '#00c4de',
      },
      {
        label: t('dashboard.legend_surveyor'),
        value: s?.usersByRole?.surveyor ?? 0,
        color: '#10b981',
      },
      {
        label: t('dashboard.role_reviewer', isEn ? 'Reviewer' : 'Kiểm duyệt viên'),
        value: s?.usersByRole?.reviewer ?? 0,
        color: '#6366f1',
      },
      {
        label: t('dashboard.role_staff', isEn ? 'Staff' : 'Nhân viên'),
        value: s?.usersByRole?.staff ?? 0,
        color: '#f59e0b',
      },
      {
        label: t('dashboard.role_admin', isEn ? 'Admin' : 'Quản trị viên'),
        value: s?.usersByRole?.admin ?? 0,
        color: '#64748b',
      },
    ]

    const platformBars: SimpleBarItem[] = [
      {
        label: t('dashboard.perf_reviews', isEn ? 'Candidate review consensus' : 'Kiểm duyệt hồ sơ'),
        percent: s?.reviewsSummary?.platformAccuracyRate ?? 0,
        displayValue: `${s?.reviewsSummary?.platformAccuracyRate ?? 0}%`,
      },
      {
        label: t('dashboard.perf_surveys', isEn ? 'Field survey approval' : 'Khảo sát thực địa'),
        percent: s?.surveysSummary?.platformAcceptanceRate ?? 0,
        displayValue: `${s?.surveysSummary?.platformAcceptanceRate ?? 0}%`,
      },
      {
        label: t('dashboard.perf_hazards', isEn ? 'Traffic hazard verification' : 'Cảnh báo giao thông'),
        percent: s?.hazardsSummary?.platformConfirmedRatio ?? 0,
        displayValue: `${s?.hazardsSummary?.platformConfirmedRatio ?? 0}%`,
      },
      {
        label: t('dashboard.perf_navigation', isEn ? 'Navigation completion' : 'Phiên dẫn đường'),
        percent: navCompletionRate,
        displayValue: `${navCompletionRate}%`,
      },
    ]

    const adminPerfFooter = [
      {
        label: t('dashboard.metric_pending_consensus', isEn ? 'Pending consensus' : 'Chờ đồng thuận'),
        value: formatCount(s?.reviewsSummary?.totalPendingConsensus ?? 0),
      },
      {
        label: t('dashboard.metric_active_nav', isEn ? 'Active routes' : 'Đang dẫn đường'),
        value: formatCount(s?.navigationSummary?.activeSessions ?? 0),
      },
    ]

    const adminDonutFooter = [
      {
        label: t('dashboard.active_users', isEn ? 'Active' : 'Đang hoạt động'),
        value: formatCount(s?.usersByStatus?.active ?? 0),
      },
      {
        label: t('dashboard.suspended_users', isEn ? 'Suspended' : 'Tạm khóa'),
        value: formatCount(s?.usersByStatus?.suspended ?? 0),
      },
      {
        label: t('dashboard.banned_users', isEn ? 'Banned' : 'Đã khóa'),
        value: formatCount(s?.usersByStatus?.banned ?? 0),
      },
    ]

    return (
      <div className="p-4 sm:p-6 w-full space-y-6">
        <PageHeader title={t('dashboard.admin_title')} actions={refreshButton} />

        <KpiGrid items={adminKpis} isLoading={isLoading} />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          <DonutChartCard
            title={t('dashboard.chart_donut_admin_title')}
            segments={roleSegments}
            total={s?.totalUsers ?? 0}
            centerLabel={t('dashboard.total_label', isEn ? 'Total' : 'Tổng')}
            footerItems={adminDonutFooter}
            actionLabel={viewAllLabel}
            actionTo="/users"
            isLoading={isLoading}
          />
          <SimpleHorizontalBarCard
            title={t('dashboard.platform_metrics_title', isEn ? 'System Performance' : 'Hiệu suất hệ thống')}
            items={platformBars}
            footerItems={adminPerfFooter}
            isLoading={isLoading}
          />
        </div>

        <ClassifierVersionsChartCard
          title={t('dashboard.classifier_versions_chart_title', isEn ? 'Classifier Version Comparison' : 'So sánh phiên bản Classifier')}
          versions={classifierVersions}
          isLoading={isClassifierLoading}
          error={classifierError}
          actionLabel={viewAllLabel}
          actionTo="/mlops?tab=versions"
          onSelectVersion={(versionId) => navigate(`/mlops/classifier/versions/${versionId}`)}
          labels={{
            active: 'Active',
            loading: t('dashboard.loading', isEn ? 'Loading...' : 'Đang tải...'),
            empty: t('dashboard.classifier_empty', isEn ? 'No classifier versions found.' : 'Chưa có phiên bản classifier nào.'),
            unavailable: t('dashboard.classifier_unavailable', isEn ? 'AI server is unreachable.' : 'Không thể kết nối máy chủ AI.'),
          }}
        />

        <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-gray-900 dark:text-white">
              {t('dashboard.recent_activities')}
            </h2>
            <Link
              to="/audit-logs"
              className="text-xs font-semibold text-[#007b8b] dark:text-[#00c4de] hover:underline shrink-0"
            >
              {viewAllLabel}
            </Link>
          </div>

          {isLoading ? (
            <ListSkeleton rows={5} />
          ) : adminData.auditLogs.length === 0 ? (
            <div className="py-8 text-center text-xs text-gray-400">
              {t('dashboard.no_activities', isEn ? 'No activity recorded.' : 'Chưa có hoạt động nào được ghi nhận.')}
            </div>
          ) : (
            <div className="divide-y divide-gray-100 dark:divide-white/5">
              {adminData.auditLogs.map((log) => (
                <div key={log.id} className="py-3 flex items-center justify-between gap-4 text-xs">
                  <div className="min-w-0 flex items-center gap-3">
                    <span className="font-mono font-semibold text-gray-900 dark:text-white truncate">
                      {log.action}
                    </span>
                    {log.resource_name && (
                      <span className="text-gray-500 dark:text-gray-400 truncate">
                        {log.resource_name}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-4 shrink-0 text-gray-400 font-mono">
                    {log.ip_address && <span className="hidden sm:inline">{log.ip_address}</span>}
                    <span>{formatDate(log.created_at)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    )
  }

  // Staff Dashboard
  const candidateBacklog = staffData.pendingCandidates + staffData.inReviewCandidates
  const reval = staffData.revalidationSummary

  const staffKpis: KpiCardItem[] = [
    {
      label: t('dashboard.kpi_staff_candidates_label'),
      value: formatCount(candidateBacklog || staffData.totalCandidates),
      subtext: `${t('dashboard.pending_label', isEn ? 'Pending' : 'Chờ duyệt')}: ${formatCount(staffData.pendingCandidates)} · ${t('dashboard.in_review_label', isEn ? 'In review' : 'Đang xem xét')}: ${formatCount(staffData.inReviewCandidates)}`,
      to: '/candidates',
      accent: candidateBacklog > 0 ? 'warning' : 'default',
    },
    {
      label: t('dashboard.kpi_staff_reports_label'),
      value: formatCount(staffData.missingReportsTotal),
      subtext: t('dashboard.kpi_staff_reports_sub'),
      to: '/catalog/new-types',
      accent: staffData.missingReportsTotal > 0 ? 'warning' : 'default',
    },
    {
      label: t('dashboard.kpi_staff_tasks_label'),
      value: formatCount(reval?.activeTasks ?? 0),
      subtext: `${t('dashboard.open_label', isEn ? 'Open' : 'Đang mở')}: ${formatCount(reval?.openTasks ?? 0)} · ${t('dashboard.evaluating_label', isEn ? 'Evaluating' : 'Đang đánh giá')}: ${formatCount(reval?.evaluatingTasks ?? 0)}`,
      to: '/tasks',
    },
    {
      label: t('dashboard.kpi_staff_credits_label'),
      value: formatCount(staffData.openCasesTotal),
      subtext: t('dashboard.kpi_staff_credits_sub'),
      to: '/reports',
      accent: staffData.openCasesTotal > 0 ? 'warning' : 'default',
    },
  ]

  const candidateSegments: DonutSegment[] = [
    {
      label: t('candidates.status_pending', isEn ? 'Pending' : 'Chưa xử lý'),
      value: staffData.pendingCandidates,
      color: '#f59e0b',
    },
    {
      label: t('candidates.status_reviewing', isEn ? 'Under Review' : 'Đang xem xét'),
      value: staffData.inReviewCandidates,
      color: '#00c4de',
    },
    {
      label: t('candidates.status_resolved', isEn ? 'Resolved' : 'Đã giải quyết'),
      value: staffData.resolvedCandidates,
      color: '#10b981',
    },
  ]

  const revalCounts = [
    reval?.openTasks ?? 0,
    reval?.evaluatingTasks ?? 0,
    reval?.escalatedTasks ?? 0,
    reval?.completedTasks ?? 0,
    reval?.expiredTasks ?? 0,
  ]
  const maxRevalCount = Math.max(1, ...revalCounts)

  const revalidationBars: SimpleBarItem[] = [
    {
      label: t('dashboard.reval_open', isEn ? 'Open' : 'Đang mở'),
      percent: ((reval?.openTasks ?? 0) / maxRevalCount) * 100,
      displayValue: formatCount(reval?.openTasks ?? 0),
      color: '#00c4de',
    },
    {
      label: t('dashboard.reval_evaluating', isEn ? 'Evaluating' : 'Đang đánh giá'),
      percent: ((reval?.evaluatingTasks ?? 0) / maxRevalCount) * 100,
      displayValue: formatCount(reval?.evaluatingTasks ?? 0),
      color: '#6366f1',
    },
    {
      label: t('dashboard.reval_escalated', isEn ? 'Escalated' : 'Chuyển sự cố'),
      percent: ((reval?.escalatedTasks ?? 0) / maxRevalCount) * 100,
      displayValue: formatCount(reval?.escalatedTasks ?? 0),
      color: '#f59e0b',
    },
    {
      label: t('dashboard.reval_completed', isEn ? 'Completed' : 'Đã hoàn tất'),
      percent: ((reval?.completedTasks ?? 0) / maxRevalCount) * 100,
      displayValue: formatCount(reval?.completedTasks ?? 0),
      color: '#10b981',
    },
    {
      label: t('dashboard.reval_expired', isEn ? 'Expired' : 'Hết hạn'),
      percent: ((reval?.expiredTasks ?? 0) / maxRevalCount) * 100,
      displayValue: formatCount(reval?.expiredTasks ?? 0),
      color: '#94a3b8',
    },
  ]

  const revalidationFooter = [
    {
      label: t('dashboard.reval_stale_180', isEn ? 'Overdue over 180 days' : 'Quá hạn trên 180 ngày'),
      value: formatCount(reval?.criticalStaleOver180Days ?? 0),
    },
    {
      label: t('dashboard.reval_evidences', isEn ? 'Submitted evidences' : 'Bằng chứng đã gửi'),
      value: formatCount(reval?.totalEvidencesSubmitted ?? 0),
    },
  ]

  const staffDonutFooter = [
    {
      label: t('dashboard.pending_label', isEn ? 'Pending' : 'Chờ duyệt'),
      value: formatCount(staffData.pendingCandidates),
    },
    {
      label: t('candidates.status_resolved', isEn ? 'Resolved' : 'Đã giải quyết'),
      value: formatCount(staffData.resolvedCandidates),
    },
  ]

  return (
    <div className="p-4 sm:p-6 w-full space-y-6">
      <PageHeader title={t('dashboard.staff_title')} actions={refreshButton} />

      <KpiGrid items={staffKpis} isLoading={isLoading} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <DonutChartCard
          title={t('dashboard.candidate_status_title', isEn ? 'Candidate Status' : 'Trạng thái hồ sơ biển báo')}
          segments={candidateSegments}
          total={staffData.totalCandidates}
          centerLabel={t('dashboard.total_label', isEn ? 'Total' : 'Tổng')}
          footerItems={staffDonutFooter}
          actionLabel={viewAllLabel}
          actionTo="/candidates"
          isLoading={isLoading}
        />
        <SimpleHorizontalBarCard
          title={t('dashboard.reval_summary_title', isEn ? 'Revalidation Tasks' : 'Nhiệm vụ tái xác thực')}
          items={revalidationBars}
          footerItems={revalidationFooter}
          actionLabel={viewAllLabel}
          actionTo="/tasks"
          isLoading={isLoading}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-gray-900 dark:text-white">
              {t('dashboard.pending_new_signs_title', isEn ? 'Pending New Sign Proposals' : 'Đề xuất loại biển mới chờ xử lý')}
            </h2>
            <Link
              to="/catalog/new-types"
              className="text-xs font-semibold text-[#007b8b] dark:text-[#00c4de] hover:underline shrink-0"
            >
              {viewAllLabel}
            </Link>
          </div>

          {isLoading ? (
            <ListSkeleton rows={4} />
          ) : staffData.missingReports.length === 0 ? (
            <div className="py-8 text-center text-xs text-gray-400">
              {t('dashboard.no_pending_items', isEn ? 'No pending items.' : 'Không có mục nào đang chờ.')}
            </div>
          ) : (
            <div className="divide-y divide-gray-100 dark:divide-white/5">
              {staffData.missingReports.map((item) => (
                <Link
                  key={item.id}
                  to="/catalog/new-types"
                  className="py-2.5 flex items-center justify-between gap-4 text-xs hover:bg-gray-50 dark:hover:bg-white/5 rounded-lg px-2 -mx-2 transition-colors"
                >
                  <span className="font-semibold text-gray-900 dark:text-white truncate">
                    {item.suggestedNameVi || item.proposedName || item.suggestedCode || item.id}
                  </span>
                  <span className="text-gray-400 font-mono shrink-0">{formatDate(item.createdAt)}</span>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-gray-900 dark:text-white">
              {t('dashboard.open_cases_title', isEn ? 'Open Incidents' : 'Sự cố đang mở')}
            </h2>
            <Link
              to="/reports"
              className="text-xs font-semibold text-[#007b8b] dark:text-[#00c4de] hover:underline shrink-0"
            >
              {viewAllLabel}
            </Link>
          </div>

          {isLoading ? (
            <ListSkeleton rows={4} />
          ) : staffData.openCases.length === 0 ? (
            <div className="py-8 text-center text-xs text-gray-400">
              {t('dashboard.no_pending_items', isEn ? 'No pending items.' : 'Không có mục nào đang chờ.')}
            </div>
          ) : (
            <div className="divide-y divide-gray-100 dark:divide-white/5">
              {staffData.openCases.map((item) => (
                <Link
                  key={item.id}
                  to="/reports"
                  className="py-2.5 flex items-center justify-between gap-4 text-xs hover:bg-gray-50 dark:hover:bg-white/5 rounded-lg px-2 -mx-2 transition-colors"
                >
                  <span className="font-semibold text-gray-900 dark:text-white truncate">
                    {item.targetTitle || item.proposedName || item.caseType || item.case_type || item.id}
                  </span>
                  <span className="text-gray-400 font-mono shrink-0">
                    {formatDate(item.createdAt || item.created_at)}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
