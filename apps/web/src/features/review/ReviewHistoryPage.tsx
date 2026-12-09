import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  ArrowLeft,
  CircleNotch,
  CheckCircle,
  XCircle,
  MagnifyingGlass,
} from '@phosphor-icons/react'
import { useTheme } from '@/context/ThemeContext'
import { reviewsService } from '@/api/services/reviews.service'
import type { MyReviewHistoryResponse } from '@shared/types'
import { PageHeader } from '@/components/common/PageHeader'
import { Pagination } from '@/components/common/Pagination'
import { CustomSelect } from '@/components/common/CustomSelect'
import { usePersistedPageSize, STANDARD_PAGE_SIZE_OPTIONS } from '@shared/ui'
import { ReviewSignThumbnail } from './components/ReviewSignThumbnail'

export default function ReviewHistoryPage() {
  const { t } = useTranslation('common')
  const { isDark } = useTheme()
  const navigate = useNavigate()

  const [items, setItems] = useState<MyReviewHistoryResponse['items']>([])
  const [isLoading, setIsLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [rawPageSize, setPageSize] = usePersistedPageSize('web:review-history')
  const pageSize = STANDARD_PAGE_SIZE_OPTIONS.includes(rawPageSize as any) ? rawPageSize : 10
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')

  const loadHistory = useCallback(async () => {
    setIsLoading(true)
    try {
      const res = await reviewsService.getMyHistory({
        page,
        pageSize,
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        search: search.trim() || undefined,
      })
      setItems(res?.items || [])
      setTotal(res?.total || 0)
    } catch (err) {
      console.warn('[ReviewHistoryPage] Failed to load history:', err)
      setItems([])
      setTotal(0)
    } finally {
      setIsLoading(false)
    }
  }, [page, pageSize, statusFilter, search])

  useEffect(() => {
    void loadHistory()
  }, [loadHistory])

  return (
    <div className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col gap-6 text-left transition-colors">
      <PageHeader
        title={
          <span className="inline-flex items-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={() => navigate('/review/workspace')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border tracking-normal transition-colors cursor-pointer ${
                isDark
                  ? 'bg-white/5 border-white/10 text-gray-200 hover:bg-white/10'
                  : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50 shadow-xs'
              }`}
            >
              <ArrowLeft size={15} weight="bold" />
              <span>{t('reviewer.bounty.btn_back')}</span>
            </button>
            <span>{t('reviewer.history.page_title')}</span>
          </span>
        }
      />

      <div
        className={`rounded-3xl border p-5 sm:p-6 space-y-5 backdrop-blur-md shadow-sm ${
          isDark ? 'bg-[#071317]/90 border-white/10' : 'bg-white/90 border-[#E8E4E3]'
        }`}
      >
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <MagnifyingGlass
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder={t('reviewer.history.search_placeholder')}
              className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs focus:outline-none ${
                isDark
                  ? 'bg-black/40 border-white/10 text-white placeholder:text-gray-500'
                  : 'bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-400'
              }`}
            />
          </div>

          <CustomSelect
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val)
              setPage(1)
            }}
            options={[
              { value: 'ALL', label: t('reviewer.history.filter_all') },
              { value: 'APPROVED', label: t('reviewer.history.filter_approved') },
              { value: 'REJECTED', label: t('reviewer.history.filter_rejected') },
            ]}
            size="sm"
            className="min-w-44"
          />
        </div>

        {isLoading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-3 text-gray-500">
            <CircleNotch size={28} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
            <span className="text-sm font-semibold">{t('reviewer.history.loading')}</span>
          </div>
        ) : items.length === 0 ? (
          <div className="py-12 text-center text-gray-500 dark:text-gray-400">
            <p className="text-sm font-bold text-gray-900 dark:text-white">
              {t('reviewer.history.empty_title')}
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {items.map((entry) => {
                const cand = entry.candidate as any
                const isApproved = entry.vote > 0
                const cropUrl = cand?.signCropUrl || cand?.sign_crop_url
                const frameUrl = cand?.bestFrameUrl || cand?.best_frame_url
                const signCode = cand?.predictedSignType?.signCode || cand?.signCode || 'QCVN'
                const signName = cand?.predictedSignType?.nameVi || cand?.nameVi || signCode

                return (
                  <div
                    key={`${entry.candidateId}-${entry.reviewedAt}`}
                    className={`p-4 rounded-2xl border space-y-3 ${
                      isDark ? 'bg-white/[0.03] border-white/10' : 'bg-white border-gray-200 shadow-xs'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-extrabold text-xs px-2.5 py-0.5 rounded-md bg-[#007b8b]/15 dark:bg-[#00c4de]/15 text-[#007b8b] dark:text-[#00c4de]">
                        {signCode}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full ${
                          isApproved
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {isApproved ? <CheckCircle size={13} weight="bold" /> : <XCircle size={13} weight="bold" />}
                        <span>
                          {isApproved
                            ? t('reviewer.history.vote_approved')
                            : t('reviewer.history.vote_rejected')}
                        </span>
                      </span>
                    </div>

                    <div className="flex items-start gap-3">
                      <ReviewSignThumbnail
                        cropUrl={cropUrl}
                        frameUrl={frameUrl}
                        signCode={signCode}
                        alt={signName}
                        isDark={isDark}
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <h3 className="text-sm font-bold text-gray-900 dark:text-white line-clamp-2">
                          {signName}
                        </h3>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {new Date(entry.reviewedAt).toLocaleString('vi-VN')}
                        </p>
                        {entry.declineNote && (
                          <p className="text-xs text-gray-600 dark:text-gray-400 line-clamp-2">
                            {entry.declineNote}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>

            {total > 0 && (
              <Pagination
                currentPage={page}
                totalItems={total}
                pageSize={pageSize}
                pageSizeOptions={STANDARD_PAGE_SIZE_OPTIONS}
                onPageChange={setPage}
                onPageSizeChange={(size) => {
                  setPageSize(size)
                  setPage(1)
                }}
              />
            )}
          </>
        )}
      </div>
    </div>
  )
}
