import { useState, useMemo, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft } from '@phosphor-icons/react'
import { useTheme } from '@/context/ThemeContext'
import { usePersistedPageSize } from '@shared/ui'
import { useUrlPage } from '@/hooks/useUrlPage'
import { useTranslation } from 'react-i18next'
import type { SurveySubmissionItem } from '@/features/survey/types'
import { submissionsService } from '@/api/services/submissions.service'
import { SurveyDetailModal } from './components'
import { SurveyHistoryKpiCards } from './components/SurveyHistoryKpiCards'
import { SurveyHistoryTable } from './components/SurveyHistoryTable'
import { DataFilterBar } from '@/components/common/DataFilterBar'
import { CustomSelect } from '@/components/common/CustomSelect'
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
        <SurveyHistoryKpiCards stats={stats} />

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
        <SurveyHistoryTable
          isDark={isDark}
          isLoading={isLoading}
          submissionsCount={submissions.length}
          filteredCount={filteredSubmissions.length}
          paginatedSubmissions={paginatedSubmissions}
          currentPage={currentPage}
          pageSize={pageSize}
          hasActiveFilters={hasActiveFilters}
          getStatusBadge={getStatusBadge}
          getStatusTextClass={getStatusTextClass}
          onSelectSubmission={setModalSubmission}
          onResetFilters={handleResetFilters}
          onPageChange={setCurrentPage}
          onPageSizeChange={(sz) => {
            setPageSize(sz)
            setCurrentPage(1)
          }}
        />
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
