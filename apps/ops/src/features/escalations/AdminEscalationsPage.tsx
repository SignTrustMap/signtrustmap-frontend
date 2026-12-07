import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useToast } from '@/context/ToastContext'
import { Pagination } from '@/components/common/Pagination'
import { usePersistedPageSize, STANDARD_PAGE_SIZE_OPTIONS } from '@shared/ui'
import { useUrlPage } from '@/hooks/useUrlPage'
import { getListCache, setListCache } from '@/utils/listCache'
import { DataFilterBar } from '@/components/common/DataFilterBar'
import PageHeader from '@/components/common/PageHeader'
import CustomSelect from '@/components/common/CustomSelect'
import { catalogService } from '@/api/services/catalog.service'
import {
  ArrowsClockwise,
  CircleNotch,
  Copy,
} from '@phosphor-icons/react'
import {
  escalationService,
  type ModerationCaseItem,
} from '@/api/services/escalation.service'
import {
  formatDate,
  getCaseType,
  getTargetEntityType,
  getStatus,
  removeAccents,
} from './escalationHelpers'
import { ESCALATIONS_RETURN_STORAGE_KEY } from './AdminEscalationDetailPage'

export default function AdminEscalationsPage() {
  const { t, i18n } = useTranslation('ops')
  const { error } = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const isEn = i18n.language?.startsWith('en')

  const currentListUrl = `${location.pathname}${location.search}`
  useEffect(() => {
    try {
      sessionStorage.setItem(ESCALATIONS_RETURN_STORAGE_KEY, currentListUrl)
    } catch {
      // Ignore storage errors
    }
  }, [currentListUrl])

  // 100% Real API State, Zero mock data
  const [cases, setCases] = useState<ModerationCaseItem[]>([])
  const [totalCount, setTotalCount] = useState<number>(0)
  const [reportTitleById, setReportTitleById] = useState<Record<string, string>>({})
  const [isLoading, setIsLoading] = useState<boolean>(false)

  // Filters
  const [searchTerm, setSearchTerm] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [selectedSort, setSelectedSort] = useState<'newest' | 'oldest' | 'a_z' | 'z_a'>('newest')
  const [currentPage, setCurrentPage] = useUrlPage()
  const [pageSize, setPageSize] = usePersistedPageSize('ops:escalations')
  const isFirstFilterRun = useRef(true)

  // Debounce search query so backend calls remain smooth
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
  }, [searchTerm, typeFilter, statusFilter, selectedSort, setCurrentPage])

  // Fetch Cases from Real Backend API
  const fetchCases = useCallback(async (force = false) => {
    const cacheKey = `escalations:${currentPage}:${pageSize}:${statusFilter}:${typeFilter}:${debouncedSearch}:${selectedSort}`
    const cached = !force ? getListCache<{ items: ModerationCaseItem[]; total: number }>(cacheKey) : null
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
      if (selectedSort === 'newest') {
        sortByParam = 'newest'
        sortOrderParam = 'DESC'
      } else if (selectedSort === 'oldest') {
        sortByParam = 'oldest'
        sortOrderParam = 'ASC'
      } else if (selectedSort === 'a_z') {
        sortByParam = 'a_z'
        sortOrderParam = 'ASC'
      } else if (selectedSort === 'z_a') {
        sortByParam = 'z_a'
        sortOrderParam = 'DESC'
      }

      const hasRemoteFilter = Boolean(debouncedSearch) || typeFilter !== 'all'
      const response = await escalationService.getCases({
        page: hasRemoteFilter ? 1 : currentPage,
        pageSize: hasRemoteFilter ? 100 : pageSize,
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

        // Fallback report title enrichment when backend listCases doesn't include proposedName yet
        const missingReportTitles = response.items.some((item) => {
          const tType = (item.targetEntityType || item.target_entity_type || '').toLowerCase()
          const cType = (item.caseType || item.case_type || '').toUpperCase()
          return (
            (tType.includes('report') || tType.includes('missing') || cType === 'CATALOG_PROPOSAL') &&
            !item.proposedName &&
            !item.targetTitle
          )
        })
        if (missingReportTitles) {
          catalogService
            .getMissingReports({
              page: 1,
              pageSize: 100,
              search: debouncedSearch || undefined,
            })
            .then((repRes) => {
              if (repRes?.items?.length) {
                setReportTitleById((prev) => {
                  const next = { ...prev }
                  for (const rep of repRes.items as Array<Record<string, any>>) {
                    const title = rep.proposedName || rep.proposed_name || rep.tempLabel
                    if (rep.id && title) {
                      next[String(rep.id)] = String(title)
                    }
                  }
                  return next
                })
              }
            })
            .catch(() => { })
        }
      } else {
        setCases([])
        setTotalCount(0)
      }
    } catch (err: any) {
      console.error('Failed to load moderation cases from API:', err)
      error(err?.message || (isEn ? 'Failed to fetch escalation cases' : 'Không thể tải danh sách ca chuyển tiếp từ máy chủ'))
      setCases([])
      setTotalCount(0)
    } finally {
      setIsLoading(false)
    }
  }, [currentPage, pageSize, statusFilter, typeFilter, debouncedSearch, selectedSort, error, isEn])

  useEffect(() => {
    fetchCases()
  }, [fetchCases])

  // Client Filter for Search & Type
  const normalizedSearchTerm = searchTerm.trim().replace(/^#+/, '').trim().toLowerCase()
  const cleanSearchTerm = removeAccents(normalizedSearchTerm)
  const hasLocalFilter = Boolean(normalizedSearchTerm) || typeFilter !== 'all'

  const filteredCases = cases.filter((c) => {
    const q = normalizedSearchTerm
    const qClean = cleanSearchTerm
    const id = (c.id || '').toLowerCase()
    const rawTargetId = String(c.targetEntityId || c.target_entity_id || '')
    const targetId = rawTargetId.toLowerCase()
    const targetType = (c.targetEntityType || c.target_entity_type || '').toLowerCase()
    const caseType = (c.caseType || c.case_type || '').toLowerCase()
    const reportTitle = (c.proposedName || c.targetTitle || reportTitleById[rawTargetId] || '').toLowerCase()
    const reporterLabel = (c.reporter?.fullName || c.reporter?.email || '').toLowerCase()
    const staffName = (c.assignedStaff?.fullName || (c as any).assignedStaff?.full_name || '').toLowerCase()
    const staffEmail = (c.assignedStaff?.email || '').toLowerCase()
    const note = (c.resolutionNote || c.resolution_note || c.notes || '').toLowerCase()

    const matchesSearch =
      !q ||
      id.includes(q) ||
      targetId.includes(q) ||
      targetType.includes(q) ||
      caseType.includes(q) ||
      reportTitle.includes(q) ||
      reporterLabel.includes(q) ||
      staffName.includes(q) ||
      staffEmail.includes(q) ||
      note.includes(q) ||
      removeAccents(reportTitle).includes(qClean) ||
      removeAccents(reporterLabel).includes(qClean) ||
      removeAccents(staffName).includes(qClean) ||
      removeAccents(staffEmail).includes(qClean) ||
      removeAccents(note).includes(qClean)

    const matchesType =
      typeFilter === 'all' ||
      (c.caseType || c.case_type || '').toUpperCase() === typeFilter.toUpperCase()

    const matchesStatus =
      statusFilter === 'all' ||
      (c.status || '').toUpperCase() === statusFilter.toUpperCase()

    return matchesSearch && matchesType && matchesStatus
  })

  const sortedCases = [...filteredCases].sort((a, b) => {
    switch (selectedSort) {
      case 'newest': {
        const dateA = new Date(a.createdAt || a.created_at || 0).getTime()
        const dateB = new Date(b.createdAt || b.created_at || 0).getTime()
        return dateB - dateA
      }
      case 'oldest': {
        const dateA = new Date(a.createdAt || a.created_at || 0).getTime()
        const dateB = new Date(b.createdAt || b.created_at || 0).getTime()
        return dateA - dateB
      }
      case 'a_z': {
        const nameA = a.proposedName || a.targetTitle || a.caseType || a.case_type || a.id || ''
        const nameB = b.proposedName || b.targetTitle || b.caseType || b.case_type || b.id || ''
        return nameA.localeCompare(nameB, 'vi')
      }
      case 'z_a': {
        const nameA = a.proposedName || a.targetTitle || a.caseType || a.case_type || a.id || ''
        const nameB = b.proposedName || b.targetTitle || b.caseType || b.case_type || b.id || ''
        return nameB.localeCompare(nameA, 'vi')
      }
      default:
        return 0
    }
  })

  const paginatedCases = hasLocalFilter
    ? sortedCases.slice((currentPage - 1) * pageSize, currentPage * pageSize)
    : sortedCases

  const openCaseDetail = (item: ModerationCaseItem) => {
    navigate(`/escalations/${item.id}`, {
      state: { item, backTo: currentListUrl },
    })
  }

  return (
    <div className="p-6 sm:p-8 w-full max-w-[1680px] mx-auto space-y-6 animate-in fade-in duration-200">
      {/* ─── PAGE HEADER ──────────────────────────────────────────────── */}
      <PageHeader
        title={t('escalations.title', isEn ? 'High-Level Escalations' : 'Phê duyệt cấp cao')}
        actions={
          <button
            type="button"
            disabled={isLoading}
            onClick={() => fetchCases(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold text-gray-700 dark:text-gray-300 bg-white dark:bg-[#071317] border border-[#E8E4E3] dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 rounded-xl transition-all cursor-pointer disabled:opacity-50"
          >
            <ArrowsClockwise size={16} className={isLoading ? 'animate-spin' : ''} />
            <span>{isEn ? 'Refresh' : 'Làm mới'}</span>
          </button>
        }
      />

      {/* ─── DATA FILTER BAR ───────────────────────────────────────────── */}
      <DataFilterBar
        searchQuery={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder={isEn ? 'Search by case ID, staff name, email, report...' : 'Tìm mã ca, tên nhân viên, email, báo cáo...'}
        sortOptions={[
          { id: 'newest', label: isEn ? 'Newest' : 'Mới nhất' },
          { id: 'oldest', label: isEn ? 'Oldest' : 'Cũ nhất' },
          { id: 'a_z', label: isEn ? 'A to Z' : 'Tên A-Z' },
          { id: 'z_a', label: isEn ? 'Z to A' : 'Tên Z-A' },
        ]}
        selectedSort={selectedSort}
        onSelectSort={(val) => {
          setSelectedSort(val as 'newest' | 'oldest' | 'a_z' | 'z_a')
          setCurrentPage(1)
        }}
      >
        {/* Case Type Filter */}
        <CustomSelect
          value={typeFilter}
          onChange={setTypeFilter}
          size="sm"
          options={[
            { value: 'all', label: isEn ? 'All case types' : 'Tất cả phân loại' },
            { value: 'REVIEW_CONFLICT', label: isEn ? 'Review conflict' : 'Xung đột đánh giá' },
            { value: 'CATALOG_PROPOSAL', label: isEn ? 'Catalog proposal' : 'Đề xuất loại biển mới' },
            { value: 'SUSPICIOUS_GPS', label: isEn ? 'Suspicious GPS' : 'GPS bất thường' },
            { value: 'SPAM_SUBMISSION', label: isEn ? 'Spam submission' : 'Nghi vấn spam' },
            { value: 'PAYMENT_DISCREPANCY', label: isEn ? 'Payment discrepancy' : 'Sai lệch thù lao' },
          ]}
          className="w-full sm:w-52"
        />

        {/* Status Filter */}
        <CustomSelect
          value={statusFilter}
          onChange={setStatusFilter}
          size="sm"
          options={[
            { value: 'all', label: isEn ? 'All statuses' : 'Tất cả trạng thái' },
            { value: 'PENDING', label: isEn ? 'Pending' : 'Chờ xử lý' },
            { value: 'IN_REVIEW', label: isEn ? 'In review' : 'Đang xem xét' },
            { value: 'RESOLVED', label: isEn ? 'Resolved' : 'Đã xử lý' },
            { value: 'DISMISSED', label: isEn ? 'Dismissed' : 'Đã bác bỏ' },
          ]}
          className="w-full sm:w-44"
        />
      </DataFilterBar>

      {/* ─── CLEAN, CONCISE ESCALATIONS TABLE ─── */}
      <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50/80 dark:bg-white/5 text-gray-500 dark:text-gray-400 font-mono border-b border-gray-200 dark:border-white/10">
              <tr>
                <th className="py-3 px-4 font-semibold">{isEn ? 'Case ID' : 'Mã ca'}</th>
                <th className="py-3 px-4 font-semibold">{isEn ? 'Target ID' : 'Mã đối tượng'}</th>
                <th className="py-3 px-4 font-semibold">{isEn ? 'Case type' : 'Phân loại'}</th>
                <th className="py-3 px-4 font-semibold">{isEn ? 'Target entity' : 'Đối tượng'}</th>
                <th className="py-3 px-4 font-semibold">{isEn ? 'Status' : 'Trạng thái'}</th>
                <th className="py-3 px-4 font-semibold">{isEn ? 'Created at' : 'Thời gian tạo'}</th>
                <th className="py-3 px-4 font-semibold text-center">{isEn ? 'Details' : 'Chi tiết'}</th>
              </tr>
            </thead>
            <tbody
              className={`divide-y divide-gray-100 dark:divide-white/5 transition-opacity ${
                isLoading && paginatedCases.length > 0 ? 'opacity-60 pointer-events-none' : ''
              }`}
            >
              {isLoading && paginatedCases.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-400 font-medium">
                    <div className="inline-flex items-center gap-2 text-neutral-500">
                      <CircleNotch size={18} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
                      <span>{isEn ? 'Loading escalation cases from server...' : 'Đang tải danh sách ca chuyển tiếp từ API...'}</span>
                    </div>
                  </td>
                </tr>
              ) : paginatedCases.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-500 dark:text-gray-400">
                    <div className="space-y-1">
                      <p className="font-semibold text-sm text-gray-700 dark:text-gray-300">
                        {isEn ? 'No escalation cases found' : 'Không có vụ việc nào'}
                      </p>
                      <p className="text-xs text-gray-400">
                        {isEn ? 'All moderation cases have been processed.' : 'Tất cả các ca chuyển tiếp đã được xử lý xong.'}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedCases.map((item) => {
                  const caseType = getCaseType(item.caseType || item.case_type)
                  const targetEntity = getTargetEntityType(item.targetEntityType || item.target_entity_type)
                  const status = getStatus(item.status)
                  const rawTargetId = String(item.targetEntityId || item.target_entity_id || '')
                  const targetTitle = item.proposedName || item.targetTitle || reportTitleById[rawTargetId]

                  return (
                    <tr
                      key={item.id}
                      onClick={() => openCaseDetail(item)}
                      className="hover:bg-neutral-50/80 dark:hover:bg-white/[0.03] transition-colors cursor-pointer group"
                    >
                      <td className="py-3.5 px-4 font-mono font-semibold text-[#007b8b] dark:text-[#00c4de] whitespace-nowrap">
                        <span className="group-hover:underline">#{item.id.slice(0, 8)}</span>
                      </td>

                      <td className="py-3.5 px-4 font-mono text-gray-600 dark:text-gray-400 whitespace-nowrap">
                        {rawTargetId ? (
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-gray-800 dark:text-gray-200">
                              #{rawTargetId.slice(0, 8)}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                navigator.clipboard.writeText(rawTargetId)
                              }}
                              className="p-1 rounded text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                              title={isEn ? 'Copy target ID' : 'Sao chép mã đối tượng'}
                            >
                              <Copy size={13} weight="bold" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-gray-400">-</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 font-medium text-gray-900 dark:text-gray-100 whitespace-nowrap">
                        {isEn ? caseType.en : caseType.vi}
                      </td>

                      <td className="py-3.5 px-4 text-gray-700 dark:text-gray-300">
                        <span className="truncate font-medium block max-w-xs">
                          {targetTitle || (isEn ? targetEntity.en : targetEntity.vi)}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`font-medium ${status.textColor}`}>
                          {isEn ? status.en : status.vi}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-gray-500 dark:text-gray-400 font-mono text-[11px] whitespace-nowrap">
                        {formatDate(item.createdAt || item.created_at)}
                      </td>

                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            openCaseDetail(item)
                          }}
                          className="px-3 py-1 rounded-lg text-xs font-semibold bg-gray-100 hover:bg-[#007b8b] hover:text-white dark:bg-white/10 dark:hover:bg-[#00c4de] dark:hover:text-black transition-all cursor-pointer"
                        >
                          {isEn ? 'Details' : 'Chi tiết'}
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
            totalItems={hasLocalFilter ? filteredCases.length : totalCount}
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
