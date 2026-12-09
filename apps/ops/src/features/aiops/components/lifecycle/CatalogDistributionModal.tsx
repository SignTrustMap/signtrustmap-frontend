import { useState, useMemo, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { ModalPortal } from '@/components/common/ModalPortal'
import { Pagination } from '@/components/common/Pagination'
import {
  AiopsService,
  type ClassDistributionResponse,
  type CatalogSignDistributionItem,
} from '@/api/services/aiops.service'

interface CatalogDistributionModalProps {
  onClose: () => void
}

const CATEGORY_LABEL_KEYS: Record<string, string> = {
  ALL: 'ops:aiops_life.cat_all',
  PROHIBITORY: 'ops:aiops_life.cat_prohibitory',
  MANDATORY: 'ops:aiops_life.cat_mandatory',
  SPEED_LIMIT: 'ops:aiops_life.cat_speed_limit',
  WARNING: 'ops:aiops_life.cat_warning',
  INFORMATION: 'ops:aiops_life.cat_information',
  TEMPORARY: 'ops:aiops_life.cat_temporary',
}

export function CatalogDistributionModal({ onClose }: CatalogDistributionModalProps) {
  const { t, i18n } = useTranslation()
  const getCategoryLabel = (cat: string): string => {
    const key = CATEGORY_LABEL_KEYS[cat]
    return key ? t(key) : cat
  }
  const [data, setData] = useState<ClassDistributionResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [onlyVerified, setOnlyVerified] = useState(false)
  const [sortDesc, setSortDesc] = useState(true)
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)

  useEffect(() => {
    setLoading(true)
    AiopsService.getClassDistribution()
      .then((res) => {
        setData(res)
        setLoading(false)
      })
      .catch((err) => {
        setError(err?.message || t('ops:aiops_life.catalog_load_error'))
        setLoading(false)
      })
  }, [t])

  const rawList: CatalogSignDistributionItem[] = useMemo(() => data?.distribution || [], [data])

  // Trích xuất danh mục động trực tiếp từ dữ liệu API trả về
  const dynamicCategories = useMemo(() => {
    const set = new Set<string>()
    rawList.forEach((item) => {
      if (item.category) set.add(item.category)
    })
    return ['ALL', ...Array.from(set)]
  }, [rawList])

  // Lọc và sắp xếp theo số mẫu verified
  const filteredList = useMemo(() => {
    const filtered = rawList.filter((item) => {
      if (selectedCategory !== 'ALL' && item.category !== selectedCategory) {
        return false
      }
      if (onlyVerified && (!item.verified_count || item.verified_count === 0)) {
        return false
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim()
        return (
          item.sign_code.toLowerCase().includes(q) ||
          item.name_vi.toLowerCase().includes(q) ||
          (item.name_en && item.name_en.toLowerCase().includes(q))
        )
      }
      return true
    })
    return [...filtered].sort((a, b) =>
      sortDesc
        ? (b.verified_count || 0) - (a.verified_count || 0)
        : (a.verified_count || 0) - (b.verified_count || 0)
    )
  }, [rawList, selectedCategory, onlyVerified, searchQuery, sortDesc])

  const maxVerifiedCount = useMemo(
    () => rawList.reduce((max, item) => Math.max(max, item.verified_count || 0), 1),
    [rawList]
  )

  // Phân trang
  const paginatedList = useMemo(() => {
    const start = (currentPage - 1) * pageSize
    return filteredList.slice(start, start + pageSize)
  }, [filteredList, currentPage, pageSize])

  const handleCategoryChange = (cat: string) => {
    setSelectedCategory(cat)
    setCurrentPage(1)
  }

  const handleSearchChange = (q: string) => {
    setSearchQuery(q)
    setCurrentPage(1)
  }

  const handleVerifiedToggle = (checked: boolean) => {
    setOnlyVerified(checked)
    setCurrentPage(1)
  }

  return (
    <ModalPortal>
      <div
        role="dialog"
        aria-modal="true"
        onClick={onClose}
        className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-5xl max-h-[85vh] flex flex-col bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-xl shadow-2xl overflow-hidden text-left my-auto animate-in zoom-in-95"
        >
          {/* Header */}
          <div className="px-5 py-3.5 border-b border-gray-200 dark:border-white/10 shrink-0 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <h3 className="text-base font-bold text-gray-900 dark:text-white truncate">
                {t('ops:aiops_life.catalog_dist_title')}
              </h3>
              {data && (
                <span className="px-2 py-0.5 rounded-md text-xs font-mono font-bold bg-[#007b8b]/10 text-[#007b8b] dark:text-[#00c4de] border border-[#007b8b]/20 shrink-0">
                  {t('ops:aiops_life.catalog_classes_with_samples', {
                    count: data.classes_with_verified_signs,
                    total: data.total_catalog_classes,
                  })}
                </span>
              )}
            </div>

            <button
              type="button"
              aria-label={t('ops:aiops_life.close')}
              onClick={onClose}
              className="w-7 h-7 shrink-0 rounded-lg text-base font-bold text-gray-400 hover:text-gray-800 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
            >
              ×
            </button>
          </div>

          {/* Filter Bar */}
          <div className="px-5 py-3 border-b border-gray-200 dark:border-white/10 shrink-0 space-y-2.5 bg-gray-50/30 dark:bg-white/[0.01]">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
              {/* Category pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto py-0.5 scrollbar-none text-xs font-mono">
                {dynamicCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleCategoryChange(cat)}
                    className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer shrink-0 ${
                      selectedCategory === cat
                        ? 'bg-[#007b8b] text-white font-bold shadow-2xs'
                        : 'bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                    }`}
                  >
                    {getCategoryLabel(cat)}
                  </button>
                ))}
              </div>

              {/* Search + Only Verified toggle */}
              <div className="flex items-center gap-3 shrink-0">
                <label className="inline-flex items-center gap-1.5 cursor-pointer select-none text-xs text-gray-700 dark:text-gray-300 whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={onlyVerified}
                    onChange={(e) => handleVerifiedToggle(e.target.checked)}
                    className="rounded border-gray-300 dark:border-gray-700 accent-[#007b8b] cursor-pointer"
                  />
                  <span>{t('ops:aiops_life.has_samples_only')}</span>
                </label>

                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  placeholder={t('ops:aiops_life.search_sign_placeholder')}
                  className="w-full sm:w-56 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-[#061115] text-xs text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:border-[#007b8b]"
                />
              </div>
            </div>
          </div>

          {/* Table Content (Sticky Header, dễ nhìn, font chữ rõ ràng) */}
          <div className="overflow-y-auto flex-1">
            {loading ? (
              <div className="p-12 text-center text-xs font-mono text-gray-400">
                {t('ops:aiops_life.catalog_loading')}
              </div>
            ) : error ? (
              <div className="m-5 p-4 rounded-lg bg-rose-500/10 border border-rose-500/25 text-xs font-mono text-rose-600 dark:text-rose-400">
                {error}
              </div>
            ) : filteredList.length === 0 ? (
              <div className="p-12 text-center text-xs text-gray-400 border border-gray-200 dark:border-white/10 rounded-lg m-5">
                {t('ops:aiops_life.catalog_empty')}
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                {/* Header dính để khi cuộn không mất tiêu đề cột */}
                <thead className="sticky top-0 bg-gray-50 dark:bg-[#061115] border-b border-gray-200 dark:border-white/10 text-[11px] text-gray-500 dark:text-gray-400 font-mono z-10 shadow-2xs">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold w-28">{t('ops:aiops_life.col_sign_code')}</th>
                    <th className="py-2.5 px-4 font-semibold">{t('ops:aiops_life.col_sign_name')}</th>
                    <th className="py-2.5 px-4 font-semibold w-32">{t('ops:aiops_life.col_category')}</th>
                    <th className="py-2.5 px-4 font-semibold text-right w-40">
                      <button
                        type="button"
                        onClick={() => {
                          setSortDesc((prev) => !prev)
                          setCurrentPage(1)
                        }}
                        className="inline-flex items-center gap-1 hover:text-gray-900 dark:hover:text-white cursor-pointer"
                      >
                        <span>{t('ops:aiops_life.col_verified_samples')}</span>
                        <span>{sortDesc ? '↓' : '↑'}</span>
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                  {paginatedList.map((item) => {
                    const count = item.verified_count || 0
                    const barPct = count > 0 ? Math.max(6, Math.round((count / maxVerifiedCount) * 100)) : 0
                    return (
                      <tr
                        key={item.class_id || item.sign_code}
                        className="hover:bg-gray-50/80 dark:hover:bg-white/[0.02] transition-colors"
                      >
                        {/* 1. Mã biển */}
                        <td className="py-2.5 px-4 font-mono font-bold text-gray-900 dark:text-white whitespace-nowrap">
                          {item.sign_code}
                        </td>

                        {/* 2. Tên biển */}
                        <td className="py-2.5 px-4 text-gray-800 dark:text-gray-200 font-medium">
                          {i18n.language?.startsWith('en')
                            ? item.name_en || item.name_vi || '-'
                            : item.name_vi || item.name_en || '-'}
                        </td>

                        {/* 3. Danh mục */}
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-300">
                            {getCategoryLabel(item.category)}
                          </span>
                        </td>

                        {/* 4. Số mẫu verified */}
                        <td className="py-2.5 px-4 font-mono whitespace-nowrap">
                          <div className="flex items-center justify-end gap-2.5">
                            {count > 0 ? (
                              <>
                                <div className="w-16 h-1.5 rounded-full bg-gray-100 dark:bg-white/10 overflow-hidden hidden sm:block">
                                  <div
                                    style={{ width: `${barPct}%` }}
                                    className="h-full rounded-full bg-emerald-500"
                                  />
                                </div>
                                <span className="font-bold text-emerald-600 dark:text-emerald-400 w-8 text-right">
                                  {count}
                                </span>
                              </>
                            ) : (
                              <span className="text-gray-400 w-8 text-right">0</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* Footer phân trang Catalog */}
          <div className="px-5 py-2.5 bg-gray-50/50 dark:bg-white/[0.02] border-t border-gray-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
            <div className="flex-1 min-w-0">
              {filteredList.length > 0 && (
                <Pagination
                  currentPage={currentPage}
                  totalItems={filteredList.length}
                  pageSize={pageSize}
                  onPageChange={setCurrentPage}
                  onPageSizeChange={(sz) => {
                    setPageSize(sz)
                    setCurrentPage(1)
                  }}
                  pageSizeOptions={[15, 25, 50, 100]}
                  itemLabel={t('ops:aiops_life.item_label_sign')}
                />
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 text-xs font-bold font-mono border border-gray-200 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/5 text-gray-700 dark:text-gray-300 rounded-lg transition-colors cursor-pointer shrink-0 self-end sm:self-center"
            >
              {t('ops:aiops_life.close')}
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  )
}
