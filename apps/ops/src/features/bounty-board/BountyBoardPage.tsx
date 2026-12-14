import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowsClockwise, CircleNotch, Image as ImageIcon } from '@phosphor-icons/react'
import { resolveImageUrl } from '@/features/map/utils/signUrlHelpers'
import PageHeader from '@/components/common/PageHeader'
import { DataFilterBar } from '@/components/common/DataFilterBar'
import { TableEmptyRow } from '@/components/common/ListEmptyState'
import CustomSelect, { type OptionItem } from '@/components/common/CustomSelect'
import { Pagination } from '@/components/common/Pagination'
import { usePersistedPageSize, STANDARD_PAGE_SIZE_OPTIONS } from '@shared/ui'
import { useUrlPage } from '@/hooks/useUrlPage'
import { getListCache, setListCache } from '@/utils/listCache'
import { TrafficSignGraphic } from '@/features/catalog/components/TrafficSignGraphic'
import {
  bountyBoardService,
  type AdminBountyBoardItem,
  type AdminBountyBoardQueryParams,
  type AdminBountyBoardSummary,
  type BountyTargetType,
} from '@/api/services/bounty-board.service'
import { BOUNTY_BOARD_RETURN_STORAGE_KEY } from './BountyQuestDetailPage'
import { catalogService, type CatalogSignTypeItem } from '@/api/services/catalog.service'

type SortKey =
  | 'newest'
  | 'oldest'
  | 'reward_desc'
  | 'urgency_desc'
  | 'almost_done'
  | 'claims_desc'

function getStatusDisplay(status: string, t: (key: string) => string) {
  switch (status) {
    case 'PENDING_REVIEW':
      return {
        label: t('ops:tasks_i18n.status_pending_review'),
        textClass: 'text-amber-700 dark:text-amber-400',
      }
    case 'IN_CONSENSUS':
      return {
        label: t('ops:tasks_i18n.status_in_consensus'),
        textClass: 'text-[#007b8b] dark:text-[#00c4de]',
      }
    case 'WAITING_FOR_GPS':
      return {
        label: t('ops:tasks_i18n.status_waiting_for_gps'),
        textClass: 'text-violet-700 dark:text-violet-400',
      }
    case 'OPEN':
      return {
        label: t('ops:tasks_i18n.status_open'),
        textClass: 'text-emerald-700 dark:text-emerald-400',
      }
    case 'EVALUATING':
      return {
        label: t('ops:tasks_i18n.status_evaluating'),
        textClass: 'text-sky-700 dark:text-sky-400',
      }
    default:
      return {
        label: status,
        textClass: 'text-gray-600 dark:text-gray-300',
      }
  }
}

export default function BountyBoardPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { t, i18n } = useTranslation('ops')

  const [items, setItems] = useState<AdminBountyBoardItem[]>([])
  const [summary, setSummary] = useState<AdminBountyBoardSummary>({
    totalQuests: 0,
    candidateQuestsCount: 0,
    revalidationQuestsCount: 0,
    promotedCount: 0,
    claimedQuestsCount: 0,
    totalActiveClaims: 0,
  })
  const [totalCount, setTotalCount] = useState(0)
  const [isLoading, setIsLoading] = useState(true)

  const [targetTypeFilter, setTargetTypeFilter] = useState<'all' | BountyTargetType>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [claimsFilter, setClaimsFilter] = useState<'all' | 'true' | 'false'>('all')
  const [promotedFilter, setPromotedFilter] = useState<'all' | 'true' | 'false'>('all')
  const [selectedSort, setSelectedSort] = useState<SortKey>('newest')
  const [searchQuery, setSearchQuery] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [currentPage, setCurrentPage] = useUrlPage()
  const [pageSize, setPageSize] = usePersistedPageSize('ops:bounty-board')
  const [catalogSigns, setCatalogSigns] = useState<CatalogSignTypeItem[]>([])

  useEffect(() => {
    let active = true
    catalogService
      .getAllSignTypes()
      .then((res) => {
        if (active && Array.isArray(res?.items)) {
          setCatalogSigns(res.items)
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const catalogByCode = useMemo(() => {
    const map = new Map<string, CatalogSignTypeItem>()
    for (const cs of catalogSigns) {
      if (cs.signCode) {
        map.set(cs.signCode.toLowerCase(), cs)
      }
    }
    return map
  }, [catalogSigns])

  useEffect(() => {
    if (searchQuery === debouncedSearch) return
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchQuery)
      setCurrentPage(1)
    }, 350)
    return () => window.clearTimeout(timer)
  }, [searchQuery, debouncedSearch, setCurrentPage])

  const loadQuests = useCallback(async (force = false) => {
    const cacheKey = `bounty:${currentPage}:${pageSize}:${targetTypeFilter}:${statusFilter}:${claimsFilter}:${promotedFilter}:${debouncedSearch.trim()}:${selectedSort}`
    const cached = !force
      ? getListCache<{ items: AdminBountyBoardItem[]; total: number; summary?: AdminBountyBoardSummary }>(cacheKey)
      : null
    if (cached) {
      setItems(cached.items)
      setTotalCount(cached.total)
      if (cached.summary) setSummary(cached.summary)
      setIsLoading(false)
    } else {
      setIsLoading(true)
    }
    try {
      const params: AdminBountyBoardQueryParams = {
        page: currentPage,
        pageSize,
      }

      if (targetTypeFilter !== 'all') {
        params.targetType = targetTypeFilter
      }
      if (statusFilter !== 'all') {
        params.status = statusFilter
      }
      if (claimsFilter !== 'all') {
        params.hasActiveClaims = claimsFilter === 'true'
      }
      if (promotedFilter !== 'all') {
        params.isPromoted = promotedFilter === 'true'
      }
      if (debouncedSearch.trim()) {
        params.search = debouncedSearch.trim()
      }

      if (selectedSort === 'newest') {
        params.sortBy = 'createdAt'
        params.sortOrder = 'desc'
      } else if (selectedSort === 'oldest') {
        params.sortBy = 'createdAt'
        params.sortOrder = 'asc'
      } else if (selectedSort === 'reward_desc') {
        params.sortBy = 'totalRewardCredits'
        params.sortOrder = 'desc'
      } else if (selectedSort === 'urgency_desc') {
        params.sortBy = 'urgency'
        params.sortOrder = 'desc'
      } else if (selectedSort === 'almost_done') {
        params.sortBy = 'remainingVotesNeeded'
        params.sortOrder = 'asc'
      } else if (selectedSort === 'claims_desc') {
        params.sortBy = 'activeClaimsCount'
        params.sortOrder = 'desc'
      }

      const res = await bountyBoardService.getQuests(params)
      const nextItems = Array.isArray(res?.items) ? res.items : []
      const nextTotal = res?.total ?? 0
      setItems(nextItems)
      setTotalCount(nextTotal)
      if (res?.summary) {
        setSummary(res.summary)
      }
      setListCache(cacheKey, { items: nextItems, total: nextTotal, summary: res?.summary })
    } catch {
      setItems([])
      setTotalCount(0)
    } finally {
      setIsLoading(false)
    }
  }, [
    currentPage,
    pageSize,
    targetTypeFilter,
    statusFilter,
    claimsFilter,
    promotedFilter,
    debouncedSearch,
    selectedSort,
  ])

  useEffect(() => {
    void loadQuests()
  }, [loadQuests])

  const openQuestDetail = (item: AdminBountyBoardItem) => {
    const currentListUrl = `${location.pathname}${location.search}`
    try {
      sessionStorage.setItem(BOUNTY_BOARD_RETURN_STORAGE_KEY, currentListUrl)
    } catch {
      // Ignore storage errors
    }
    navigate(`/bounty-board/${item.targetType}/${item.targetId}`, {
      state: { quest: item, backTo: currentListUrl },
    })
  }

  const targetTypeOptions: OptionItem[] = [
    {
      value: 'all',
      label: t('ops:tasks_i18n.filter_all_types'),
      count: summary.totalQuests,
    },
    {
      value: 'CANDIDATE_VALIDATION',
      label: t('ops:tasks_i18n.type_sign_moderation'),
      count: summary.candidateQuestsCount,
    },
    {
      value: 'REVALIDATION_TASK',
      label: t('ops:tasks_i18n.type_revalidation'),
      count: summary.revalidationQuestsCount,
    },
  ]

  const statusOptions: OptionItem[] = [
    { value: 'all', label: t('ops:tasks_i18n.filter_all_statuses') },
    { value: 'PENDING_REVIEW', label: t('ops:tasks_i18n.status_pending_review') },
    { value: 'IN_CONSENSUS', label: t('ops:tasks_i18n.status_in_consensus') },
    { value: 'WAITING_FOR_GPS', label: t('ops:tasks_i18n.status_waiting_for_gps') },
    { value: 'OPEN', label: t('ops:tasks_i18n.status_open') },
    { value: 'EVALUATING', label: t('ops:tasks_i18n.status_evaluating') },
  ]

  const claimsOptions: OptionItem[] = [
    { value: 'all', label: t('ops:tasks_i18n.filter_all_claims') },
    {
      value: 'true',
      label: t('ops:tasks_i18n.filter_claimed'),
      count: summary.claimedQuestsCount,
    },
    { value: 'false', label: t('ops:tasks_i18n.filter_unclaimed') },
  ]

  const promotedOptions: OptionItem[] = [
    { value: 'all', label: t('ops:tasks_i18n.filter_all_priorities') },
    {
      value: 'true',
      label: t('ops:tasks_i18n.filter_promoted'),
      count: summary.promotedCount,
    },
    { value: 'false', label: t('ops:tasks_i18n.filter_normal') },
  ]

  return (
    <div className="p-6 sm:p-8 w-full max-w-[1680px] mx-auto space-y-6 animate-in fade-in duration-200">
      <PageHeader
        title={t('ops:tasks_i18n.bounty_board_title')}
        actions={
          <button
            type="button"
            disabled={isLoading}
            onClick={() => void loadQuests(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold text-gray-700 dark:text-gray-300 bg-white dark:bg-[#071317] border border-[#E8E4E3] dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 rounded-xl transition-all cursor-pointer disabled:opacity-50"
          >
            <ArrowsClockwise size={16} className={isLoading ? 'animate-spin' : ''} />
            <span>{t('ops:tasks_i18n.refresh')}</span>
          </button>
        }
      />

      {/* Filter & Sort Bar */}
      <DataFilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder={t('ops:tasks_i18n.bounty_search_placeholder')}
        sortOptions={[
          { id: 'newest', label: t('ops:tasks_i18n.sort_newest') },
          { id: 'oldest', label: t('ops:tasks_i18n.sort_oldest') },
          { id: 'reward_desc', label: t('ops:tasks_i18n.sort_reward_desc') },
          { id: 'urgency_desc', label: t('ops:tasks_i18n.sort_urgency') },
          { id: 'almost_done', label: t('ops:tasks_i18n.sort_almost_done') },
          { id: 'claims_desc', label: t('ops:tasks_i18n.sort_claims_desc') },
        ]}
        selectedSort={selectedSort}
        onSelectSort={(val) => {
          setSelectedSort(val as SortKey)
          setCurrentPage(1)
        }}
      >
        <CustomSelect
          options={targetTypeOptions}
          value={targetTypeFilter}
          onChange={(val) => {
            setTargetTypeFilter(val as 'all' | BountyTargetType)
            setCurrentPage(1)
          }}
          size="sm"
          className="w-full sm:w-40"
        />
        <CustomSelect
          options={statusOptions}
          value={statusFilter}
          onChange={(val) => {
            setStatusFilter(val)
            setCurrentPage(1)
          }}
          size="sm"
          className="w-full sm:w-40"
        />
        <CustomSelect
          options={claimsOptions}
          value={claimsFilter}
          onChange={(val) => {
            setClaimsFilter(val as 'all' | 'true' | 'false')
            setCurrentPage(1)
          }}
          size="sm"
          className="w-full sm:w-40"
        />
        <CustomSelect
          options={promotedOptions}
          value={promotedFilter}
          onChange={(val) => {
            setPromotedFilter(val as 'all' | 'true' | 'false')
            setCurrentPage(1)
          }}
          size="sm"
          className="w-full sm:w-36"
        />
      </DataFilterBar>

      {/* Bounty Quests Table */}
      <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50/80 dark:bg-white/5 text-gray-500 dark:text-gray-400 font-mono border-b border-gray-200 dark:border-white/10">
              <tr>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">
                  {t('ops:tasks_i18n.col_id')}
                </th>
                <th className="py-3 px-4 font-semibold min-w-[200px]">
                  {t('ops:tasks_i18n.col_sign')}
                </th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">
                  {t('ops:tasks_i18n.col_actual_image')}
                </th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">
                  {t('ops:tasks_i18n.col_type')}
                </th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">
                  {t('ops:tasks_i18n.col_location')}
                </th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">
                  {t('ops:tasks_i18n.col_status')}
                </th>
                <th className="py-3 px-4 font-semibold text-center whitespace-nowrap">
                  {t('ops:tasks_i18n.col_progress')}
                </th>
                <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">
                  {t('ops:tasks_i18n.col_reward')}
                </th>
                <th className="py-3 px-4 font-semibold text-center whitespace-nowrap">
                  {t('ops:tasks_i18n.col_details')}
                </th>
              </tr>
            </thead>

            <tbody
              className={`divide-y divide-gray-100 dark:divide-white/5 transition-opacity ${
                isLoading && items.length > 0 ? 'opacity-60 pointer-events-none' : ''
              }`}
            >
              {isLoading && items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-gray-400 font-medium">
                    <div className="inline-flex items-center gap-2 text-neutral-500">
                      <CircleNotch
                        size={18}
                        className="animate-spin text-[#007b8b] dark:text-[#00c4de]"
                      />
                      <span>{t('ops:tasks_i18n.loading_quests')}</span>
                    </div>
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <TableEmptyRow
                  colSpan={9}
                  isEn={Boolean(i18n.language?.startsWith('en'))}
                  hasFilter={
                    targetTypeFilter !== 'all' ||
                    statusFilter !== 'all' ||
                    claimsFilter !== 'all' ||
                    promotedFilter !== 'all' ||
                    Boolean(debouncedSearch.trim())
                  }
                  onReset={() => {
                    setSearchQuery('')
                    setDebouncedSearch('')
                    setTargetTypeFilter('all')
                    setStatusFilter('all')
                    setClaimsFilter('all')
                    setPromotedFilter('all')
                    setCurrentPage(1)
                  }}
                />
              ) : (
                items.map((item) => {
                  const signCode = item.signType?.signCode || '—'
                  const signName = i18n.language?.startsWith('en')
                    ? (item.signType?.nameEn || item.signType?.nameVi || item.title)
                    : (item.signType?.nameVi || item.signType?.nameEn || item.title)
                  const catalogMatch = signCode !== '—' ? catalogByCode.get(signCode.toLowerCase()) : undefined
                  const signEntry =
                    signCode !== '—'
                      ? {
                          code: signCode,
                          nameVi: signName,
                          shape: catalogMatch?.shape || undefined,
                          color: catalogMatch?.colorScheme || undefined,
                          imageUrl:
                            catalogMatch?.representativeImageKey ||
                            (catalogMatch as any)?.imageUrl ||
                            (catalogMatch as any)?.representativeImageUrl ||
                            (item.signType as any)?.representativeImageKey ||
                            (item.signType as any)?.imageUrl ||
                            undefined,
                        }
                      : null
                  const actualImageUrl =
                    item.signCropUrl || item.bestFrameUrl
                      ? resolveImageUrl(item.signCropUrl || item.bestFrameUrl)
                      : ''
                  const statusDisplay = getStatusDisplay(item.targetStatus, t)
                  const locationText =
                    item.latitude != null && item.longitude != null
                      ? `${item.latitude.toFixed(4)}, ${item.longitude.toFixed(4)}`
                      : item.roadName || item.displayAddress || '—'

                  return (
                    <tr
                      key={`${item.targetType}:${item.targetId}`}
                      onClick={() => openQuestDetail(item)}
                      className="hover:bg-neutral-50/80 dark:hover:bg-white/[0.03] transition-colors cursor-pointer group"
                    >
                      <td className="py-3.5 px-4 font-mono font-semibold text-[#007b8b] dark:text-[#00c4de] whitespace-nowrap">
                        <span className="group-hover:underline" title={item.targetId}>
                          #{item.targetId.slice(0, 8)}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-gray-50 dark:bg-white/5 border border-gray-100 dark:border-white/10 flex items-center justify-center p-0.5 shrink-0">
                            {signEntry ? (
                              <TrafficSignGraphic
                                sign={signEntry}
                                className="w-full h-full object-contain"
                              />
                            ) : (
                              <span className="font-mono text-xs font-bold text-gray-400">?</span>
                            )}
                          </div>
                          <div className="min-w-0 max-w-[220px]">
                            {signCode !== '—' && (
                              <span className="font-mono font-bold text-[#007b8b] dark:text-[#00c4de] text-[11px] block">
                                {signCode}
                              </span>
                            )}
                            <span
                              className="font-medium text-gray-900 dark:text-white truncate block"
                              title={signName}
                            >
                              {signName}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        {actualImageUrl ? (
                          <img
                            src={actualImageUrl}
                            alt={signName}
                            loading="lazy"
                            className="w-9 h-9 rounded-lg object-cover border border-gray-200 dark:border-white/10 bg-neutral-100 dark:bg-black/30"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-100 dark:bg-white/5 flex items-center justify-center text-gray-400">
                            <ImageIcon size={16} />
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap text-gray-700 dark:text-gray-300">
                        <span>
                          {item.targetType === 'CANDIDATE_VALIDATION'
                            ? t('ops:tasks_i18n.type_moderation_short')
                            : t('ops:tasks_i18n.type_revalidation')}
                        </span>
                        {item.isPromoted && (
                          <span className="ml-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                            · {t('ops:tasks_i18n.badge_promoted')}
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-gray-700 dark:text-gray-300">
                        <span className="truncate block max-w-[220px]" title={locationText}>
                          {locationText}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`font-medium ${statusDisplay.textClass}`}>
                          {statusDisplay.label}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center font-mono text-gray-700 dark:text-gray-300 whitespace-nowrap">
                        <span>
                          {item.votesCount}/{item.requiredVotes}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-gray-900 dark:text-gray-100 whitespace-nowrap">
                        +{item.totalRewardCredits.toLocaleString('vi-VN')}
                      </td>

                      <td
                        className="py-3.5 px-4 text-center whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => openQuestDetail(item)}
                          className="px-3 py-1 rounded-lg text-xs font-semibold bg-gray-100 hover:bg-[#007b8b] hover:text-white dark:bg-white/10 dark:hover:bg-[#00c4de] dark:hover:text-black transition-all cursor-pointer"
                        >
                          {t('ops:tasks_i18n.col_details')}
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-6 py-4 border-t border-gray-100 dark:border-white/5">
          <Pagination
            currentPage={currentPage}
            totalItems={totalCount}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={(newSize) => {
              setPageSize(newSize)
              setCurrentPage(1)
            }}
            pageSizeOptions={STANDARD_PAGE_SIZE_OPTIONS}
          />
        </div>
      </div>
    </div>
  )
}
