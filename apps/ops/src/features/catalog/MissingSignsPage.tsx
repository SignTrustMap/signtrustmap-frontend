import { useState, useEffect, useMemo, useCallback } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useSidebar } from '@/context/SidebarContext'
import { DataFilterBar } from '@/components/common/DataFilterBar'
import { usePersistedPageSize } from '@shared/ui'
import { useUrlPage } from '@/hooks/useUrlPage'
import { getListCache, setListCache } from '@/utils/listCache'
import PageHeader from '@/components/common/PageHeader'
import CustomSelect, { type OptionItem } from '@/components/common/CustomSelect'
import { Funnel, ArrowsClockwise, CircleNotch } from '@phosphor-icons/react'
import { type MissingSignTypeReport } from '@/data'
import {
  catalogService,
  type SignCategoryItem,
} from '@/api/services/catalog.service'
import { getCachedUserProfile, type UserProfileSummary } from '@/api/services/user.service'
import { UserProfileDetailModal } from '@/components/common/UserProfileDetailModal'
import { MissingSignsTableView } from './components'
import {
  mapBackendReportToMissingSign,
  removeAccents,
  NEW_TYPES_RETURN_STORAGE_KEY,
} from './missingSignMapper'

export default function MissingSignsPage() {
  const { t, i18n } = useTranslation(['ops', 'common'])
  const isEn = i18n.language?.startsWith('en')
  const navigate = useNavigate()
  const location = useLocation()
  const { isCollapsed } = useSidebar()

  const currentListUrl = `${location.pathname}${location.search}`
  useEffect(() => {
    try {
      sessionStorage.setItem(NEW_TYPES_RETURN_STORAGE_KEY, currentListUrl)
    } catch {
      // Ignore storage errors
    }
  }, [currentListUrl])

  const [reports, setReports] = useState<MissingSignTypeReport[]>([])
  const [totalCount, setTotalCount] = useState<number>(0)
  const [isLoading, setIsLoading] = useState<boolean>(true)

  const [kpiCounts, setKpiCounts] = useState({
    total: 0,
    pending: 0,
    escalated: 0,
    approved: 0,
    merged: 0,
    incomplete: 0,
    rejected: 0,
  })

  const [categories, setCategories] = useState<SignCategoryItem[]>([])
  const [inspectingUser, setInspectingUser] = useState<{
    id: string
    summary?: UserProfileSummary | null
  } | null>(null)

  const handleInspectUser = useCallback(
    (userId: string, summary?: UserProfileSummary | null) => {
      setInspectingUser({ id: userId, summary })
    },
    []
  )

  const [activeTab, setActiveTab] = useState<
    'all' | 'Open' | 'Escalated' | 'Approved' | 'Merged' | 'Incomplete' | 'Rejected'
  >('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [selectedSort, setSelectedSort] = useState<
    'newest' | 'oldest' | 'confidence_asc' | 'confidence_desc' | 'name_asc' | 'name_desc'
  >('newest')
  const [currentPage, setCurrentPage] = useUrlPage()
  const [pageSize, setPageSize] = usePersistedPageSize('ops:new-types')

  useEffect(() => {
    const normalized = searchQuery.trim().replace(/^#+/, '').trim()
    if (!normalized) {
      setDebouncedSearch('')
      return
    }
    const timer = window.setTimeout(() => {
      setDebouncedSearch(normalized)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [searchQuery])

  // Load Categories for filter dropdown
  useEffect(() => {
    async function loadCatalogMeta() {
      try {
        const cats = await catalogService.getCategories()
        if (Array.isArray(cats) && cats.length > 0) {
          setCategories(cats)
        }
      } catch (err) {
        console.warn('Could not load live catalog categories:', err)
      }
    }
    loadCatalogMeta()
  }, [])

  const fetchReports = useCallback(async (force = false) => {
    const cacheKey = `missing-signs:${currentPage}:${pageSize}:${activeTab}:${selectedCategory}:${debouncedSearch}:${selectedSort}`
    const cached = !force ? getListCache<{ items: MissingSignTypeReport[]; total: number }>(cacheKey) : null
    if (cached) {
      setReports(cached.items)
      setTotalCount(cached.total)
      setIsLoading(false)
    } else {
      setIsLoading(true)
    }
    try {
      let statusQuery: string | undefined = undefined
      if (activeTab === 'Open') statusQuery = 'PENDING'
      else if (activeTab === 'Escalated') statusQuery = 'ESCALATED_ADMIN'
      else if (activeTab === 'Approved') statusQuery = 'APPROVED'
      else if (activeTab === 'Merged') statusQuery = 'MERGED'
      else if (activeTab === 'Incomplete') statusQuery = 'INCOMPLETE'
      else if (activeTab === 'Rejected') statusQuery = 'REJECTED'

      let sortByParam: string | undefined = undefined
      let sortOrderParam: 'ASC' | 'DESC' | undefined = undefined
      if (selectedSort === 'newest') {
        sortByParam = 'newest'
        sortOrderParam = 'DESC'
      } else if (selectedSort === 'oldest') {
        sortByParam = 'oldest'
        sortOrderParam = 'ASC'
      } else if (selectedSort === 'name_asc') {
        sortByParam = 'a_z'
        sortOrderParam = 'ASC'
      } else if (selectedSort === 'name_desc') {
        sortByParam = 'z_a'
        sortOrderParam = 'DESC'
      }

      const hasRemoteFilter = Boolean(debouncedSearch) || selectedCategory !== 'all'
      const [response, summaryRes] = await Promise.all([
        catalogService.getMissingReports({
          page: hasRemoteFilter ? 1 : currentPage,
          pageSize: hasRemoteFilter ? 100 : pageSize,
          status: statusQuery,
          search: debouncedSearch || undefined,
          sortBy: sortByParam,
          sortOrder: sortOrderParam,
        }),
        debouncedSearch
          ? Promise.resolve(null)
          : catalogService.getMissingReports({ page: 1, pageSize: 100 }).catch(() => null),
      ])

      const hasLiveItems = response && Array.isArray(response.items) && response.items.length > 0

      if (hasLiveItems) {
        const mapped = response.items.map(mapBackendReportToMissingSign)
        const total = response.total ?? mapped.length
        setReports(mapped)
        setTotalCount(total)
        setListCache(cacheKey, { items: mapped, total })
      } else {
        setReports([])
        setTotalCount(0)
      }

      if (summaryRes && Array.isArray(summaryRes.items)) {
        const items = summaryRes.items
        setKpiCounts({
          total: summaryRes.total ?? items.length,
          pending: items.filter((i) => i.status === 'PENDING').length,
          escalated: items.filter((i) => i.status === 'ESCALATED_ADMIN' || i.status === 'IN_REVIEW').length,
          approved: items.filter((i) => i.status === 'APPROVED').length,
          merged: items.filter((i) => i.status === 'MERGED').length,
          incomplete: items.filter((i) => i.status === 'INCOMPLETE').length,
          rejected: items.filter((i) => i.status === 'REJECTED').length,
        })
      } else if (!debouncedSearch) {
        setKpiCounts({
          total: 0,
          pending: 0,
          escalated: 0,
          approved: 0,
          merged: 0,
          incomplete: 0,
          rejected: 0,
        })
      }
    } catch (err: any) {
      console.warn('Live missing sign reports fetch failed:', err)
      setReports([])
      setTotalCount(0)
      if (!debouncedSearch) {
        setKpiCounts({
          total: 0,
          pending: 0,
          escalated: 0,
          approved: 0,
          merged: 0,
          incomplete: 0,
          rejected: 0,
        })
      }
    } finally {
      setIsLoading(false)
      window.dispatchEvent(new CustomEvent('stm:refresh-badges'))
    }
  }, [currentPage, pageSize, activeTab, debouncedSearch, selectedCategory, selectedSort])

  useEffect(() => {
    fetchReports()
  }, [fetchReports])

  useEffect(() => {
    setCurrentPage(1)
  }, [activeTab, searchQuery, selectedCategory, selectedSort])

  // Status filter options
  const statusOptions: OptionItem[] = useMemo(() => [
    { value: 'all', label: isEn ? 'All Statuses' : 'Tất cả trạng thái', count: kpiCounts.total },
    { value: 'Open', label: isEn ? 'Pending Triage' : 'Chờ thẩm định', count: kpiCounts.pending },
    { value: 'Escalated', label: isEn ? 'Escalated to Admin' : 'Chờ Admin duyệt', count: kpiCounts.escalated },
    { value: 'Approved', label: isEn ? 'Approved' : 'Đã phê duyệt', count: kpiCounts.approved },
    { value: 'Merged', label: isEn ? 'Merged into Catalog' : 'Đã gộp Catalog', count: kpiCounts.merged },
    { value: 'Incomplete', label: isEn ? 'Needs Info' : 'Cần bổ sung', count: kpiCounts.incomplete },
    { value: 'Rejected', label: isEn ? 'Rejected' : 'Đã từ chối', count: kpiCounts.rejected },
  ], [isEn, kpiCounts])

  // Category filter options - clean mock data and sort by standard hierarchy
  const categoryOptions: OptionItem[] = useMemo(() => {
    const base: OptionItem[] = [{ value: 'all', label: t('missing_signs.cat_all', isEn ? 'All Categories' : 'Tất cả nhóm') }]
    if (categories.length > 0) {
      // Filter out test/mock categories like "Mock Traffic Signs"
      const cleanCategories = categories.filter(
        (c) =>
          !c.nameVi?.toLowerCase().includes('mock') &&
          !c.nameEn?.toLowerCase().includes('mock') &&
          !c.code?.toLowerCase().includes('mock')
      )

      // Sort by sortOrder if available
      cleanCategories.sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99))

      cleanCategories.forEach((c) => {
        base.push({ value: `cat_${c.id}`, label: isEn ? (c.nameEn || c.nameVi) : c.nameVi })
      })
    } else {
      base.push(
        { value: 'prohibitory', label: isEn ? 'Prohibitory signs' : 'Biển báo cấm' },
        { value: 'warning', label: isEn ? 'Warning signs' : 'Biển cảnh báo' },
        { value: 'mandatory', label: isEn ? 'Mandatory signs' : 'Biển hiệu lệnh' },
        { value: 'guide', label: isEn ? 'Information signs' : 'Biển chỉ dẫn' },
        { value: 'supplementary', label: isEn ? 'Supplementary signs' : 'Biển phụ' }
      )
    }
    return base
  }, [categories, t, isEn])

  // Sort filter options
  const sortOptions: OptionItem[] = useMemo(() => [
    { value: 'newest', label: isEn ? 'Newest first' : 'Mới nhất' },
    { value: 'oldest', label: isEn ? 'Oldest' : 'Cũ nhất' },
    { value: 'name_asc', label: isEn ? 'Sign Name: A → Z' : 'Tên biển: A → Z' },
    { value: 'name_desc', label: isEn ? 'Sign Name: Z → A' : 'Tên biển: Z → A' },
    { value: 'confidence_desc', label: isEn ? 'AI Confidence: High → Low' : 'Độ tin cậy AI: Cao → Thấp' },
    { value: 'confidence_asc', label: isEn ? 'AI Confidence: Low → High' : 'Độ tin cậy AI: Thấp → Cao' },
  ], [isEn])

  // Main reports filtering & sorting
  const normalizedSearchQuery = searchQuery.trim().replace(/^#+/, '').trim().toLowerCase()
  const cleanSearchQuery = removeAccents(normalizedSearchQuery)
  const hasLocalFilter = Boolean(normalizedSearchQuery) || selectedCategory !== 'all'

  const filteredReports = useMemo(() => {
    const list = reports.filter((r) => {
      const q = normalizedSearchQuery
      const qClean = cleanSearchQuery
      const cachedProfile = getCachedUserProfile(r.reporterId)
      const cachedName = (cachedProfile?.fullName || cachedProfile?.full_name || cachedProfile?.email || '').toLowerCase()
      const staffReviewer = (r.reviewedBy || (r as any).staff?.fullName || (r as any).staff?.email || '').toLowerCase()
      const matchesSearch =
        !q ||
        r.id.toLowerCase().includes(q) ||
        (r.candidateId && r.candidateId.toLowerCase().includes(q)) ||
        r.tempLabel.toLowerCase().includes(q) ||
        (r.clipPrompt && r.clipPrompt.toLowerCase().includes(q)) ||
        r.reporterNote.toLowerCase().includes(q) ||
        r.reportedBy.toLowerCase().includes(q) ||
        (r.reporter?.fullName && r.reporter.fullName.toLowerCase().includes(q)) ||
        (r.reporter?.email && r.reporter.email.toLowerCase().includes(q)) ||
        (cachedName && cachedName.includes(q)) ||
        (staffReviewer && staffReviewer.includes(q)) ||
        (r.roadAddress && r.roadAddress.toLowerCase().includes(q)) ||
        r.similarCatalogEntries.some((code) => code.toLowerCase().includes(q)) ||
        removeAccents(r.tempLabel).includes(qClean) ||
        removeAccents(r.reporterNote).includes(qClean) ||
        removeAccents(r.reportedBy).includes(qClean) ||
        removeAccents(r.reporter?.fullName).includes(qClean) ||
        removeAccents(cachedName).includes(qClean) ||
        removeAccents(staffReviewer).includes(qClean)

      const matchesCategory = selectedCategory === 'all' || r.category === selectedCategory

      return matchesSearch && matchesCategory
    })

    return list.sort((a, b) => {
      switch (selectedSort) {
        case 'newest': {
          const dateA = new Date(a.reportedAt || 0).getTime()
          const dateB = new Date(b.reportedAt || 0).getTime()
          return dateB - dateA
        }
        case 'oldest': {
          const dateA = new Date(a.reportedAt || 0).getTime()
          const dateB = new Date(b.reportedAt || 0).getTime()
          return dateA - dateB
        }
        case 'confidence_desc': {
          return (b.aiConfidence ?? 0) - (a.aiConfidence ?? 0)
        }
        case 'confidence_asc': {
          return (a.aiConfidence ?? 0) - (b.aiConfidence ?? 0)
        }
        case 'name_asc': {
          return a.tempLabel.localeCompare(b.tempLabel, 'vi')
        }
        case 'name_desc': {
          return b.tempLabel.localeCompare(a.tempLabel, 'vi')
        }
        default:
          return 0
      }
    })
  }, [reports, normalizedSearchQuery, cleanSearchQuery, selectedCategory, selectedSort])

  const paginatedReports = hasLocalFilter
    ? filteredReports.slice((currentPage - 1) * pageSize, currentPage * pageSize)
    : filteredReports

  return (
    <div className="p-4 sm:p-6 lg:p-8 w-full max-w-[1680px] mx-auto space-y-6">
      {/* ─── HEADER ─────────────────────────────────────────────────── */}
      <PageHeader
        title={t('missing_signs.title', 'Đề xuất biển mới')}
        actions={
          <button
            type="button"
            disabled={isLoading}
            onClick={() => fetchReports(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold text-gray-700 dark:text-gray-300 bg-white dark:bg-[#071317] border border-[#E8E4E3] dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 rounded-xl transition-all cursor-pointer disabled:opacity-50"
          >
            <ArrowsClockwise size={16} className={isLoading ? 'animate-spin' : ''} />
            <span>{isEn ? 'Refresh' : 'Làm mới'}</span>
          </button>
        }
      />

      {/* ─── DATA FILTER BAR (Clean Single-Row matching /escalations) ──── */}
      <DataFilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder={isEn ? 'Search by proposal ID, label, reporter...' : 'Tìm mã đề xuất, tên biển, người tạo...'}
        sortOptions={sortOptions.map((opt) => ({ id: opt.value, label: opt.label }))}
        selectedSort={selectedSort}
        onSelectSort={(val) => {
          setSelectedSort(val as any)
          setCurrentPage(1)
        }}
      >
        <CustomSelect
          options={categoryOptions}
          value={selectedCategory}
          onChange={setSelectedCategory}
          leftIcon={<Funnel size={14} className="text-gray-400" />}
          size="sm"
          className="w-full sm:w-48"
        />

        <CustomSelect
          options={statusOptions}
          value={activeTab}
          onChange={(val) => setActiveTab(val as any)}
          size="sm"
          className="w-full sm:w-48"
        />
      </DataFilterBar>

      {/* ─── MAIN CONTENT: TABLE VIEW ONLY (Consistent with /escalations) ── */}
      {isLoading && paginatedReports.length === 0 ? (
        <div className="py-16 px-6 text-center space-y-3 rounded-2xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0A171C] shadow-xs">
          <CircleNotch size={28} className="animate-spin text-[#007b8b] dark:text-[#00c4de] mx-auto" />
          <p className="text-xs text-neutral-500 font-medium">Đang tải danh sách báo cáo biển mới/thiếu...</p>
        </div>
      ) : (
        <div className={`transition-opacity ${isLoading ? 'opacity-60 pointer-events-none' : ''}`}>
          <MissingSignsTableView
            reports={paginatedReports}
            totalItems={hasLocalFilter ? filteredReports.length : totalCount}
            currentPage={currentPage}
            pageSize={pageSize}
            isCollapsed={isCollapsed}
            onPageChange={setCurrentPage}
            onPageSizeChange={(newSize) => {
              setPageSize(newSize)
              setCurrentPage(1)
            }}
            onSelectReport={(rep) => {
              navigate(`/new-types/${rep.id}`, {
                state: { report: rep, backTo: currentListUrl },
              })
            }}
            onInspectUser={handleInspectUser}
            hasFilter={
              activeTab !== 'all' ||
              selectedCategory !== 'all' ||
              Boolean(debouncedSearch.trim())
            }
            onResetFilter={() => {
              setSearchQuery('')
              setDebouncedSearch('')
              setActiveTab('all')
              setSelectedCategory('all')
              setCurrentPage(1)
            }}
          />
        </div>
      )}

      <UserProfileDetailModal
        userId={inspectingUser?.id || null}
        initialSummary={inspectingUser?.summary}
        isEn={isEn}
        onClose={() => setInspectingUser(null)}
      />
    </div>
  )
}
