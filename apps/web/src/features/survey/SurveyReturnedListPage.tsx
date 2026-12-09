import { useState, useEffect, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  MapPin,
  Plus,
  CircleNotch,
  CheckCircle,
  Clock,
  PencilSimple,
} from '@phosphor-icons/react'
import { useTheme } from '@/context/ThemeContext'
import { submissionsService } from '@/api/services/submissions.service'
import { PageHeader } from '@/components/common/PageHeader'
import { Pagination } from '@/components/common/Pagination'
import { usePersistedPageSize, STANDARD_PAGE_SIZE_OPTIONS } from '@shared/ui'
import type { SurveySubmission } from '@shared/types'
import {
  isReturnedSubmissionAnnotatable,
  isReturnedSubmissionActionable,
  isReturnedSubmissionExpired,
  isReturnedSubmissionSubmitted,
} from './utils/returnedSubmissionStatus'

type ExtendedSubmission = SurveySubmission & {
  hasManualAnnotation?: boolean
  manualAnnotationStatus?: string | null
}

export default function SurveyReturnedListPage() {
  const { t } = useTranslation('common')
  const { isDark } = useTheme()
  const navigate = useNavigate()

  const [items, setItems] = useState<ExtendedSubmission[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [rawPageSize, setPageSize] = usePersistedPageSize('web:survey-returned')
  const pageSize = STANDARD_PAGE_SIZE_OPTIONS.includes(rawPageSize as any) ? rawPageSize : 10

  useEffect(() => {
    let active = true
    setIsLoading(true)
    submissionsService
      .getMySubmissions({ page: 1, pageSize: 50 })
      .then((res) => {
        if (!active) return
        const raw = (res?.items || []) as ExtendedSubmission[]
        setItems(raw.filter((item) => isReturnedSubmissionAnnotatable(item)))
      })
      .catch((err) => {
        console.warn('[SurveyReturnedListPage] Failed to load submissions:', err)
        if (active) setItems([])
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const actionableCount = useMemo(
    () => items.filter((item) => isReturnedSubmissionActionable(item)).length,
    [items]
  )

  const paginatedItems = useMemo(
    () => items.slice((page - 1) * pageSize, page * pageSize),
    [items, page, pageSize]
  )

  const getStatusMeta = (item: ExtendedSubmission) => {
    if (isReturnedSubmissionSubmitted(item)) {
      const status = (item.manualAnnotationStatus || '').toUpperCase()
      if (status === 'APPROVED') {
        return {
          label: t('survey.returned.status_approved'),
          className: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
        }
      }
      if (status === 'REJECTED') {
        return {
          label: t('survey.returned.status_rejected'),
          className: 'bg-red-500/15 text-red-600 dark:text-red-400',
        }
      }
      if (status === 'CONFIRMED_NEGATIVE') {
        return {
          label: t('survey.returned.status_confirmed_negative'),
          className: 'bg-gray-500/15 text-gray-600 dark:text-gray-400',
        }
      }
      return {
        label: t('survey.returned.status_submitted'),
        className: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
      }
    }

    if (isReturnedSubmissionExpired(item)) {
      return {
        label: t('survey.returned.status_expired'),
        className: 'bg-gray-500/15 text-gray-500 dark:text-gray-400',
      }
    }

    return {
      label: t('survey.returned.status_pending_action'),
      className: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
    }
  }

  return (
    <div className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col gap-6 text-left transition-colors">
      <PageHeader
        title={t('survey.returned.page_title')}
        actions={
          <div className="flex items-center gap-3 shrink-0">
            <div
              className={`px-3.5 py-2 rounded-2xl border text-center min-w-28 ${
                isDark ? 'bg-[#071317] border-white/10' : 'bg-white border-[#E8E4E3] shadow-xs'
              }`}
            >
              <span className="text-[10px] font-bold uppercase text-gray-500 dark:text-gray-400 tracking-wider block">
                {t('survey.returned.actionable_label')}
              </span>
              <span className="text-base font-extrabold font-mono text-amber-500">
                {actionableCount}
              </span>
            </div>

            <Link
              to="/survey?mode=photo_gps"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#007b8b] hover:bg-[#00606d] dark:bg-[#00c4de] dark:hover:bg-[#38dbf1] text-white dark:text-black shadow-sm transition-colors"
            >
              <Plus size={15} weight="bold" />
              <span>{t('survey.btn_add_photo')}</span>
            </Link>
          </div>
        }
      />

      {isLoading ? (
        <div
          className={`p-12 rounded-2xl border flex flex-col items-center justify-center gap-3 ${
            isDark ? 'bg-[#071317] border-white/10 text-gray-300' : 'bg-white border-[#E8E4E3] text-gray-600'
          }`}
        >
          <CircleNotch size={28} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
          <span className="text-sm font-semibold">{t('survey.returned.loading')}</span>
        </div>
      ) : items.length === 0 ? (
        <div
          className={`p-12 rounded-2xl border text-center ${
            isDark ? 'bg-[#071317] border-white/10 text-gray-400' : 'bg-white border-[#E8E4E3] text-gray-600'
          }`}
        >
          <CheckCircle size={32} className="mx-auto mb-3 text-emerald-500" weight="bold" />
          <p className="text-base font-bold text-gray-900 dark:text-white">
            {t('survey.returned.empty_title')}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {paginatedItems.map((item) => {
            const statusMeta = getStatusMeta(item)
            const canAnnotate = isReturnedSubmissionActionable(item)
            return (
              <div
                key={item.id}
                className={`p-5 rounded-2xl border flex flex-col justify-between transition-all ${
                  isDark
                    ? 'bg-[#071317] border-white/10 hover:border-white/20'
                    : 'bg-white border-[#E8E4E3] hover:shadow-md'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${statusMeta.className}`}>
                      {statusMeta.label}
                    </span>
                    <span className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1">
                      <Clock size={13} />
                      <span>{new Date(item.createdAt).toLocaleDateString('vi-VN')}</span>
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-gray-900 dark:text-white line-clamp-1">
                    {item.note || t('survey.returned.item_default_title')}
                  </h3>

                  {item.latitude != null && item.longitude != null && (
                    <p className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1.5 font-mono">
                      <MapPin size={14} className="shrink-0 text-[#007b8b] dark:text-[#00c4de]" />
                      <span>
                        {Number(item.latitude).toFixed(5)}, {Number(item.longitude).toFixed(5)}
                      </span>
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-4 mt-4 border-t border-gray-200 dark:border-white/10">
                  <span className="text-xs font-mono text-gray-400">
                    {item.id.slice(0, 8)}
                  </span>

                  <button
                    type="button"
                    onClick={() => navigate(`/survey/returned/${encodeURIComponent(item.id)}`)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
                      canAnnotate
                        ? isDark
                          ? 'bg-[#00c4de] hover:bg-[#38dbf1] text-black'
                          : 'bg-[#007b8b] hover:bg-[#00606d] text-white'
                        : isDark
                          ? 'bg-white/10 hover:bg-white/15 text-gray-200'
                          : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                    }`}
                  >
                    <PencilSimple size={14} weight="bold" />
                    <span>
                      {canAnnotate
                        ? t('survey.returned.btn_annotate')
                        : t('survey.returned.btn_view_detail')}
                    </span>
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
      {!isLoading && items.length > 0 && (
        <Pagination
          currentPage={page}
          totalItems={items.length}
          pageSize={pageSize}
          pageSizeOptions={STANDARD_PAGE_SIZE_OPTIONS}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size)
            setPage(1)
          }}
        />
      )}
    </div>
  )
}
