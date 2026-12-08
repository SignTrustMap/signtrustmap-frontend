import { useState, useMemo, useCallback, useEffect } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import {
  WarningCircle,
  ArrowClockwise,
  CircleNotch,
} from '@phosphor-icons/react'
import { useTheme } from '@/context/ThemeContext'
import { useTranslation } from 'react-i18next'
import {
  catalogService,
  type BackendCatalogSignType,
  type BackendSignCategory,
} from '@/api/services/catalog.service'
import { DataFilterBar } from '@/components/common/DataFilterBar'
import { Pagination } from '@/components/common/Pagination'
import { PageHeader } from '@/components/common/PageHeader'
import { CatalogGridView } from './components/CatalogGridView'
import { resolveImageUrl } from '@/features/product/utils/signUrlHelpers'

const PAGE_SIZE_OPTIONS = [6, 12, 24]
const CATALOG_RETURN_STORAGE_KEY = 'stm_web_catalog_return'

function parsePositiveInt(raw: string | null, fallback: number): number {
  if (!raw) return fallback
  const n = Number(raw)
  return Number.isInteger(n) && n >= 1 ? n : fallback
}

function parsePageSize(raw: string | null): number {
  const n = parsePositiveInt(raw, 6)
  return PAGE_SIZE_OPTIONS.includes(n) ? n : 6
}

/**
 * Resolves visual badge styling for standard category codes.
 */
import { getCategoryBadgeMeta } from './categoryMeta'

function getSignDetailPath(sign: BackendCatalogSignType): string {
  if (sign.id) return `/catalog/${sign.id}`
  return `/catalog/${encodeURIComponent(sign.signCode)}`
}

/**
 * Public Traffic Sign Reference Catalog Page (Web Portal).
 * Syncs search, category, sort, and pagination state to URL query parameters.
 */
export default function CatalogPage() {
  const { isDark } = useTheme()
  const { t, i18n } = useTranslation('common')
  const isEnglish = i18n.language.startsWith('en')

  const [searchParams, setSearchParams] = useSearchParams()
  const location = useLocation()

  const selectedCategory = searchParams.get('category') || 'all'
  const debouncedSearch = (searchParams.get('q') || '').trim()
  const sortBy: 'code' | 'name' = searchParams.get('sort') === 'name' ? 'name' : 'code'
  const currentPage = parsePositiveInt(searchParams.get('page'), 1)
  const pageSize = parsePageSize(searchParams.get('size'))

  const [signs, setSigns] = useState<BackendCatalogSignType[]>([])
  const [categories, setCategories] = useState<BackendSignCategory[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [searchQuery, setSearchQuery] = useState(() => searchParams.get('q') || '')
  const [isDebouncing, setIsDebouncing] = useState(false)

  useEffect(() => {
    const urlQuery = searchParams.get('q') || ''
    setSearchQuery((prev) => (prev.trim() === urlQuery.trim() ? prev : urlQuery))
    setIsDebouncing(false)
  }, [searchParams])

  const currentListUrl = `${location.pathname}${location.search}`
  useEffect(() => {
    try {
      sessionStorage.setItem(CATALOG_RETURN_STORAGE_KEY, currentListUrl)
    } catch {
      // Ignore storage errors
    }
  }, [currentListUrl])

  const updateQueryParams = useCallback(
    (
      updates: {
        q?: string
        category?: string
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

          if (updates.sort !== undefined) {
            if (updates.sort !== 'code') next.set('sort', updates.sort)
            else next.delete('sort')
          }

          if (updates.page !== undefined) {
            if (updates.page > 1) next.set('page', String(updates.page))
            else next.delete('page')
          }

          if (updates.size !== undefined) {
            if (updates.size !== 6 && PAGE_SIZE_OPTIONS.includes(updates.size)) {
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

  const fetchCatalogData = useCallback(() => {
    setIsLoading(true)
    setErrorMsg(null)

    Promise.all([
      catalogService.getCategories(),
      catalogService.getAllSignTypes(),
    ])
      .then(([cats, signsRes]) => {
        setCategories(cats || [])
        const rawItems = signsRes?.items || []
        const normalized = rawItems.map((s) => ({
          ...s,
          representativeImageKey: resolveImageUrl(s.representativeImageKey, s.signCode),
        }))
        setSigns(normalized)
      })
      .catch((err: any) => {
        console.error('[CatalogPage] Failed to fetch catalog data:', err)
        setErrorMsg(err?.message || 'Failed to load catalog data')
        setSigns([])
        setCategories([])
      })
      .finally(() => {
        setIsLoading(false)
      })
  }, [])

  useEffect(() => {
    fetchCatalogData()
  }, [fetchCatalogData])

  const getSignPrimaryName = useCallback(
    (sign: BackendCatalogSignType): string => {
      if (isEnglish) return sign.nameEn || sign.nameVi
      return sign.nameVi || sign.nameEn
    },
    [isEnglish]
  )

  const getSignSecondaryName = useCallback(
    (sign: BackendCatalogSignType): string => {
      if (isEnglish) return sign.nameVi || ''
      return sign.nameEn || ''
    },
    [isEnglish]
  )

  const filterCategories = useMemo(() => {
    const list = [
      {
        id: 'all',
        label: t('catalog.categories.all'),
        count: signs.length,
      },
    ]

    for (const cat of categories) {
      list.push({
        id: String(cat.id),
        label: isEnglish ? cat.nameEn : cat.nameVi,
        count: signs.filter((s) => s.categoryId === cat.id).length,
      })
    }

    return list
  }, [categories, signs, isEnglish, t])

  const filteredSigns = useMemo(() => {
    const q = debouncedSearch.toLowerCase().trim()
    const list = signs.filter((sign) => {
      const matchesCategory =
        selectedCategory === 'all' || sign.categoryId === Number(selectedCategory)

      const matchesQuery =
        !q ||
        sign.signCode.toLowerCase().includes(q) ||
        (sign.nameVi && sign.nameVi.toLowerCase().includes(q)) ||
        (sign.nameEn && sign.nameEn.toLowerCase().includes(q)) ||
        (sign.description && sign.description.toLowerCase().includes(q))

      return matchesCategory && matchesQuery
    })

    return list.sort((a, b) => {
      if (sortBy === 'name') {
        return getSignPrimaryName(a).localeCompare(getSignPrimaryName(b))
      }
      return a.signCode.localeCompare(b.signCode, undefined, { numeric: true, sensitivity: 'base' })
    })
  }, [signs, selectedCategory, debouncedSearch, sortBy, getSignPrimaryName])

  const effectivePage = useMemo(() => {
    const totalPages = Math.max(1, Math.ceil(filteredSigns.length / pageSize))
    return Math.min(currentPage, totalPages)
  }, [currentPage, filteredSigns.length, pageSize])

  const paginatedSigns = useMemo(() => {
    const start = (effectivePage - 1) * pageSize
    return filteredSigns.slice(start, start + pageSize)
  }, [filteredSigns, effectivePage, pageSize])

  return (
    <div
      className={`w-full min-h-[calc(100vh-80px)] py-6 sm:py-8 transition-colors ${
        isDark ? 'bg-[#030708] text-gray-100' : 'bg-[#F8F7F7] text-gray-900'
      }`}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6">
        <PageHeader
          title={t('catalog.title')}
          actions={
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={isLoading}
                onClick={fetchCatalogData}
                className="h-10 w-10 flex items-center justify-center border border-neutral-200 dark:border-white/15 bg-white dark:bg-white/5 hover:bg-neutral-50 dark:hover:bg-white/10 text-neutral-700 dark:text-neutral-200 rounded-xl transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                title={isEnglish ? 'Refresh catalog' : 'Làm mới danh mục'}
              >
                <ArrowClockwise size={16} weight="bold" className={isLoading ? 'animate-spin' : ''} />
              </button>

              <div
                className={`h-10 flex items-center gap-2 px-3.5 rounded-xl border text-xs shadow-xs transition-colors ${
                  isDark
                    ? 'bg-[#0A171C] border-white/10 text-gray-200'
                    : 'bg-white border-[#E8E4E3] text-gray-700'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                <span className="font-bold text-gray-900 dark:text-white font-mono">
                  {filteredSigns.length === signs.length
                    ? signs.length
                    : `${filteredSigns.length} / ${signs.length}`}
                </span>
                <span className="text-gray-500 dark:text-gray-400 font-medium">
                  {t('catalog.sign_types_unit')}
                </span>
              </div>
            </div>
          }
        />

        <DataFilterBar
          searchQuery={searchQuery}
          onSearchChange={(q) => setSearchQuery(q)}
          searchPlaceholder={t('catalog.search_placeholder')}
          categoryFilterMode="select"
          categorySelectLabel={t('catalog.filter_category_label', 'Phân loại')}
          categories={filterCategories.map((c) => ({
            id: c.id,
            label: c.label,
            count: c.count,
          }))}
          selectedCategory={selectedCategory}
          onSelectCategory={(catId) => {
            updateQueryParams({ category: catId, page: 1 })
          }}
          sortOptions={[
            { id: 'code', label: t('catalog.sort_code') },
            { id: 'name', label: t('catalog.sort_name') },
          ]}
          selectedSort={sortBy}
          onSelectSort={(val) => {
            updateQueryParams({ sort: val as 'code' | 'name', page: 1 })
          }}
        />

        {isLoading ? (
          <div className="py-16 px-6 text-center space-y-3 rounded-2xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0A171C] shadow-xs">
            <CircleNotch size={28} className="animate-spin text-[#007b8b] dark:text-[#00c4de] mx-auto" />
            <p className="text-xs text-neutral-500 font-medium">
              {isEnglish ? 'Loading traffic sign catalog...' : 'Đang tải danh mục biển báo QCVN 41:2019...'}
            </p>
          </div>
        ) : errorMsg ? (
          <div
            className={`py-12 px-6 text-center space-y-3 rounded-2xl border ${
              isDark
                ? 'bg-red-500/10 border-red-500/30 text-white'
                : 'bg-red-50 border-red-200 text-gray-900'
            }`}
          >
            <div className="w-14 h-14 rounded-full bg-red-100 dark:bg-red-500/20 flex items-center justify-center mx-auto text-red-600 dark:text-red-400">
              <WarningCircle size={32} weight="bold" />
            </div>
            <h3 className="text-base font-extrabold">{t('catalog.load_error_title')}</h3>
            <p className="text-xs text-gray-600 dark:text-gray-400 max-w-md mx-auto leading-relaxed">
              {errorMsg}
            </p>
            <button
              type="button"
              onClick={fetchCatalogData}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold bg-[#007b8b] text-white dark:bg-[#00c4de] dark:text-black hover:opacity-90 transition-opacity cursor-pointer shadow-md mt-2"
            >
              <ArrowClockwise size={15} weight="bold" />
              <span>{t('catalog.retry')}</span>
            </button>
          </div>
        ) : isDebouncing && filteredSigns.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-3 rounded-2xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0A171C] shadow-xs">
            <CircleNotch size={28} className="animate-spin text-[#007b8b] dark:text-[#00c4de] mx-auto" />
            <p className="text-xs text-gray-500 font-medium">{t('common.searching', 'Đang tìm kiếm biển báo...')}</p>
          </div>
        ) : filteredSigns.length === 0 ? (
          <div className="py-12 px-6 text-center rounded-2xl border border-[#E8E4E3] dark:border-white/10 bg-white dark:bg-[#0A171C] shadow-xs">
            <p className="text-sm font-medium text-gray-700 dark:text-gray-200">
              {t('catalog.no_results_title')}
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
              {t('catalog.reset_search')}
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            <CatalogGridView
              signs={paginatedSigns}
              getSignHref={getSignDetailPath}
              linkState={{ backTo: currentListUrl }}
              isDark={isDark}
              getCategoryMeta={getCategoryBadgeMeta}
              getSignPrimaryName={getSignPrimaryName}
              getSignSecondaryName={getSignSecondaryName}
            />

            <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl p-4 sm:px-6 shadow-xs">
              <Pagination
                currentPage={effectivePage}
                totalItems={filteredSigns.length}
                pageSize={pageSize}
                onPageChange={(page) => updateQueryParams({ page })}
                onPageSizeChange={(sz) => updateQueryParams({ size: sz, page: 1 })}
                pageSizeOptions={PAGE_SIZE_OPTIONS}
                itemLabel={t('catalog.unit_signs')}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
