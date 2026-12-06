import { useState, useEffect, useCallback } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import CustomSelect, { type OptionItem } from '@/components/common/CustomSelect'
import { Pagination } from '@/components/common/Pagination'
import { usePersistedPageSize, STANDARD_PAGE_SIZE_OPTIONS } from '@shared/ui'
import { useUrlPage } from '@/hooks/useUrlPage'
import { getListCache, setListCache } from '@/utils/listCache'
import { DataFilterBar } from '@/components/common/DataFilterBar'
import PageHeader from '@/components/common/PageHeader'
import {
  UserIdentityButton,
  UserProfileDetailModal,
} from '@/components/common/UserProfileDetailModal'
import { CircleNotch, ArrowsClockwise } from '@phosphor-icons/react'
import { TrafficSignGraphic } from '@/features/catalog/components/TrafficSignGraphic'
import { candidatesService, type CandidateQueryParams } from '@/api/services'
import type { UserProfileSummary } from '@/api/services/user.service'
import { CANDIDATES_RETURN_STORAGE_KEY } from './CandidateDetailPage'

export interface CandidateTableItem {
  id: string
  signCode: string
  signName: string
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
  statusTagVi?: string,
  votesCount?: number,
  requiredGpsVerifications?: number | null,
) {
  if (status === 'WAITING_FOR_GPS') {
    const requiredTotal = requiredGpsVerifications ?? 3
    const progressSuffix =
      typeof votesCount === 'number' ? ` · ${votesCount}/${requiredTotal}` : ''
    return {
      label: `Chờ GPS${progressSuffix}`,
      textClass: 'text-violet-700 dark:text-violet-400',
    }
  }

  if (statusTagVi) {
    if (status === 'RESOLVED' || status === 'VERIFIED') {
      return {
        label: statusTagVi,
        textClass: 'text-emerald-700 dark:text-emerald-400',
      }
    }
    if (status === 'IN_CONSENSUS') {
      return {
        label: statusTagVi,
        textClass: 'text-[#007b8b] dark:text-[#00c4de]',
      }
    }
    if (status === 'REJECTED') {
      return {
        label: statusTagVi,
        textClass: 'text-red-700 dark:text-red-400',
      }
    }
    return {
      label: statusTagVi,
      textClass: 'text-amber-700 dark:text-amber-400',
    }
  }

  switch (status) {
    case 'VERIFIED':
    case 'RESOLVED':
      return {
        label: 'Đã duyệt',
        textClass: 'text-emerald-700 dark:text-emerald-400',
      }
    case 'IN_CONSENSUS':
      return {
        label: 'Đang xem xét',
        textClass: 'text-[#007b8b] dark:text-[#00c4de]',
      }
    case 'REJECTED':
      return {
        label: 'Từ chối',
        textClass: 'text-red-700 dark:text-red-400',
      }
    case 'RECAPTURE_REQUESTED':
      return {
        label: 'Chụp lại',
        textClass: 'text-amber-700 dark:text-amber-400',
      }
    case 'PENDING_REVIEW':
    default:
      return {
        label: 'Chờ duyệt',
        textClass: 'text-amber-700 dark:text-amber-400',
      }
  }
}

export default function CandidatesListPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { i18n } = useTranslation('ops')
  const isEn = i18n.language?.startsWith('en')
  const [candidates, setCandidates] = useState<CandidateTableItem[]>([])
  const [totalCount, setTotalCount] = useState<number>(0)
  const [isLoading, setIsLoading] = useState<boolean>(false)

  // Filters & Sort
  const [searchQuery, setSearchQuery] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [confidenceFilter, setConfidenceFilter] = useState('all')
  const [selectedSort, setSelectedSort] = useState<'newest' | 'oldest' | 'conf_asc' | 'conf_desc'>('newest')

  // Pagination
  const [currentPage, setCurrentPage] = useUrlPage()
  const [pageSize, setPageSize] = usePersistedPageSize('ops:candidates')
  const [inspectingUser, setInspectingUser] = useState<{
    id: string
    summary?: UserProfileSummary | null
  } | null>(null)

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
    const cacheKey = `candidates:${currentPage}:${pageSize}:${statusFilter}:${confidenceFilter}:${selectedSort}:${debouncedSearch.trim()}`
    const cached = !force ? getListCache<{ items: CandidateTableItem[]; total: number }>(cacheKey) : null
    if (cached) {
      setCandidates(cached.items)
      setTotalCount(cached.total)
      setIsLoading(false)
    } else {
      setIsLoading(true)
    }
    try {
      const params: CandidateQueryParams = {
        page: currentPage,
        pageSize,
      }

      if (statusFilter !== 'all') {
        params.status = statusFilter
      }
      if (debouncedSearch.trim()) {
        params.search = debouncedSearch.trim()
      }

      if (selectedSort === 'newest') {
        params.sortBy = 'createdAt'
        params.sortOrder = 'DESC'
      } else if (selectedSort === 'oldest') {
        params.sortBy = 'createdAt'
        params.sortOrder = 'ASC'
      } else if (selectedSort === 'conf_desc') {
        params.sortBy = 'confidence'
        params.sortOrder = 'DESC'
      } else if (selectedSort === 'conf_asc') {
        params.sortBy = 'confidence'
        params.sortOrder = 'ASC'
      }

      const res = await candidatesService.getCandidates(params)
      const items = res?.items || []
      const total = res?.total ?? items.length

      setTotalCount(total)

      if (Array.isArray(items)) {
        const mapped: CandidateTableItem[] = items.map((item: any) => {
          const resolvedSignType =
            item.selectedSignType ??
            item.candidate?.selectedSignType ??
            item.predictedSignType ??
            item.candidate?.predictedSignType
          const signCode = resolvedSignType?.signCode || item.signCode || '—'
          const signName =
            resolvedSignType?.nameVi ||
            resolvedSignType?.nameEn ||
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

          return {
            id: String(item.id),
            signCode,
            signName,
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
        })

        let filtered = mapped
        if (confidenceFilter === 'high') {
          filtered = filtered.filter((c) => c.confidenceScore !== null && c.confidenceScore >= 90)
        } else if (confidenceFilter === 'med') {
          filtered = filtered.filter(
            (c) => c.confidenceScore !== null && c.confidenceScore >= 70 && c.confidenceScore < 90,
          )
        } else if (confidenceFilter === 'low') {
          filtered = filtered.filter((c) => c.confidenceScore !== null && c.confidenceScore < 70)
        }

        setCandidates(filtered)
        setListCache(cacheKey, { items: filtered, total })
      } else {
        setCandidates([])
        setListCache(cacheKey, { items: [], total: 0 })
      }
    } catch (err) {
      console.warn('[CandidatesListPage] Failed to load candidates:', err)
      setCandidates([])
    } finally {
      setIsLoading(false)
    }
  }, [currentPage, pageSize, statusFilter, debouncedSearch, selectedSort, confidenceFilter])

  useEffect(() => {
    loadCandidates()
  }, [loadCandidates])

  const statusOptions: OptionItem[] = [
    { value: 'all', label: 'Tất cả trạng thái' },
    { value: 'PENDING_REVIEW', label: 'Chờ duyệt' },
    { value: 'IN_CONSENSUS', label: 'Đang xem xét' },
    { value: 'WAITING_FOR_GPS', label: 'Chờ GPS' },
    { value: 'RESOLVED', label: 'Đã duyệt' },
  ]

  const confidenceOptions: OptionItem[] = [
    { value: 'all', label: 'Tất cả độ tin cậy' },
    { value: 'high', label: 'Từ 90%' },
    { value: 'med', label: '70% - 90%' },
    { value: 'low', label: 'Dưới 70%' },
  ]

  return (
    <div className="p-6 sm:p-8 w-full max-w-[1680px] mx-auto space-y-6 animate-in fade-in duration-200">
      {/* Header */}
      <PageHeader
        title={isEn ? 'Sign Moderation' : 'Kiểm duyệt biển báo'}
        actions={
          <button
            type="button"
            disabled={isLoading}
            onClick={() => loadCandidates(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold text-gray-700 dark:text-gray-300 bg-white dark:bg-[#071317] border border-[#E8E4E3] dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 rounded-xl transition-all cursor-pointer disabled:opacity-50"
          >
            <ArrowsClockwise size={16} className={isLoading ? 'animate-spin' : ''} />
            <span>{isEn ? 'Refresh' : 'Làm mới'}</span>
          </button>
        }
      />

      {/* Filter & Sort Bar */}
      <DataFilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Tìm mã, mã biển, vị trí, người gửi..."
        sortOptions={[
          { id: 'newest', label: 'Mới nhất' },
          { id: 'oldest', label: 'Cũ nhất' },
          { id: 'conf_desc', label: 'Độ tin cậy cao nhất' },
          { id: 'conf_asc', label: 'Độ tin cậy thấp nhất' },
        ]}
        selectedSort={selectedSort}
        onSelectSort={(val) => {
          setSelectedSort(val as 'newest' | 'oldest' | 'conf_asc' | 'conf_desc')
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
          className="w-full sm:w-44"
        />

        <CustomSelect
          options={confidenceOptions}
          value={confidenceFilter}
          onChange={(val) => {
            setConfidenceFilter(val)
            setCurrentPage(1)
          }}
          size="sm"
          className="w-full sm:w-44"
        />
      </DataFilterBar>

      {/* Candidates Table */}
      <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50/80 dark:bg-white/5 text-gray-500 dark:text-gray-400 font-mono border-b border-gray-200 dark:border-white/10">
              <tr>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">Mã</th>
                <th className="py-3 px-4 font-semibold min-w-[200px]">Biển báo</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">Độ tin cậy</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">Vị trí</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">Người gửi</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">Trạng thái</th>
                <th className="py-3 px-4 font-semibold text-center whitespace-nowrap">Chi tiết</th>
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
                      <span>Đang tải danh sách...</span>
                    </div>
                  </td>
                </tr>
              ) : candidates.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-500 dark:text-gray-400">
                    <p className="font-semibold text-sm text-gray-700 dark:text-gray-300">
                      Không có dữ liệu
                    </p>
                  </td>
                </tr>
              ) : (
                candidates.map((c) => {
                  const status = getStatusDisplay(
                    c.status,
                    c.statusTagVi,
                    c.votesCount,
                    c.requiredGpsVerifications,
                  )
                  const signEntry = c.signCode !== '—' ? { code: c.signCode, nameVi: c.signName } : null
                  const confColor =
                    c.confidenceScore === null
                      ? 'text-gray-400'
                      : c.confidenceScore >= 90
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : c.confidenceScore >= 70
                          ? 'text-[#007b8b] dark:text-[#00c4de]'
                          : 'text-amber-700 dark:text-amber-400'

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

                      <td className={`py-3.5 px-4 font-mono font-semibold whitespace-nowrap ${confColor}`}>
                        {c.confidenceScore !== null ? `${c.confidenceScore}%` : '—'}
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
                          Chi tiết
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
