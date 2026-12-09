import { useState, useMemo, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  CheckCircle,
  Plus,
  Coins,
  VideoCamera,
  MapPin,
  CircleNotch,
  ArrowLeft,
} from '@phosphor-icons/react'
import { useTheme } from '@/context/ThemeContext'
import { usePersistedPageSize, STANDARD_PAGE_SIZE_OPTIONS } from '@shared/ui'
import { useUrlPage } from '@/hooks/useUrlPage'
import { useTranslation } from 'react-i18next'
import {
  type SurveySubmissionItem,
} from '@/data'
import { submissionsService } from '@/api/services/submissions.service'
import { SurveyDetailModal } from './components'
import { DataFilterBar } from '@/components/common/DataFilterBar'
import { CustomSelect } from '@/components/common/CustomSelect'
import { Pagination } from '@/components/common/Pagination'
import { PageHeader } from '@/components/common/PageHeader'

interface SurveyHistoryRow extends SurveySubmissionItem {
  createdAtMs: number
}

export default function SurveyHistoryPage() {
  const { isDark } = useTheme()
  const { t, i18n } = useTranslation('common')
  const navigate = useNavigate()
  const [submissions, setSubmissions] = useState<SurveyHistoryRow[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let active = true
    setIsLoading(true)
    submissionsService
      .getMySubmissions({ page: 1, pageSize: 50 })
      .then((res) => {
        if (!active) return
        if (res?.items && res.items.length > 0) {
          const dateLocale = i18n.language?.startsWith('en') ? 'en-US' : 'vi-VN'
          const mapped: SurveyHistoryRow[] = res.items.map((sub) => {
            const isVideo = sub.submissionType === 'VIDEO_GPX'
            const createdMs = sub.createdAt ? new Date(sub.createdAt).getTime() : 0
            const statusMap: Record<string, SurveySubmissionItem['status']> = {
              COMPLETED: 'Completed',
              QUEUED: 'Processing',
              SYNCHRONIZING: 'Processing',
              DETECTING: 'Processing',
              TRACKING: 'Processing',
              ESTIMATING: 'Processing',
              CLASSIFYING: 'Processing',
              FAILED: 'Failed',
              REJECTED: 'Failed',
              PENDING_CORRECTION: 'PartiallyProcessed',
              NO_SIGN_DETECTED: 'NoSignDetected',
              DRAFT: 'Processing',
            }

            const stageMap: Record<string, SurveySubmissionItem['stage']> = {
              SYNCHRONIZING: 'sync',
              DETECTING: 'yolo_detect',
              TRACKING: 'botsort_track',
              ESTIMATING: 'geo_project',
              CLASSIFYING: 'clip_classify',
            }

            return {
              id: sub.id,
              tripName: sub.note || (isVideo ? t('survey.history_video_default') : t('survey.history_photo_default')),
              route: sub.latitude && sub.longitude ? `${sub.latitude.toFixed(4)}, ${sub.longitude.toFixed(4)}` : t('survey.history_coord_default'),
              mediaType: isVideo ? 'video_gpx' : 'photo_gps',
              videoFileName: isVideo ? 'dashcam_trip.mp4' : undefined,
              photoFileName: !isVideo ? 'sign_photo.jpg' : undefined,
              fileSizeMb: isVideo ? 245.5 : 3.8,
              durationSec: isVideo ? 600 : undefined,
              distanceKm: isVideo ? 5.2 : undefined,
              uploadDate: new Date(sub.createdAt).toLocaleString(dateLocale),
              createdAtMs: Number.isFinite(createdMs) ? createdMs : 0,
              status: statusMap[sub.status] || 'Processing',
              stage: stageMap[sub.status] || 'sync',
              progressPercent: sub.status === 'COMPLETED' ? 100 : 50,
              detectedSignsCount: sub.totalCandidatesExtracted || 0,
              validatedSignsCount: sub.status === 'COMPLETED' ? sub.totalCandidatesExtracted : 0,
              rewardCredits: (sub.totalCandidatesExtracted || 0) * 10,
              candidates: [],
            }
          })
          setSubmissions(mapped)
        } else {
          setSubmissions([])
        }
      })
      .catch((err) => {
        console.warn('[SurveyHistoryPage] Failed to fetch submissions:', err)
        if (active) setSubmissions([])
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  // Selected submission to show in modal
  const [modalSubmission, setModalSubmission] = useState<SurveySubmissionItem | null>(null)

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [sortBy, setSortBy] = useState<string>('date_desc')

  // Status badge config matching ProfilePage's soft, readable palette
  const getStatusBadge = (status: SurveySubmissionItem['status']) => {
    switch (status) {
      case 'Completed':
        return {
          label: t('survey.status_completed'),
          bg: isDark
            ? 'bg-emerald-950/50 text-emerald-300 border-emerald-800/80'
            : 'bg-emerald-50 text-emerald-700 border-emerald-200',
        }
      case 'Processing':
        return {
          label: t('survey.status_processing'),
          bg: isDark
            ? 'bg-cyan-950/50 text-cyan-300 border-cyan-800/80'
            : 'bg-cyan-50 text-cyan-700 border-cyan-200',
        }
      case 'PartiallyProcessed':
        return {
          label: t('survey.status_partial'),
          bg: isDark
            ? 'bg-amber-950/50 text-amber-300 border-amber-800/80'
            : 'bg-amber-50 text-amber-700 border-amber-200',
        }
      case 'Failed':
        return {
          label: t('survey.status_failed'),
          bg: isDark
            ? 'bg-red-950/50 text-red-300 border-red-800/80'
            : 'bg-red-50 text-red-700 border-red-200',
        }
      case 'NoSignDetected':
        return {
          label: t('survey.status_no_sign'),
          bg: isDark
            ? 'bg-white/10 text-gray-300 border-white/20'
            : 'bg-gray-100 text-gray-700 border-gray-200',
        }
      default:
        return {
          label: t('survey.status_queued'),
          bg: isDark
            ? 'bg-white/10 text-gray-300 border-white/20'
            : 'bg-gray-100 text-gray-700 border-gray-200',
        }
    }
  }

  const getStatusTextClass = (status: SurveySubmissionItem['status']) => {
    switch (status) {
      case 'Completed':
        return 'text-emerald-700 dark:text-emerald-400'
      case 'Processing':
        return 'text-[#007b8b] dark:text-[#00c4de]'
      case 'PartiallyProcessed':
        return 'text-amber-700 dark:text-amber-400'
      case 'Failed':
        return 'text-red-700 dark:text-red-400'
      default:
        return 'text-gray-500 dark:text-gray-400'
    }
  }

  // Filtered and Sorted submissions
  const filteredSubmissions = useMemo(() => {
    const list = submissions.filter((sub) => {
      const matchSearch =
        sub.tripName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        sub.route.toLowerCase().includes(searchQuery.toLowerCase()) ||
        sub.id.toLowerCase().includes(searchQuery.toLowerCase())

      if (!matchSearch) return false

      if (statusFilter === 'all') return true
      return sub.status === statusFilter
    })

    // Apply sorting
    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'date_asc':
          return a.createdAtMs - b.createdAtMs
        case 'signs_desc':
          return b.detectedSignsCount - a.detectedSignsCount
        case 'credits_desc':
          return b.rewardCredits - a.rewardCredits
        case 'name_asc':
          return a.tripName.localeCompare(b.tripName)
        case 'date_desc':
        default:
          return b.createdAtMs - a.createdAtMs
      }
    })
  }, [submissions, searchQuery, statusFilter, sortBy])

  // Aggregate stats across all submissions (Flow 2 Contribution Statistics)
  const stats = useMemo(() => {
    const totalTrips = submissions.length
    const totalDetected = submissions.reduce((acc, curr) => acc + curr.detectedSignsCount, 0)
    const totalValidated = submissions.reduce((acc, curr) => acc + curr.validatedSignsCount, 0)
    const totalCredits = submissions.reduce((acc, curr) => acc + curr.rewardCredits, 0)
    const approvalRate = totalDetected > 0 ? Math.round((totalValidated / totalDetected) * 100) : 0

    return { totalTrips, totalDetected, totalValidated, totalCredits, approvalRate }
  }, [submissions])

  // Status dropdown options (placed inside DataFilterBar like ops)
  const statusOptions = useMemo(
    () => [
      { value: 'all', label: t('survey.filter_all_statuses'), count: submissions.length },
      {
        value: 'Completed',
        label: t('survey.status_completed'),
        count: submissions.filter((s) => s.status === 'Completed').length,
      },
      {
        value: 'Processing',
        label: t('survey.status_processing'),
        count: submissions.filter((s) => s.status === 'Processing').length,
      },
      {
        value: 'PartiallyProcessed',
        label: t('survey.status_partial'),
        count: submissions.filter((s) => s.status === 'PartiallyProcessed').length,
      },
      {
        value: 'NoSignDetected',
        label: t('survey.status_no_sign'),
        count: submissions.filter((s) => s.status === 'NoSignDetected').length,
      },
      {
        value: 'Failed',
        label: t('survey.status_failed'),
        count: submissions.filter((s) => s.status === 'Failed').length,
      },
    ],
    [submissions, t],
  )

  // Sort options
  const sortOptions = [
    { id: 'date_desc', label: t('survey.sort_date_desc') },
    { id: 'date_asc', label: t('survey.sort_date_asc') },
    { id: 'signs_desc', label: t('survey.sort_signs_desc') },
    { id: 'credits_desc', label: t('survey.sort_credits_desc') },
    { id: 'name_asc', label: t('survey.sort_name_asc') },
  ]

  const hasActiveFilters = searchQuery !== '' || statusFilter !== 'all' || sortBy !== 'date_desc'

  // Pagination state
  const [currentPage, setCurrentPage] = useUrlPage()
  const [pageSize, setPageSize] = usePersistedPageSize('web:survey-history')

  const handleResetFilters = () => {
    setSearchQuery('')
    setStatusFilter('all')
    setSortBy('date_desc')
    setCurrentPage(1)
  }

  // Paginated data
  const paginatedSubmissions = useMemo(() => {
    const start = (currentPage - 1) * pageSize
    return filteredSubmissions.slice(start, start + pageSize)
  }, [filteredSubmissions, currentPage, pageSize])

  return (
    <div
      className={`w-full min-h-[calc(100vh-80px)] py-6 sm:py-8 transition-colors ${
        isDark ? 'text-gray-100' : 'text-gray-900'
      }`}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6">
        {/* ─── Page Header (Standardized via PageHeader) ───────────────────── */}
        <PageHeader
          bordered
          title={
            <span className="inline-flex items-center gap-3 flex-wrap">
              <button
                type="button"
                onClick={() => navigate('/workspace')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border tracking-normal transition-colors cursor-pointer ${
                  isDark
                    ? 'bg-white/5 border-white/10 text-gray-200 hover:bg-white/10'
                    : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50 shadow-xs'
                }`}
              >
                <ArrowLeft size={15} weight="bold" />
                <span>{t('reviewer.bounty.btn_back')}</span>
              </button>
              <span>{t('survey.history_title')}</span>
            </span>
          }
        />

        {/* ─── 4 Clean, Unified KPI Summary Cards ──────────────────────────── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-2xl border bg-white dark:bg-[#0A171C] border-[#E8E4E3] dark:border-white/10 shadow-xs transition-colors">
            <div className="flex items-center justify-between text-gray-500 dark:text-gray-400 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider">
                {t('survey.stat_total_trips')}
              </span>
              <VideoCamera size={18} className="text-gray-400" />
            </div>
            <span className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white">
              {stats.totalTrips}
            </span>
          </div>

          <div className="p-5 rounded-2xl border bg-white dark:bg-[#0A171C] border-[#E8E4E3] dark:border-white/10 shadow-xs transition-colors">
            <div className="flex items-center justify-between text-gray-500 dark:text-gray-400 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider">
                {t('survey.stat_total_detected')}
              </span>
              <MapPin size={18} className="text-gray-400" />
            </div>
            <span className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white">
              {stats.totalDetected}
            </span>
          </div>

          <div className="p-5 rounded-2xl border bg-white dark:bg-[#0A171C] border-[#E8E4E3] dark:border-white/10 shadow-xs transition-colors">
            <div className="flex items-center justify-between text-gray-500 dark:text-gray-400 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider">
                {t('survey.stat_total_verified')}
              </span>
              <CheckCircle size={18} className="text-gray-400" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white">
                {stats.totalValidated}
              </span>
              <span className="text-xs font-bold text-gray-500 dark:text-gray-400">
                ({stats.approvalRate}%)
              </span>
            </div>
          </div>

          <div className="p-5 rounded-2xl border bg-white dark:bg-[#0A171C] border-[#E8E4E3] dark:border-white/10 shadow-xs transition-colors">
            <div className="flex items-center justify-between text-gray-500 dark:text-gray-400 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider">
                {t('survey.stat_total_rewards')}
              </span>
              <Coins size={18} className="text-amber-500" weight="fill" />
            </div>
            <span className="text-2xl sm:text-3xl font-extrabold text-amber-600 dark:text-amber-400">
              +{stats.totalCredits}
            </span>
          </div>
        </div>

        {/* ─── Ops-style Filter & Sort Bar ─────────────────────────────────── */}
        <DataFilterBar
          searchQuery={searchQuery}
          onSearchChange={(q) => {
            setSearchQuery(q)
            setCurrentPage(1)
          }}
          searchPlaceholder={t('survey.search_placeholder')}
          sortOptions={sortOptions}
          selectedSort={sortBy}
          onSelectSort={(sort) => {
            setSortBy(sort)
            setCurrentPage(1)
          }}
        >
          <CustomSelect
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val)
              setCurrentPage(1)
            }}
            size="sm"
            options={statusOptions}
            className="w-full sm:w-48"
          />
        </DataFilterBar>

        {/* ─── Ops-style Submissions Table ─────────────────────────────────── */}
        <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50/80 dark:bg-white/5 text-gray-500 dark:text-gray-400 font-mono border-b border-gray-200 dark:border-white/10">
                <tr>
                  <th className="py-3 px-4 font-semibold">{t('survey.col_id')}</th>
                  <th className="py-3 px-4 font-semibold">{t('survey.col_trip')}</th>
                  <th className="py-3 px-4 font-semibold">{t('survey.col_location')}</th>
                  <th className="py-3 px-4 font-semibold">{t('survey.col_type')}</th>
                  <th className="py-3 px-4 font-semibold">{t('survey.col_status')}</th>
                  <th className="py-3 px-4 font-semibold text-center">{t('survey.col_signs')}</th>
                  <th className="py-3 px-4 font-semibold text-right">{t('survey.col_credits')}</th>
                  <th className="py-3 px-4 font-semibold">{t('survey.col_created_at')}</th>
                  <th className="py-3 px-4 font-semibold text-center">{t('survey.col_actions')}</th>
                </tr>
              </thead>
              <tbody
                className={`divide-y divide-gray-100 dark:divide-white/5 transition-opacity ${
                  isLoading && paginatedSubmissions.length > 0 ? 'opacity-60 pointer-events-none' : ''
                }`}
              >
                {isLoading ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-gray-400 font-medium">
                      <div className="inline-flex items-center gap-2 text-neutral-500">
                        <CircleNotch size={18} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
                        <span>{t('survey.history_loading')}</span>
                      </div>
                    </td>
                  </tr>
                ) : paginatedSubmissions.length > 0 ? (
                  paginatedSubmissions.map((sub) => {
                    const badge = getStatusBadge(sub.status)
                    const isVideo = sub.mediaType === 'video_gpx'

                    return (
                      <tr
                        key={sub.id}
                        onClick={() => setModalSubmission(sub)}
                        className="hover:bg-neutral-50/80 dark:hover:bg-white/[0.03] transition-colors cursor-pointer group"
                      >
                        <td className="py-3.5 px-4 font-mono font-semibold text-[#007b8b] dark:text-[#00c4de] whitespace-nowrap">
                          <span className="group-hover:underline" title={sub.id}>
                            #{sub.id.slice(0, 8)}
                          </span>
                        </td>

                        <td className="py-3.5 px-4">
                          <span
                            className="font-semibold text-gray-900 dark:text-gray-100 truncate block max-w-[240px]"
                            title={sub.tripName}
                          >
                            {sub.tripName}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 font-mono text-gray-600 dark:text-gray-300 whitespace-nowrap">
                          <span className="truncate block max-w-[200px]" title={sub.route}>
                            {sub.route}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap text-gray-600 dark:text-gray-300 font-medium">
                          {isVideo ? t('survey.media_video') : t('survey.media_photo')}
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className={`font-medium ${getStatusTextClass(sub.status)}`}>
                            {badge.label}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 text-center font-mono font-semibold whitespace-nowrap">
                          <span className="text-[#007b8b] dark:text-[#00c4de]">{sub.detectedSignsCount}</span>
                          <span className="text-gray-400 font-normal"> / </span>
                          <span className="text-emerald-700 dark:text-emerald-400">{sub.validatedSignsCount}</span>
                        </td>

                        <td className="py-3.5 px-4 text-right font-mono font-semibold whitespace-nowrap">
                          <span className={sub.rewardCredits > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-gray-500 dark:text-gray-400'}>
                            +{sub.rewardCredits}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap text-gray-500 dark:text-gray-400 font-mono">
                          {sub.uploadDate}
                        </td>

                        <td
                          className="py-3.5 px-4 text-center whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => setModalSubmission(sub)}
                            className="px-3 py-1 rounded-lg text-xs font-semibold bg-gray-100 hover:bg-[#007b8b] hover:text-white dark:bg-white/10 dark:hover:bg-[#00c4de] dark:hover:text-black transition-all cursor-pointer"
                          >
                            {t('survey.btn_inspect_detail')}
                          </button>
                        </td>
                      </tr>
                    )
                  })
                ) : submissions.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-14 px-6 text-center">
                      <div className="space-y-3">
                        <div className="w-12 h-12 mx-auto rounded-2xl bg-[#007b8b]/10 dark:bg-[#00c4de]/10 text-[#007b8b] dark:text-[#00c4de] flex items-center justify-center">
                          <VideoCamera size={24} weight="duotone" />
                        </div>
                        <div className="max-w-md mx-auto space-y-1">
                          <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                            {t('survey.history_empty_title')}
                          </h3>
                          <p className="text-xs text-gray-500 leading-relaxed">
                            {t('survey.history_empty_desc')}
                          </p>
                        </div>
                        <Link
                          to="/survey/upload"
                          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                            isDark
                              ? 'bg-[#00c4de] text-black hover:bg-[#00c4de]/90'
                              : 'bg-[#007b8b] text-white hover:bg-[#007b8b]/90'
                          }`}
                        >
                          <Plus size={15} weight="bold" />
                          <span>{t('survey.history_create_new')}</span>
                        </Link>
                      </div>
                    </td>
                  </tr>
                ) : (
                  <tr>
                    <td colSpan={9} className="py-12 px-6 text-center text-gray-500 dark:text-gray-400 text-xs space-y-2">
                      <p>{t('survey.no_trips_found')}</p>
                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={handleResetFilters}
                          className="text-xs font-bold text-[#007b8b] dark:text-[#00c4de] hover:underline cursor-pointer"
                        >
                          {t('survey.btn_reset_all_filters')}
                        </button>
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {filteredSubmissions.length > 0 && (
            <div className="px-6 py-4 border-t border-gray-100 dark:border-white/5">
              <Pagination
                currentPage={currentPage}
                totalItems={filteredSubmissions.length}
                pageSize={pageSize}
                onPageChange={setCurrentPage}
                onPageSizeChange={(sz) => {
                  setPageSize(sz)
                  setCurrentPage(1)
                }}
                pageSizeOptions={STANDARD_PAGE_SIZE_OPTIONS}
                itemLabel={t('survey.unit_trips')}
              />
            </div>
          )}
        </div>
      </div>

      {/* ─── Detail Modal for Selected Trip ───────────────────────────────── */}
      <SurveyDetailModal
        isOpen={Boolean(modalSubmission)}
        onClose={() => setModalSubmission(null)}
        submission={modalSubmission}
        getStatusBadge={getStatusBadge}
      />
    </div>
  )
}
