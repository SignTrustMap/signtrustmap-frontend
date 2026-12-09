import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  ArrowLeft,
  CircleNotch,
} from '@phosphor-icons/react'
import { useTheme } from '@/context/ThemeContext'
import { reviewsService } from '@/api/services/reviews.service'
import type { MyReviewHistoryResponse } from '@shared/types'
import { PageHeader } from '@/components/common/PageHeader'
import { DataFilterBar } from '@/components/common/DataFilterBar'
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
    <div className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col gap-6 text-left transition-colors">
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
            <span>{t('reviewer.history.page_title')}</span>
          </span>
        }
      />

      <DataFilterBar
        searchQuery={search}
        onSearchChange={(q) => {
          setSearch(q)
          setPage(1)
        }}
        searchPlaceholder={t('reviewer.history.search_placeholder')}
      >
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
          className="w-full sm:w-44"
        />
      </DataFilterBar>

      <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50/80 dark:bg-white/5 text-gray-500 dark:text-gray-400 font-mono border-b border-gray-200 dark:border-white/10">
              <tr>
                <th className="py-3 px-4 font-semibold">{t('reviewer.history.col_sign')}</th>
                <th className="py-3 px-4 font-semibold">{t('reviewer.history.col_result')}</th>
                <th className="py-3 px-4 font-semibold">{t('reviewer.history.col_note')}</th>
                <th className="py-3 px-4 font-semibold">{t('reviewer.history.col_reviewed_at')}</th>
              </tr>
            </thead>
            <tbody
              className={`divide-y divide-gray-100 dark:divide-white/5 transition-opacity ${
                isLoading && items.length > 0 ? 'opacity-60 pointer-events-none' : ''
              }`}
            >
              {isLoading && items.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-gray-400 font-medium">
                    <div className="inline-flex items-center gap-2 text-neutral-500">
                      <CircleNotch size={18} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
                      <span>{t('reviewer.history.loading')}</span>
                    </div>
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-12 px-6 text-center text-gray-500 dark:text-gray-400">
                    <p className="text-sm font-bold text-gray-900 dark:text-white">
                      {t('reviewer.history.empty_title')}
                    </p>
                  </td>
                </tr>
              ) : (
                items.map((entry) => {
                  const cand = entry.candidate as any
                  const isApproved = entry.vote > 0
                  const cropUrl = cand?.signCropUrl || cand?.sign_crop_url
                  const frameUrl = cand?.bestFrameUrl || cand?.best_frame_url
                  const signCode = cand?.predictedSignType?.signCode || cand?.signCode || 'QCVN'
                  const signName = cand?.predictedSignType?.nameVi || cand?.nameVi || signCode

                  return (
                    <tr
                      key={`${entry.candidateId}-${entry.reviewedAt}`}
                      className="hover:bg-neutral-50/80 dark:hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <ReviewSignThumbnail
                            cropUrl={cropUrl}
                            frameUrl={frameUrl}
                            signCode={signCode}
                            alt={signName}
                            isDark={isDark}
                          />
                          <div className="min-w-0 max-w-[260px]">
                            <span className="font-mono font-bold text-[#007b8b] dark:text-[#00c4de] text-[11px] block">
                              {signCode}
                            </span>
                            <span className="font-semibold text-gray-900 dark:text-white truncate block" title={signName}>
                              {signName}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`font-medium ${
                            isApproved
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-red-700 dark:text-red-400'
                          }`}
                        >
                          {isApproved
                            ? t('reviewer.history.vote_approved')
                            : t('reviewer.history.vote_rejected')}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-gray-600 dark:text-gray-300 max-w-[320px]">
                        <span className="truncate block" title={entry.declineNote || ''}>
                          {entry.declineNote || '—'}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap text-gray-500 dark:text-gray-400 font-mono">
                        {new Date(entry.reviewedAt).toLocaleString('vi-VN')}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {total > 0 && (
          <div className="px-6 py-4 border-t border-gray-100 dark:border-white/5">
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
          </div>
        )}
      </div>
    </div>
  )
}
