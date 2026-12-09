import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useToast } from '@/context/ToastContext'
import { Pagination } from '@/components/common/Pagination'
import { usePersistedPageSize, STANDARD_PAGE_SIZE_OPTIONS } from '@shared/ui'
import { useUrlPage } from '@/hooks/useUrlPage'
import { getListCache, setListCache } from '@/utils/listCache'
import { DataFilterBar } from '@/components/common/DataFilterBar'
import { TableEmptyRow } from '@/components/common/ListEmptyState'
import PageHeader from '@/components/common/PageHeader'
import CustomSelect from '@/components/common/CustomSelect'
import { ArrowsClockwise, CircleNotch, Image as ImageIcon, WarningCircle } from '@phosphor-icons/react'
import { resolveImageUrl } from '@/features/map/utils/signUrlHelpers'
import {
  manualAnnotationService,
  type ManualAnnotationCaseItem,
} from '@/api/services/manual-annotation.service'
import { formatDate, getStatus } from '../escalations/escalationHelpers'

export const MANUAL_ANNOTATIONS_RETURN_STORAGE_KEY = 'ops:manual_annotations:return_url'

export default function ManualAnnotationsPage() {
  const { t, i18n } = useTranslation()
  const { error } = useToast()
  const navigate = useNavigate()
  const location = useLocation()

  const currentListUrl = `${location.pathname}${location.search}`
  useEffect(() => {
    try {
      sessionStorage.setItem(MANUAL_ANNOTATIONS_RETURN_STORAGE_KEY, currentListUrl)
    } catch {
      // Ignore storage errors
    }
  }, [currentListUrl])

  const [cases, setCases] = useState<ManualAnnotationCaseItem[]>([])
  const [totalCount, setTotalCount] = useState<number>(0)
  const [isLoading, setIsLoading] = useState<boolean>(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [searchTerm, setSearchTerm] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [selectedSort, setSelectedSort] = useState<'newest' | 'oldest' | 'a_z' | 'z_a'>('newest')
  const [currentPage, setCurrentPage] = useUrlPage()
  const [pageSize, setPageSize] = usePersistedPageSize('ops:manual-annotations')
  const isFirstFilterRun = useRef(true)

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm.trim())
    }, 350)
    return () => clearTimeout(timer)
  }, [searchTerm])

  useEffect(() => {
    if (isFirstFilterRun.current) {
      isFirstFilterRun.current = false
      return
    }
    setCurrentPage(1)
  }, [searchTerm, statusFilter, selectedSort, setCurrentPage])

  const fetchCases = useCallback(
    async (force = false) => {
      const cacheKey = `manual-annotations:${currentPage}:${pageSize}:${statusFilter}:${debouncedSearch}:${selectedSort}`
      const cached = !force
        ? getListCache<{ items: ManualAnnotationCaseItem[]; total: number }>(cacheKey)
        : null

      setErrorMsg(null)
      if (cached) {
        setCases(cached.items)
        setTotalCount(cached.total)
        setIsLoading(false)
      } else {
        setIsLoading(true)
      }

      try {
        let sortByParam = 'newest'
        let sortOrderParam: 'ASC' | 'DESC' = 'DESC'
        if (selectedSort === 'oldest') {
          sortByParam = 'oldest'
          sortOrderParam = 'ASC'
        } else if (selectedSort === 'a_z') {
          sortByParam = 'a_z'
          sortOrderParam = 'ASC'
        } else if (selectedSort === 'z_a') {
          sortByParam = 'z_a'
          sortOrderParam = 'DESC'
        }

        const response = await manualAnnotationService.getCases({
          page: currentPage,
          pageSize,
          status: statusFilter !== 'all' ? statusFilter : undefined,
          search: debouncedSearch || undefined,
          sortBy: sortByParam,
          sortOrder: sortOrderParam,
        })

        if (response && Array.isArray(response.items)) {
          const total = response.total ?? response.items.length
          setCases(response.items)
          setTotalCount(total)
          setListCache(cacheKey, { items: response.items, total })
        } else {
          setCases([])
          setTotalCount(0)
        }
      } catch (err: any) {
        console.error('Failed to load manual annotation cases:', err)
        const msg =
          err?.response?.data?.message ||
          err?.message ||
          t('ops:manual_annotations.fetch_error')
        setErrorMsg(msg)
        error(msg)
        setCases([])
        setTotalCount(0)
      } finally {
        setIsLoading(false)
      }
    },
    [currentPage, pageSize, statusFilter, debouncedSearch, selectedSort, error, t]
  )

  useEffect(() => {
    fetchCases()
  }, [fetchCases])

  const openDetail = (item: ManualAnnotationCaseItem) => {
    navigate(`/manual-annotations/${item.id}`, {
      state: { item, backTo: currentListUrl },
    })
  }

  return (
    <div className="p-6 sm:p-8 w-full max-w-[1680px] mx-auto space-y-6 animate-in fade-in duration-200">
      <PageHeader
        title={t('ops:manual_annotations.page_title')}
        actions={
          <button
            type="button"
            disabled={isLoading}
            onClick={() => fetchCases(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold text-gray-700 dark:text-gray-300 bg-white dark:bg-[#071317] border border-[#E8E4E3] dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 rounded-xl transition-all cursor-pointer disabled:opacity-50"
          >
            <ArrowsClockwise size={16} className={isLoading ? 'animate-spin' : ''} />
            <span>{t('ops:manual_annotations.refresh')}</span>
          </button>
        }
      />

      <DataFilterBar
        searchQuery={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder={t('ops:manual_annotations.search_placeholder')}
        sortOptions={[
          { id: 'newest', label: t('ops:escalations_i18n.sort_newest') },
          { id: 'oldest', label: t('ops:escalations_i18n.sort_oldest') },
          { id: 'a_z', label: t('ops:escalations_i18n.sort_az') },
          { id: 'z_a', label: t('ops:escalations_i18n.sort_za') },
        ]}
        selectedSort={selectedSort}
        onSelectSort={(val) => {
          setSelectedSort(val as 'newest' | 'oldest' | 'a_z' | 'z_a')
          setCurrentPage(1)
        }}
      >
        <CustomSelect
          value={statusFilter}
          onChange={setStatusFilter}
          size="sm"
          options={[
            { value: 'all', label: t('ops:escalations_i18n.filter_all_statuses') },
            { value: 'PENDING', label: t('ops:escalations_i18n.status_pending') },
            { value: 'IN_REVIEW', label: t('ops:escalations_i18n.status_in_review') },
            { value: 'RESOLVED', label: t('ops:escalations_i18n.status_resolved') },
          ]}
          className="w-full sm:w-44"
        />
      </DataFilterBar>

      {errorMsg && !isLoading ? (
        <div className="py-12 px-6 text-center space-y-3 rounded-2xl border bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/30 text-gray-900 dark:text-white">
          <div className="w-14 h-14 rounded-full bg-red-100 dark:bg-red-500/20 flex items-center justify-center mx-auto text-red-600 dark:text-red-400">
            <WarningCircle size={32} weight="bold" />
          </div>
          <h3 className="text-base font-extrabold">
            {t('ops:manual_annotations.load_error_title')}
          </h3>
          <p className="text-xs text-gray-600 dark:text-gray-400 max-w-md mx-auto leading-relaxed">
            {errorMsg}
          </p>
          <button
            type="button"
            onClick={() => fetchCases(true)}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold bg-[#007b8b] text-white dark:bg-[#00c4de] dark:text-black hover:opacity-90 transition-opacity cursor-pointer shadow-md mt-2"
          >
            <ArrowsClockwise size={15} weight="bold" />
            <span>{t('ops:manual_annotations.retry')}</span>
          </button>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50/80 dark:bg-white/5 text-gray-500 dark:text-gray-400 font-mono border-b border-gray-200 dark:border-white/10">
                <tr>
                  <th className="py-3 px-4 font-semibold">
                    {t('ops:manual_annotations.col_case_id')}
                  </th>
                  <th className="py-3 px-4 font-semibold">
                    {t('ops:manual_annotations.col_sign')}
                  </th>
                  <th className="py-3 px-4 font-semibold">
                    {t('ops:manual_annotations.col_surveyor')}
                  </th>
                  <th className="py-3 px-4 font-semibold">
                    {t('ops:manual_annotations.col_status')}
                  </th>
                  <th className="py-3 px-4 font-semibold">
                    {t('ops:manual_annotations.col_created_at')}
                  </th>
                  <th className="py-3 px-4 font-semibold text-center">
                    {t('ops:manual_annotations.col_actions')}
                  </th>
                </tr>
              </thead>
              <tbody
                className={`divide-y divide-gray-100 dark:divide-white/5 transition-opacity ${
                  isLoading && cases.length > 0 ? 'opacity-60 pointer-events-none' : ''
                }`}
              >
                {isLoading && cases.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-gray-400 font-medium">
                      <div className="inline-flex items-center gap-2 text-neutral-500">
                        <CircleNotch
                          size={18}
                          className="animate-spin text-[#007b8b] dark:text-[#00c4de]"
                        />
                        <span>{t('ops:manual_annotations.loading')}</span>
                      </div>
                    </td>
                  </tr>
                ) : cases.length === 0 ? (
                  <TableEmptyRow
                    colSpan={6}
                    isEn={Boolean(i18n.language?.startsWith('en'))}
                    hasFilter={statusFilter !== 'all' || Boolean(searchTerm.trim())}
                    onReset={() => {
                      setSearchTerm('')
                      setDebouncedSearch('')
                      setStatusFilter('all')
                      setCurrentPage(1)
                    }}
                  />
                ) : (
                  cases.map((item) => {
                    const status = getStatus(item.status)
                    const signCode = item.predictedSignType?.signCode
                    const signName =
                      item.predictedSignType?.nameVi ||
                      item.targetTitle ||
                      t('ops:manual_annotations.unknown_sign')
                    const surveyorLabel =
                      item.surveyor?.fullName ||
                      item.surveyor?.email ||
                      t('ops:manual_annotations.unknown_surveyor')
                    const cropImageUrl = resolveImageUrl(item.signCropUrl)

                    return (
                      <tr
                        key={item.id}
                        onClick={() => openDetail(item)}
                        className="hover:bg-neutral-50/80 dark:hover:bg-white/[0.03] transition-colors cursor-pointer group"
                      >
                        <td className="py-3.5 px-4 font-mono font-semibold text-[#007b8b] dark:text-[#00c4de] whitespace-nowrap">
                          <span className="group-hover:underline">#{item.id.slice(0, 8)}</span>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3 min-w-0">
                            {cropImageUrl ? (
                              <img
                                src={cropImageUrl}
                                alt={signName}
                                className="w-9 h-9 rounded-lg object-cover border border-gray-200 dark:border-white/10 shrink-0 bg-neutral-100 dark:bg-black/30"
                              />
                            ) : (
                              <div className="w-9 h-9 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-100 dark:bg-white/5 shrink-0 flex items-center justify-center text-gray-400">
                                <ImageIcon size={16} />
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="font-semibold text-gray-900 dark:text-gray-100 truncate max-w-xs">
                                {signName}
                              </div>
                              {signCode && (
                                <div className="text-[11px] font-mono text-gray-500 dark:text-gray-400">
                                  {signCode}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 text-gray-700 dark:text-gray-300">
                          <div className="truncate max-w-[180px] font-medium">
                            {surveyorLabel}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className={`font-medium ${status.textColor}`}>
                            {status.label}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 font-mono text-gray-500 dark:text-gray-400 whitespace-nowrap">
                          {formatDate(item.createdAt || item.created_at)}
                        </td>

                        <td className="py-3.5 px-4 text-center whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              openDetail(item)
                            }}
                            className="px-3 py-1 rounded-lg text-xs font-semibold bg-gray-100 hover:bg-[#007b8b] hover:text-white dark:bg-white/10 dark:hover:bg-[#00c4de] dark:hover:text-black transition-all cursor-pointer"
                          >
                            {t('ops:manual_annotations.view_detail')}
                          </button>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="px-6 py-4 border-t border-gray-100 dark:border-white/5">
            <Pagination
              currentPage={currentPage}
              pageSize={pageSize}
              totalItems={totalCount}
              onPageChange={setCurrentPage}
              onPageSizeChange={(size) => {
                setPageSize(size)
                setCurrentPage(1)
              }}
              pageSizeOptions={STANDARD_PAGE_SIZE_OPTIONS}
            />
          </div>
        </div>
      )}
    </div>
  )
}
