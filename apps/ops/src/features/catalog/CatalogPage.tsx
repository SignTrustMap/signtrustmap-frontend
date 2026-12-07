import { useState, useMemo, useEffect, useCallback } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Plus,
  WarningCircle,
  ArrowsClockwise,
  CircleNotch,
} from '@phosphor-icons/react'
import { Pagination } from '@/components/common/Pagination'
import { DataFilterBar } from '@/components/common/DataFilterBar'
import CustomSelect from '@/components/common/CustomSelect'
import PageHeader from '@/components/common/PageHeader'
import { useAuth } from '@/features/auth/AuthContext'
import type { CatalogEntry } from '@/data/catalogData'
import {
  catalogService,
  type SignCategoryItem,
} from '@/api/services/catalog.service'
import { CatalogGridView } from './components/CatalogGridView'
import {
  CATALOG_RETURN_STORAGE_KEY,
  getCatalogMemoryCache,
  getCatalogSignPath,
  mapBackendSignTypeToEntry,
  setCatalogMemoryCache,
  type CategoryMeta,
} from './catalogUtils'

const PAGE_SIZE_OPTIONS = [9, 18, 45]
type CatalogStatusFilter = 'active' | 'all' | 'inactive'

function parseStatusFilter(raw: string | null): CatalogStatusFilter {
  if (raw === 'all' || raw === 'inactive') return raw
  return 'active'
}

function parsePositiveInt(raw: string | null, fallback: number): number {
  if (!raw) return fallback
  const n = Number(raw)
  return Number.isInteger(n) && n >= 1 ? n : fallback
}

function parsePageSize(raw: string | null): number {
  const n = parsePositiveInt(raw, 9)
  return PAGE_SIZE_OPTIONS.includes(n) ? n : 9
}

/**
 * Traffic Sign Catalog Management Page.
 * Syncs search, category, sort, and pagination state to URL query parameters.
 */
export default function CatalogPage() {
  const { t, i18n } = useTranslation('ops')
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'
  const isEnglish = i18n.language.startsWith('en')

  const [searchParams, setSearchParams] = useSearchParams()
  const location = useLocation()

  // URL-derived filter and pagination state so reloads and shared links stay consistent
  const selectedCategory = searchParams.get('category') || 'all'
  const statusFilter: CatalogStatusFilter = parseStatusFilter(searchParams.get('status'))
  const debouncedSearch = (searchParams.get('q') || '').trim()
  const sortBy: 'code' | 'name' = searchParams.get('sort') === 'name' ? 'name' : 'code'
  const currentPage = parsePositiveInt(searchParams.get('page'), 1)
  const pageSize = parsePageSize(searchParams.get('size'))

  const initialCache = getCatalogMemoryCache()
  const [catalog, setCatalog] = useState<CatalogEntry[]>(() => initialCache?.items || [])
  const [categories, setCategories] = useState<SignCategoryItem[]>(() => initialCache?.categories || [])
  const [isLoading, setIsLoading] = useState<boolean>(() => !initialCache)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [searchQuery, setSearchQuery] = useState(() => searchParams.get('q') || '')
  const [isDebouncing, setIsDebouncing] = useState(false)

  // Keep input synchronized if URL changes externally via browser Back/Forward or sidebar click
  useEffect(() => {
    const urlQuery = searchParams.get('q') || ''
    setSearchQuery((prev) => (prev.trim() === urlQuery.trim() ? prev : urlQuery))
    setIsDebouncing(false)
  }, [searchParams])

  // Persist current filtered list URL so detail/create pages return to exact filter state
  const currentListUrl = `${location.pathname}${location.search}`
  useEffect(() => {
    try {
      sessionStorage.setItem(CATALOG_RETURN_STORAGE_KEY, currentListUrl)
    } catch {
      // Ignore storage failures in restricted browser modes
    }
  }, [currentListUrl])

  const updateQueryParams = useCallback(
    (
      updates: {
        q?: string
        category?: string
        status?: CatalogStatusFilter
        sort?: 'code' | 'name'
        page?: number
        size?: number
      },
      options?: { replace?: boolean }
    ) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)

          if (updates.q !== undefined) {
            const trimmed = updates.q.trim()
            if (trimmed) next.set('q', trimmed)
            else next.delete('q')
          }

          if (updates.category !== undefined) {
            if (updates.category && updates.category !== 'all') next.set('category', updates.category)
            else next.delete('category')
          }

          if (updates.status !== undefined) {
            if (updates.status !== 'active') next.set('status', updates.status)
            else next.delete('status')
          }

          if (updates.sort !== undefined) {
            if (updates.sort !== 'code') next.set('sort', updates.sort)
            else next.delete('sort')
          }

          if (updates.page !== undefined) {
            if (updates.page > 1) next.set('page', String(updates.page))
            else next.delete('page')
          }

          if (updates.size !== undefined) {
            if (updates.size !== 9 && PAGE_SIZE_OPTIONS.includes(updates.size)) {
              next.set('size', String(updates.size))
            } else {
              next.delete('size')
            }
          }

          return next
        },
        { replace: options?.replace ?? false }
      )
    },
    [setSearchParams]
  )

  // Debounce typing before updating URL ?q= while preserving ?page= on initial reload
  useEffect(() => {
    const trimmed = searchQuery.trim()
    if (trimmed === debouncedSearch) {
      setIsDebouncing(false)
      return
    }

    if (!trimmed) {
      setIsDebouncing(false)
      updateQueryParams({ q: '', page: 1 }, { replace: true })
      return
    }

    setIsDebouncing(true)
    const timer = setTimeout(() => {
      setIsDebouncing(false)
      updateQueryParams({ q: trimmed, page: 1 }, { replace: true })
    }, 300)

    return () => clearTimeout(timer)
  }, [searchQuery, debouncedSearch, updateQueryParams])

  const fetchCatalogData = useCallback(async (force = false) => {
    const cached = getCatalogMemoryCache()
    if (!force && cached) {
      setCategories(cached.categories)
      setCatalog(cached.items)
      setIsLoading(false)
    } else {
      setIsLoading(true)
    }
    setErrorMsg(null)
    try {
      const [catsRes, signsRes] = await Promise.all([
        catalogService.getCategories(true),
        catalogService.getAllSignTypes(),
      ])

      const nextCategories = catsRes || []
      const rawSigns = signsRes?.items || []
      const mapped = rawSigns.map(mapBackendSignTypeToEntry)
      const nextTotal = signsRes?.total ?? mapped.length

      setCategories(nextCategories)
      setCatalog(mapped)
      setCatalogMemoryCache({
        items: mapped,
        categories: nextCategories,
        totalCount: nextTotal,
      })
    } catch (err: any) {
      console.error('[CatalogPage] Failed to fetch catalog data:', err)
      setErrorMsg(
        err?.message ||
          (isEnglish
            ? 'Unable to load traffic sign catalog from server'
            : 'Không thể tải danh mục biển báo từ máy chủ')
      )
      setCatalog([])
      setCategories([])
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchCatalogData(false)
  }, [fetchCatalogData])

  const getSignPrimaryName = useCallback(
    (sign: CatalogEntry): string => {
      if (isEnglish) return sign.nameEn || sign.nameVi || sign.name
      return sign.nameVi || sign.name
    },
    [isEnglish]
  )

  const getSignSecondaryName = useCallback(
    (sign: CatalogEntry): string => {
      if (isEnglish) return sign.nameVi || sign.name
      return sign.nameEn || sign.name
    },
    [isEnglish]
  )

  const getSignPrimaryDesc = (sign: CatalogEntry): string => {
    if (isEnglish) return sign.descriptionEn || sign.descriptionVi || sign.description
    return sign.descriptionVi || sign.description
  }

  const getShapeLabel = (shape: string): string => {
    switch (shape) {
      case 'Circle':
        return t('catalog.shape_circle')
      case 'Triangle':
        return t('catalog.shape_triangle')
      case 'Rectangle':
        return t('catalog.shape_rectangle')
      case 'Octagon':
        return t('catalog.shape_octagon')
      case 'Diamond':
        return t('catalog.shape_diamond')
      default:
        return shape
    }
  }

  const getCategoryMeta = useCallback(
    (catOrCode: string): CategoryMeta => {
      const raw = (catOrCode || '').trim()
      const upper = raw.toUpperCase()

      const foundCat = categories.find(
        (c) =>
          String(c.id) === raw ||
          c.code.toUpperCase() === upper ||
          c.nameVi.toUpperCase() === upper ||
          c.nameEn.toUpperCase() === upper
      )

      const codeToMatch = foundCat ? foundCat.code.toUpperCase() : upper

      switch (codeToMatch) {
        case 'PROHIBITORY':
        case 'PROHIBITION':
          return {
            label: isEnglish ? foundCat?.nameEn || 'Prohibitory sign' : 'Biển báo cấm',
            badgeClass:
              'bg-red-100 text-red-950 border-red-300 dark:bg-red-500/20 dark:text-red-300 dark:border-red-500/30',
            dot: 'bg-red-500',
          }
        case 'WARNING':
          return {
            label: isEnglish ? foundCat?.nameEn || 'Warning sign' : 'Biển báo nguy hiểm',
            badgeClass:
              'bg-amber-100 text-amber-950 border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/30',
            dot: 'bg-amber-500',
          }
        case 'MANDATORY':
          return {
            label: isEnglish ? foundCat?.nameEn || 'Mandatory sign' : 'Biển báo hiệu lệnh',
            badgeClass:
              'bg-teal-100 text-teal-950 border-teal-300 dark:bg-teal-500/20 dark:text-teal-300 dark:border-teal-500/30',
            dot: 'bg-teal-500',
          }
        case 'SPEED_LIMIT':
          return {
            label: isEnglish ? foundCat?.nameEn || 'Speed limit sign' : 'Biển giới hạn tốc độ',
            badgeClass:
              'bg-purple-100 text-purple-950 border-purple-300 dark:bg-purple-500/20 dark:text-purple-300 dark:border-purple-500/30',
            dot: 'bg-purple-500',
          }
        case 'INFORMATION':
        case 'GUIDE':
          return {
            label: isEnglish ? foundCat?.nameEn || 'Information sign' : 'Biển chỉ dẫn',
            badgeClass:
              'bg-cyan-100 text-cyan-950 border-cyan-300 dark:bg-cyan-500/20 dark:text-cyan-300 dark:border-cyan-500/30',
            dot: 'bg-cyan-500',
          }
        case 'TEMPORARY':
          return {
            label: isEnglish ? foundCat?.nameEn || 'Temporary/roadwork sign' : 'Biển tạm thời',
            badgeClass:
              'bg-orange-100 text-orange-950 border-orange-300 dark:bg-orange-500/20 dark:text-orange-300 dark:border-orange-500/30',
            dot: 'bg-orange-500',
          }
        case 'ADDITIONAL':
          return {
            label: isEnglish ? foundCat?.nameEn || 'Supplementary sign' : 'Biển phụ',
            badgeClass:
              'bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-500/15 dark:text-slate-300 dark:border-slate-500/30',
            dot: 'bg-slate-400',
          }
        default:
          return {
            label: foundCat
              ? isEnglish
                ? foundCat.nameEn
                : foundCat.nameVi
              : raw || (isEnglish ? 'Traffic sign' : 'Biển báo'),
            badgeClass:
              'bg-gray-200 text-gray-900 border-gray-300 dark:bg-white/10 dark:text-white dark:border-white/20',
            dot: 'bg-gray-400',
          }
      }
    },
    [categories, isEnglish]
  )

  const statusCounts = useMemo(() => {
    let active = 0
    let inactive = 0
    for (const item of catalog) {
      if (item.status === 'Active') active += 1
      else inactive += 1
    }
    return { active, inactive, all: catalog.length }
  }, [catalog])

  const filterCategories = useMemo(() => {
    const statusScoped = catalog.filter((item) => {
      if (statusFilter === 'all') return true
      return statusFilter === 'active' ? item.status === 'Active' : item.status !== 'Active'
    })

    const list = [
      {
        id: 'all',
        label: t('catalog.cat_all', 'Tất cả'),
        count: statusScoped.length,
      },
    ]

    for (const cat of categories) {
      const count = statusScoped.filter((s) => s.categoryId === cat.id).length
      if (count > 0 || selectedCategory === String(cat.id)) {
        list.push({
          id: String(cat.id),
          label: isEnglish ? cat.nameEn : cat.nameVi,
          count,
        })
      }
    }

    return list
  }, [categories, catalog, statusFilter, selectedCategory, isEnglish, t])

  const filteredCatalog = useMemo(() => {
    const q = debouncedSearch.toLowerCase().trim()
    const list = catalog.filter((item) => {
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' ? item.status === 'Active' : item.status !== 'Active')

      const matchesCategory =
        selectedCategory === 'all' ||
        (item.categoryId !== undefined
          ? item.categoryId === Number(selectedCategory)
          : String(item.category).toLowerCase() === selectedCategory.toLowerCase())

      const matchesQuery =
        !q ||
        item.code?.toLowerCase().includes(q) ||
        item.nameVi?.toLowerCase().includes(q) ||
        item.nameEn?.toLowerCase().includes(q) ||
        item.name?.toLowerCase().includes(q) ||
        item.descriptionVi?.toLowerCase().includes(q) ||
        item.descriptionEn?.toLowerCase().includes(q) ||
        item.description?.toLowerCase().includes(q) ||
        item.aiPrompt?.toLowerCase().includes(q) ||
        item.osmMapping?.toLowerCase().includes(q)

      return matchesStatus && matchesCategory && matchesQuery
    })

    return list.sort((a, b) => {
      if (sortBy === 'name') {
        return getSignPrimaryName(a).localeCompare(getSignPrimaryName(b))
      }
      return a.code.localeCompare(b.code, undefined, { numeric: true, sensitivity: 'base' })
    })
  }, [catalog, statusFilter, selectedCategory, debouncedSearch, sortBy, getSignPrimaryName])

  const effectivePage = useMemo(() => {
    const totalPages = Math.max(1, Math.ceil(filteredCatalog.length / pageSize))
    return Math.min(currentPage, totalPages)
  }, [currentPage, filteredCatalog.length, pageSize])

  const paginatedCatalog = useMemo(() => {
    const start = (effectivePage - 1) * pageSize
    return filteredCatalog.slice(start, start + pageSize)
  }, [filteredCatalog, effectivePage, pageSize])

  const renderColorPill = (color: string) => {
    switch (color) {
      case 'Red-White':
        return (
          <>
            <span className="w-2.5 h-2.5 rounded-full bg-red-600 border border-black/20 dark:border-white/20 shrink-0" />
            <span className="w-2.5 h-2.5 rounded-full bg-white border border-gray-400 shrink-0" />
            <span>{t('catalog.colors_red_white')}</span>
          </>
        )
      case 'Yellow-Black':
        return (
          <>
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 border border-black/20 shrink-0" />
            <span className="w-2.5 h-2.5 rounded-full bg-zinc-900 border border-gray-600 shrink-0" />
            <span>{t('catalog.colors_yellow_black')}</span>
          </>
        )
      case 'Blue-White':
        return (
          <>
            <span className="w-2.5 h-2.5 rounded-full bg-blue-600 border border-black/20 shrink-0" />
            <span className="w-2.5 h-2.5 rounded-full bg-white border border-gray-400 shrink-0" />
            <span>{t('catalog.colors_blue_white')}</span>
          </>
        )
      case 'Green-White':
        return (
          <>
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 border border-black/20 shrink-0" />
            <span className="w-2.5 h-2.5 rounded-full bg-white border border-gray-400 shrink-0" />
            <span>{t('catalog.colors_green_white')}</span>
          </>
        )
      case 'Black-White':
        return (
          <>
            <span className="w-2.5 h-2.5 rounded-full bg-zinc-900 border border-gray-600 shrink-0" />
            <span className="w-2.5 h-2.5 rounded-full bg-white border border-gray-400 shrink-0" />
            <span>{t('catalog.colors_black_white')}</span>
          </>
        )
      default:
        return <span>{color}</span>
    }
  }

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-6 w-full text-left">
      <PageHeader
        title={t('catalog.title')}
        actions={
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={isLoading}
              onClick={() => fetchCatalogData(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold text-gray-700 dark:text-gray-300 bg-white dark:bg-[#071317] border border-[#E8E4E3] dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 rounded-xl transition-all cursor-pointer disabled:opacity-50"
            >
              <ArrowsClockwise size={16} className={isLoading ? 'animate-spin' : ''} />
              <span>{t('common.refresh', 'Làm mới')}</span>
            </button>

            {isAdmin && (
              <Link
                to="/catalog/new"
                state={{ backTo: currentListUrl }}
                className="h-10 inline-flex items-center gap-2 px-4 rounded-xl text-xs sm:text-sm font-bold bg-[#007b8b] hover:bg-[#00606d] text-white shadow-xs transition-all cursor-pointer active:scale-95 shrink-0"
              >
                <Plus size={16} weight="bold" />
                <span>{t('catalog.btn_add_sign', 'Thêm biển mới')}</span>
              </Link>
            )}
          </div>
        }
      />

      <DataFilterBar
        searchQuery={searchQuery}
        onSearchChange={(val) => {
          setSearchQuery(val)
        }}
        searchPlaceholder={t('catalog.search_placeholder', 'Tìm theo mã hiệu hoặc tên biển...')}
        categoryFilterMode="select"
        categorySelectLabel={t('catalog.filter_category_label', 'Phân loại')}
        categories={filterCategories.map((cat) => ({
          id: cat.id,
          label: cat.label,
          count: cat.count,
        }))}
        selectedCategory={selectedCategory}
        onSelectCategory={(id) => {
          updateQueryParams({ category: id, page: 1 })
        }}
        sortOptions={[
          { id: 'code', label: t('catalog.sort_code', 'Mã biển') },
          { id: 'name', label: t('catalog.sort_name', 'Tên biển') },
        ]}
        selectedSort={sortBy}
        onSelectSort={(val) => {
          updateQueryParams({ sort: val as 'code' | 'name', page: 1 })
        }}
      >
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <span className="text-xs text-gray-500 dark:text-gray-400 shrink-0 whitespace-nowrap">
            {t('catalog.filter_status_label', 'Trạng thái')}:
          </span>
          <CustomSelect
            size="sm"
            value={statusFilter}
            onChange={(val) => {
              updateQueryParams({ status: val as CatalogStatusFilter, page: 1 })
            }}
            options={[
              ...(statusCounts.active > 0 || statusFilter === 'active'
                ? [{ value: 'active', label: t('catalog.status_active', 'Hoạt động'), count: statusCounts.active }]
                : []),
              ...(statusCounts.inactive > 0 || statusFilter === 'inactive'
                ? [{ value: 'inactive', label: t('catalog.status_inactive', 'Không hoạt động'), count: statusCounts.inactive }]
                : []),
              { value: 'all', label: t('catalog.status_all', 'Tất cả'), count: statusCounts.all },
            ]}
            className="w-40 sm:w-44 min-w-0"
          />
        </div>
      </DataFilterBar>

      {isLoading ? (
        <div className="py-16 px-6 text-center space-y-3 rounded-2xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0A171C] shadow-xs">
          <CircleNotch size={28} className="animate-spin text-[#007b8b] dark:text-[#00c4de] mx-auto" />
          <p className="text-xs text-neutral-500 font-medium">
            {isEnglish ? 'Loading QCVN 41:2019 traffic sign catalog...' : 'Đang tải danh mục biển báo QCVN 41:2019...'}
          </p>
        </div>
      ) : errorMsg ? (
        <div className="py-12 px-6 text-center space-y-3 rounded-2xl border bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/30 text-gray-900 dark:text-white">
          <div className="w-14 h-14 rounded-full bg-red-100 dark:bg-red-500/20 flex items-center justify-center mx-auto text-red-600 dark:text-red-400">
            <WarningCircle size={32} weight="bold" />
          </div>
          <h3 className="text-base font-extrabold">{t('catalog.load_error_title', 'Lỗi tải danh mục biển báo')}</h3>
          <p className="text-xs text-gray-600 dark:text-gray-400 max-w-md mx-auto leading-relaxed">
            {errorMsg}
          </p>
          <button
            type="button"
            onClick={() => fetchCatalogData(true)}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold bg-[#007b8b] text-white dark:bg-[#00c4de] dark:text-black hover:opacity-90 transition-opacity cursor-pointer shadow-md mt-2"
          >
            <ArrowsClockwise size={15} weight="bold" />
            <span>{t('catalog.retry', 'Thử lại')}</span>
          </button>
        </div>
      ) : isDebouncing && filteredCatalog.length === 0 ? (
        <div className="py-16 px-6 text-center space-y-3 rounded-2xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0A171C] shadow-xs">
          <CircleNotch size={28} className="animate-spin text-[#007b8b] dark:text-[#00c4de] mx-auto" />
          <p className="text-xs text-neutral-500 font-medium">
            {isEnglish ? 'Searching traffic signs...' : 'Đang tìm kiếm biển báo...'}
          </p>
        </div>
      ) : filteredCatalog.length === 0 ? (
        <div className="py-12 px-6 text-center rounded-2xl border border-[#E8E4E3] dark:border-white/10 bg-white dark:bg-[#0A171C] shadow-xs">
          <p className="text-sm font-medium text-gray-700 dark:text-gray-200">
            {t('catalog.no_results_title', 'Không tìm thấy biển báo phù hợp')}
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('')
              setIsDebouncing(false)
              setSearchParams({}, { replace: false })
            }}
            className="mt-3 px-4 py-2 rounded-xl text-xs font-semibold border border-[#E8E4E3] dark:border-white/15 text-[#007b8b] dark:text-[#00c4de] hover:bg-[#007b8b]/5 dark:hover:bg-[#00c4de]/10 transition-colors cursor-pointer"
          >
            {t('catalog.reset_search', 'Xóa bộ lọc')}
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          <CatalogGridView
            signs={paginatedCatalog}
            getSignHref={getCatalogSignPath}
            linkState={{ backTo: currentListUrl }}
            getCategoryMeta={getCategoryMeta}
            getSignPrimaryName={getSignPrimaryName}
            getSignSecondaryName={getSignSecondaryName}
            getSignPrimaryDesc={getSignPrimaryDesc}
            getShapeLabel={getShapeLabel}
            renderColorPill={renderColorPill}
          />

          <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl p-4 sm:px-6 shadow-xs">
            <Pagination
              currentPage={effectivePage}
              totalItems={filteredCatalog.length}
              pageSize={pageSize}
              onPageChange={(page) => updateQueryParams({ page })}
              onPageSizeChange={(sz) => updateQueryParams({ size: sz, page: 1 })}
              pageSizeOptions={PAGE_SIZE_OPTIONS}
              itemLabel={t('catalog.unit_signs', 'biển')}
            />
          </div>
        </div>
      )}
    </div>
  )
}
