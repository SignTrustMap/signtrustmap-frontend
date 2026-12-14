import { useState, useEffect, useCallback, useMemo } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import CustomSelect, { type OptionItem } from '@/components/common/CustomSelect'
import { Pagination } from '@/components/common/Pagination'
import { usePersistedPageSize, STANDARD_PAGE_SIZE_OPTIONS } from '@shared/ui'
import { useUrlPage } from '@/hooks/useUrlPage'
import { getListCache, setListCache } from '@/utils/listCache'
import { DataFilterBar } from '@/components/common/DataFilterBar'
import { TableEmptyRow } from '@/components/common/ListEmptyState'
import PageHeader from '@/components/common/PageHeader'
import {
  UserIdentityButton,
  UserProfileDetailModal,
} from '@/components/common/UserProfileDetailModal'
import { CircleNotch, ArrowsClockwise, Image as ImageIcon } from '@phosphor-icons/react'
import { TrafficSignGraphic } from '@/features/catalog/components/TrafficSignGraphic'
import { resolveImageUrl } from '@/features/map/utils/signUrlHelpers'
import { catalogService, type CatalogSignTypeItem } from '@/api/services/catalog.service'
import {
  candidatesService,
  type CandidateListResponse,
  type CandidateQueryParams,
} from '@/api/services'
import type { UserProfileSummary } from '@/api/services/user.service'
import { CANDIDATES_RETURN_STORAGE_KEY } from './CandidateDetailPage'

export interface CandidateTableItem {
  id: string
  signCode: string
  signName: string
  actualImageUrl?: string
  confidenceScore: number | null
  status: string
  statusTagVi?: string
  votesCount?: number
  requiredGpsVerifications?: number | null
  location: string
  surveyorId?: string | null
  surveyorName: string
  surveyorEmail?: string | null
}

function getStatusDisplay(
  status: string,
  _statusTagVi: string | undefined,
  votesCount: number | undefined,
  requiredGpsVerifications: number | null | undefined,
  t: TFunction,
) {
  if (status === 'WAITING_FOR_GPS') {
    const requiredTotal = requiredGpsVerifications ?? 3
    return {
      label:
        typeof votesCount === 'number'
          ? t('ops:mgmt_i18n.candidate_status_waiting_gps_progress', {
              count: votesCount,
              required: requiredTotal,
            })
          : t('ops:mgmt_i18n.candidate_status_waiting_gps'),
      textClass: 'text-violet-700 dark:text-violet-400',
    }
  }

  switch (status) {
    case 'VERIFIED':
    case 'RESOLVED':
      return {
        label: t('ops:mgmt_i18n.candidate_status_verified'),
        textClass: 'text-emerald-700 dark:text-emerald-400',
      }
    case 'IN_CONSENSUS':
      return {
        label: t('ops:mgmt_i18n.candidate_status_in_consensus'),
        textClass: 'text-[#007b8b] dark:text-[#00c4de]',
      }
    case 'REJECTED':
      return {
        label: t('ops:mgmt_i18n.candidate_status_rejected'),
        textClass: 'text-red-700 dark:text-red-400',
      }
    case 'RECAPTURE_REQUESTED':
      return {
        label: t('ops:mgmt_i18n.candidate_status_recapture'),
        textClass: 'text-amber-700 dark:text-amber-400',
      }
    case 'PENDING_REVIEW':
    default:
      return {
        label: t('ops:mgmt_i18n.candidate_status_pending'),
        textClass: 'text-amber-700 dark:text-amber-400',
      }
  }
}

export default function CandidatesListPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { t, i18n } = useTranslation('ops')
  const [candidates, setCandidates] = useState<CandidateTableItem[]>([])
  const [totalCount, setTotalCount] = useState<number>(0)
  const [statusCounts, setStatusCounts] = useState<CandidateListResponse['counts'] | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(false)

  // Filters & Sort
  const [searchQuery, setSearchQuery] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [selectedSort, setSelectedSort] = useState<'newest' | 'oldest'>('newest')

  // Pagination
  const [currentPage, setCurrentPage] = useUrlPage()
  const [pageSize, setPageSize] = usePersistedPageSize('ops:candidates')
  const [catalogSigns, setCatalogSigns] = useState<CatalogSignTypeItem[]>([])
  const [inspectingUser, setInspectingUser] = useState<{
    id: string
    summary?: UserProfileSummary | null
  } | null>(null)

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

  const openCandidateDetail = useCallback(
    (id: string) => {
      const currentListUrl = `${location.pathname}${location.search}`
      try {
        sessionStorage.setItem(CANDIDATES_RETURN_STORAGE_KEY, currentListUrl)
      } catch {
        // Ignore storage errors
      }
      navigate(`/candidates/${id}`, { state: { backTo: currentListUrl } })
    },
    [location.pathname, location.search, navigate],
  )

  useEffect(() => {
    if (searchQuery === debouncedSearch) return
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery)
      setCurrentPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchQuery, debouncedSearch, setCurrentPage])

  const loadCandidates = useCallback(async (force = false) => {
    const cacheKey = `candidates:${currentPage}:${pageSize}:${statusFilter}:${selectedSort}:${debouncedSearch.trim()}`
    const cached = !force
      ? getListCache<{
          items: CandidateTableItem[]
          total: number
          counts?: CandidateListResponse['counts'] | null
        }>(cacheKey)
      : null
    if (cached) {
      setCandidates(cached.items)
      setTotalCount(cached.total)
      if (cached.counts !== undefined) setStatusCounts(cached.counts)
      setIsLoading(false)
    } else {
      setIsLoading(true)
    }
    try {
      const isLocalStatusFilter = statusFilter === 'WAITING_FOR_GPS'
      const baseParams: CandidateQueryParams = {}

      if (statusFilter !== 'all') {
        baseParams.status = statusFilter
      }
      if (debouncedSearch.trim()) {
        baseParams.search = debouncedSearch.trim()
      }

      if (selectedSort === 'newest') {
        baseParams.sortBy = 'createdAt'
        baseParams.sortOrder = 'DESC'
      } else if (selectedSort === 'oldest') {
        baseParams.sortBy = 'createdAt'
        baseParams.sortOrder = 'ASC'
      }

      const mapCandidateItem = (item: any): CandidateTableItem => {
        const resolvedSignType =
          item.selectedSignType ??
          item.candidate?.selectedSignType ??
          item.predictedSignType ??
          item.candidate?.predictedSignType
        const signCode = resolvedSignType?.signCode || item.signCode || '—'
        const signName =
          (i18n.language?.startsWith('en')
            ? resolvedSignType?.nameEn || resolvedSignType?.nameVi
            : resolvedSignType?.nameVi || resolvedSignType?.nameEn) ||
          item.signName ||
          (signCode !== '—' ? signCode : '—')

        const rawScore = item.confidenceScore
        const confidenceScore =
          typeof rawScore === 'number' && Number.isFinite(rawScore)
            ? Math.round((rawScore <= 1 ? rawScore * 100 : rawScore) * 10) / 10
            : null

        const lat =
          item.locationContext?.coordinates?.latitude ??
          item.submission?.latitude ??
          item.latitude
        const lng =
          item.locationContext?.coordinates?.longitude ??
          item.submission?.longitude ??
          item.longitude

        const location =
          lat != null && lng != null
            ? `${Number(lat).toFixed(4)}, ${Number(lng).toFixed(4)}`
            : item.locationContext?.nearbyRoad ||
              item.locationContext?.displayLocation ||
              item.location ||
              '—'

        const surveyorId =
          item.surveyor?.id ||
          item.surveyorId ||
          item.surveyor_id ||
          item.submission?.surveyorId ||
          item.submission?.surveyor_id ||
          null
        const surveyorEmail =
          item.surveyor?.email ||
          item.surveyorEmail ||
          item.submission?.surveyorEmail ||
          item.submission?.surveyor_email ||
          null
        const surveyorName =
          item.surveyorName ||
          item.surveyor?.fullName ||
          item.submission?.surveyorName ||
          item.submission?.surveyor_name ||
          (surveyorId ? `#${String(surveyorId).slice(0, 8)}` : '—')

        const rawLifecycleStatus = item.lifecycleStatus || item.candidate?.status || item.status
        const resolvedStatus =
          rawLifecycleStatus === 'WAITING_FOR_GPS'
            ? 'WAITING_FOR_GPS'
            : item.statusTag || item.status || 'PENDING_REVIEW'
        const resolvedVotesCount =
          typeof item.votesCount === 'number'
            ? item.votesCount
            : typeof item.candidate?.votesCount === 'number'
              ? item.candidate.votesCount
              : undefined
        const resolvedRequiredGps =
          item.requiredGpsVerifications ?? item.candidate?.requiredGpsVerifications ?? null

        const rawCropUrl =
          item.signCropUrl ||
          item.sign_crop_url ||
          item.bestFrameUrl ||
          item.best_frame_url ||
          item.candidate?.signCropUrl ||
          item.candidate?.bestFrameUrl
        const actualImageUrl = rawCropUrl ? resolveImageUrl(rawCropUrl) : ''

        return {
          id: String(item.id),
          signCode,
          signName,
          actualImageUrl,
          confidenceScore,
          status: resolvedStatus,
          statusTagVi: resolvedStatus === 'WAITING_FOR_GPS' ? undefined : item.statusTagVi,
          votesCount: resolvedVotesCount,
          requiredGpsVerifications: resolvedRequiredGps,
          location,
          surveyorId: surveyorId ? String(surveyorId) : null,
          surveyorName,
          surveyorEmail,
        }
      }

      const fetchSize = 100
      const maxBatches = isLocalStatusFilter ? 1 : 5
      let fetchPage = isLocalStatusFilter ? 1 : currentPage
      let total = 0
      let nextCounts: CandidateListResponse['counts'] | null = null
      let exhausted = false
      const seenIds = new Set<string>()
      const collected: CandidateTableItem[] = []

      for (let batch = 0; batch < maxBatches; batch++) {
        const res = await candidatesService.getCandidates({
          ...baseParams,
          page: fetchPage,
          pageSize: fetchSize,
        })
        const items = Array.isArray(res?.items) ? res.items : []
        if (batch === 0) {
          total = res?.total ?? items.length
          nextCounts = res?.counts ?? null
        }

        for (const rawItem of items) {
          const id = String(rawItem.id)
          if (seenIds.has(id)) continue
          seenIds.add(id)

          const mappedItem = mapCandidateItem(rawItem)
          if (
            statusFilter !== 'all' &&
            (mappedItem.status || '').toUpperCase() !== statusFilter.toUpperCase()
          ) {
            continue
          }
          collected.push(mappedItem)
        }

        if (items.length < fetchSize) {
          exhausted = true
          break
        }
        if (!isLocalStatusFilter && collected.length >= pageSize) {
          break
        }
        fetchPage += 1
      }

      const finalItems = isLocalStatusFilter
        ? collected.slice((currentPage - 1) * pageSize, currentPage * pageSize)
        : collected.slice(0, pageSize)

      const effectiveTotal = isLocalStatusFilter
        ? collected.length
        : collected.length === 0
          ? 0
          : exhausted
            ? (currentPage - 1) * pageSize + collected.length
            : total

      setTotalCount(effectiveTotal)
      setCandidates(finalItems)
      if (nextCounts) setStatusCounts(nextCounts)
      setListCache(cacheKey, { items: finalItems, total: effectiveTotal, counts: nextCounts })
    } catch (err) {
      console.warn('[CandidatesListPage] Failed to load candidates:', err)
      setCandidates([])
    } finally {
      setIsLoading(false)
    }
  }, [currentPage, pageSize, statusFilter, debouncedSearch, selectedSort])

  useEffect(() => {
    loadCandidates()
  }, [loadCandidates])

  const statusOptions: OptionItem[] = [
    { value: 'all', label: t('ops:mgmt_i18n.all_statuses'), count: statusCounts?.ALL },
    { value: 'PENDING_REVIEW', label: t('ops:mgmt_i18n.candidate_status_pending'), count: statusCounts?.PENDING_REVIEW },
    { value: 'IN_CONSENSUS', label: t('ops:mgmt_i18n.candidate_status_in_consensus'), count: statusCounts?.IN_CONSENSUS },
    {
      value: 'WAITING_FOR_GPS',
      label: t('ops:mgmt_i18n.candidate_status_waiting_gps'),
      count: (statusCounts as { WAITING_FOR_GPS?: number } | null)?.WAITING_FOR_GPS,
    },
    { value: 'RESOLVED', label: t('ops:mgmt_i18n.candidate_status_verified'), count: statusCounts?.RESOLVED },
  ]

  return (
    <div className="p-6 sm:p-8 w-full max-w-[1680px] mx-auto space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <PageHeader
        title={t('ops:mgmt_i18n.sign_moderation_title')}
        actions={
          <button
            type="button"
            disabled={isLoading}
            onClick={() => loadCandidates(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold text-gray-700 dark:text-gray-300 bg-white dark:bg-[#071317] border border-[#E8E4E3] dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 rounded-xl transition-all cursor-pointer disabled:opacity-50"
          >
            <ArrowsClockwise size={16} className={isLoading ? 'animate-spin' : ''} />
            <span>{t('ops:mgmt_i18n.refresh')}</span>
          </button>
        }
      />

      {/* Filter & Sort Bar */}
      <DataFilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder={t('ops:mgmt_i18n.candidates_search_placeholder')}
        sortOptions={[
          { id: 'newest', label: t('ops:mgmt_i18n.sort_newest') },
          { id: 'oldest', label: t('ops:mgmt_i18n.sort_oldest') },
        ]}
        selectedSort={selectedSort}
        onSelectSort={(val) => {
          setSelectedSort(val as 'newest' | 'oldest')
          setCurrentPage(1)
        }}
      >
        <CustomSelect
          options={statusOptions}
          value={statusFilter}
          onChange={(val) => {
            setStatusFilter(val)
            setCurrentPage(1)
          }}
          size="sm"
          className="w-full sm:w-48"
        />
      </DataFilterBar>

      {/* Candidates Table */}
      <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50/80 dark:bg-white/5 text-gray-500 dark:text-gray-400 font-mono border-b border-gray-200 dark:border-white/10">
              <tr>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">{t('ops:mgmt_i18n.col_id')}</th>
                <th className="py-3 px-4 font-semibold min-w-[200px]">{t('ops:mgmt_i18n.col_sign')}</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">{t('ops:mgmt_i18n.col_actual_image')}</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">{t('ops:mgmt_i18n.col_location')}</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">{t('ops:mgmt_i18n.col_submitter')}</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">{t('ops:mgmt_i18n.col_status')}</th>
                <th className="py-3 px-4 font-semibold text-center whitespace-nowrap">{t('ops:mgmt_i18n.col_details')}</th>
              </tr>
            </thead>
            <tbody
              className={`divide-y divide-gray-100 dark:divide-white/5 transition-opacity ${
                isLoading && candidates.length > 0 ? 'opacity-60 pointer-events-none' : ''
              }`}
            >
              {isLoading && candidates.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-400 font-medium">
                    <div className="inline-flex items-center gap-2 text-neutral-500">
                      <CircleNotch
                        size={18}
                        className="animate-spin text-[#007b8b] dark:text-[#00c4de]"
                      />
                      <span>{t('ops:mgmt_i18n.loading_list')}</span>
                    </div>
                  </td>
                </tr>
              ) : candidates.length === 0 ? (
                <TableEmptyRow
                  colSpan={7}
                  hasFilter={statusFilter !== 'all' || Boolean(debouncedSearch.trim())}
                  onReset={() => {
                    setSearchQuery('')
                    setDebouncedSearch('')
                    setStatusFilter('all')
                    setCurrentPage(1)
                  }}
                />
              ) : (
                candidates.map((c) => {
                  const status = getStatusDisplay(
                    c.status,
                    c.statusTagVi,
                    c.votesCount,
                    c.requiredGpsVerifications,
                    t,
                  )
                  const catalogMatch = c.signCode !== '—' ? catalogByCode.get(c.signCode.toLowerCase()) : undefined
                  const signEntry =
                    c.signCode !== '—'
                      ? {
                          code: c.signCode,
                          nameVi: c.signName,
                          shape: catalogMatch?.shape || undefined,
                          color: catalogMatch?.colorScheme || undefined,
                          imageUrl:
                            catalogMatch?.representativeImageKey ||
                            (catalogMatch as any)?.imageUrl ||
                            (catalogMatch as any)?.representativeImageUrl ||
                            undefined,
                        }
                      : null

                  return (
                    <tr
                      key={c.id}
                      onClick={() => openCandidateDetail(c.id)}
                      className="hover:bg-neutral-50/80 dark:hover:bg-white/[0.03] transition-colors cursor-pointer group"
                    >
                      <td className="py-3.5 px-4 font-mono font-semibold text-[#007b8b] dark:text-[#00c4de] whitespace-nowrap">
                        <span className="group-hover:underline" title={c.id}>
                          #{c.id.slice(0, 8)}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-gray-50 dark:bg-white/5 border border-gray-100 dark:border-white/10 flex items-center justify-center p-0.5 shrink-0">
                            {signEntry ? (
                              <TrafficSignGraphic sign={signEntry} className="w-full h-full object-contain" />
                            ) : (
                              <span className="font-mono text-xs font-bold text-gray-400">?</span>
                            )}
                          </div>
                          <div className="min-w-0 max-w-[220px]">
                            {c.signCode !== '—' && (
                              <span className="font-mono font-bold text-[#007b8b] dark:text-[#00c4de] text-[11px] block">
                                {c.signCode}
                              </span>
                            )}
                            <span
                              className="font-medium text-gray-900 dark:text-white truncate block"
                              title={c.signName}
                            >
                              {c.signName}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        {c.actualImageUrl ? (
                          <img
                            src={c.actualImageUrl}
                            alt={c.signName}
                            loading="lazy"
                            className="w-9 h-9 rounded-lg object-cover border border-gray-200 dark:border-white/10 bg-neutral-100 dark:bg-black/30"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-100 dark:bg-white/5 flex items-center justify-center text-gray-400">
                            <ImageIcon size={16} />
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-gray-700 dark:text-gray-300">
                        <span className="truncate block max-w-[220px]" title={c.location}>
                          {c.location}
                        </span>
                      </td>

                      <td
                        className="py-3.5 px-4 text-gray-700 dark:text-gray-300 whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {c.surveyorId ? (
                          <UserIdentityButton
                            userId={c.surveyorId}
                            initialUser={{
                              id: c.surveyorId,
                              fullName: c.surveyorName,
                              email: c.surveyorEmail ?? undefined,
                            }}
                            onOpenProfile={(uid, summary) =>
                              setInspectingUser({ id: uid, summary })
                            }
                          />
                        ) : (
                          c.surveyorName
                        )}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`font-medium ${status.textClass}`}>{status.label}</span>
                      </td>

                      <td
                        className="py-3.5 px-4 text-center whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => openCandidateDetail(c.id)}
                          className="px-3 py-1 rounded-lg text-xs font-semibold bg-gray-100 hover:bg-[#007b8b] hover:text-white dark:bg-white/10 dark:hover:bg-[#00c4de] dark:hover:text-black transition-all cursor-pointer"
                        >
                          {t('ops:mgmt_i18n.details_btn')}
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
      <UserProfileDetailModal
        userId={inspectingUser?.id ?? null}
        initialSummary={inspectingUser?.summary ?? null}
        onClose={() => setInspectingUser(null)}
      />
    </div>
  )
}
