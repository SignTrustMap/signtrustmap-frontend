import { useState, useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { ModalPortal } from '@/components/common/ModalPortal'
import { CustomSelect } from '@/components/common/CustomSelect'
import { TrafficSignGraphic } from './TrafficSignGraphic'
import {
  MagnifyingGlass,
  CircleNotch,
  Check,
  X,
} from '@phosphor-icons/react'
import {
  catalogService,
  type CatalogSignTypeItem,
  type SignCategoryItem,
} from '@/api/services/catalog.service'
import type { AvailableSignOption, MissingSignTypeReport } from '@/data'

export interface MissingSignMergeModalProps {
  isOpen: boolean
  selectedReport: MissingSignTypeReport | null
  pickerMode?: boolean
  multiSelect?: boolean
  initialSelectedIds?: number[]
  confirmLabel?: string
  selectedCatalogCode?: string
  initialNote?: string
  onClose: () => void
  onSelectCatalogCode?: (code: string, signTypeId?: number) => void
  onConfirmMultiple?: (items: CatalogSignTypeItem[]) => void
  onSubmit?: (overrideCode?: string, overrideSignTypeId?: number, note?: string) => Promise<void> | void
  // Optional backward compatibility props
  catalogSearch?: string
  filteredCatalogSigns?: AvailableSignOption[]
  onCatalogSearchChange?: (query: string) => void
}

export function MissingSignMergeModal({
  isOpen,
  selectedReport,
  pickerMode = false,
  multiSelect = false,
  initialSelectedIds,
  confirmLabel,
  initialNote = '',
  onClose,
  onSelectCatalogCode,
  onConfirmMultiple,
  onSubmit,
}: MissingSignMergeModalProps) {
  const { t, i18n } = useTranslation('ops')
  const isEn = i18n.language?.startsWith('en')

  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [isDebouncing, setIsDebouncing] = useState(false)
  const [selectedCatId, setSelectedCatId] = useState<number | 'all'>('all')
  const [statusFilter, setStatusFilter] = useState<'active' | 'inactive' | 'all'>('active')
  const [sortBy, setSortBy] = useState<'code' | 'name'>('code')
  const [note, setNote] = useState(initialNote)
  const [selectedSign, setSelectedSign] = useState<CatalogSignTypeItem | null>(null)
  const [selectedIds, setSelectedIds] = useState<number[]>(initialSelectedIds || [])
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (isOpen && multiSelect) {
      setSelectedIds(initialSelectedIds || [])
    }
  }, [isOpen, multiSelect, initialSelectedIds])

  useEffect(() => {
    const trimmed = search.trim()
    if (!trimmed) {
      setDebouncedSearch('')
      setIsDebouncing(false)
      return
    }
    setIsDebouncing(true)
    const timer = setTimeout(() => {
      setDebouncedSearch(trimmed)
      setIsDebouncing(false)
    }, 300)
    return () => clearTimeout(timer)
  }, [search])

  useEffect(() => {
    if (isOpen) {
      setNote(initialNote || '')
      setSelectedSign(null)
      setStatusFilter('active')
      setSortBy('code')
      setSelectedCatId('all')
      setIsSubmitting(false)
    }
  }, [isOpen, initialNote, selectedReport?.id])

  // Live Catalog State from Backend API (100% Real API, zero mock data)
  const [signTypes, setSignTypes] = useState<CatalogSignTypeItem[]>([])
  const [categories, setCategories] = useState<SignCategoryItem[]>([])
  const [isLoading, setIsLoading] = useState(false)

  // Always fetch fresh categories and sign types from NestJS Backend API when modal opens
  useEffect(() => {
    if (!isOpen) return

    let active = true
    if (signTypes.length === 0) {
      setIsLoading(true)
    }

    Promise.all([
      catalogService.getCategories(true).catch(() => []),
      catalogService.getAllSignTypes().catch(() => ({ items: [], total: 0 })),
    ])
      .then(([cats, signsRes]) => {
        if (!active) return

        if (Array.isArray(cats) && cats.length > 0) {
          setCategories(cats)
        }

        if (signsRes?.items && Array.isArray(signsRes.items)) {
          setSignTypes(signsRes.items)
        }
      })
      .catch((err) => {
        console.error('[MissingSignMergeModal] Failed to load catalog from backend API:', err)
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [isOpen])

  const statusCounts = useMemo(() => {
    let active = 0
    let inactive = 0
    for (const s of signTypes) {
      if (s.isActive === false) inactive += 1
      else active += 1
    }
    return { active, inactive, all: signTypes.length }
  }, [signTypes])

  // Category dropdown options
  const categoryOptions = useMemo(() => {
    const statusScoped = signTypes.filter((s) => {
      if (statusFilter === 'active') return s.isActive !== false
      if (statusFilter === 'inactive') return s.isActive === false
      return true
    })

    const allOption = {
      value: 'all',
      label: t('catalog.cat_all', isEn ? 'All Categories' : 'Tất cả'),
      count: statusScoped.length,
    }

    const catOptions = categories
      .map((cat) => {
        const catCount = statusScoped.filter(
          (s) => s.categoryId === cat.id || s.category?.id === cat.id
        ).length

        return {
          id: cat.id,
          value: String(cat.id),
          label: isEn ? cat.nameEn || cat.nameVi : cat.nameVi,
          count: catCount,
        }
      })
      .filter((cat) => cat.count > 0 || selectedCatId === cat.id)
      .map(({ value, label, count }) => ({ value, label, count }))

    return [allOption, ...catOptions]
  }, [categories, signTypes, statusFilter, selectedCatId, isEn, t])

  // Filtered & sorted signs
  const filteredSigns = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase()

    const list = signTypes.filter((sign) => {
      if (statusFilter === 'active' && sign.isActive === false) return false
      if (statusFilter === 'inactive' && sign.isActive !== false) return false

      if (selectedCatId !== 'all') {
        const matchesCat =
          sign.categoryId === selectedCatId ||
          sign.category?.id === selectedCatId
        if (!matchesCat) return false
      }

      if (!q) return true

      const matchCode = sign.signCode.toLowerCase().includes(q)
      const matchNameVi = sign.nameVi.toLowerCase().includes(q)
      const matchNameEn = (sign.nameEn || '').toLowerCase().includes(q)
      const matchDesc = (sign.description || '').toLowerCase().includes(q)
      const matchPrompt = (sign.aiLabelPrompt || '').toLowerCase().includes(q)
      const matchOsm = (sign.osmMapping || '').toLowerCase().includes(q)

      return matchCode || matchNameVi || matchNameEn || matchDesc || matchPrompt || matchOsm
    })

    return [...list].sort((a, b) => {
      if (sortBy === 'name') {
        const nameA = isEn ? a.nameEn || a.nameVi : a.nameVi || a.nameEn
        const nameB = isEn ? b.nameEn || b.nameVi : b.nameVi || b.nameEn
        return nameA.localeCompare(nameB)
      }
      return a.signCode.localeCompare(b.signCode, undefined, { numeric: true, sensitivity: 'base' })
    })
  }, [signTypes, statusFilter, selectedCatId, debouncedSearch, sortBy, isEn])

  const handleSelectSign = (sign: CatalogSignTypeItem) => {
    if (multiSelect) {
      setSelectedIds((prev) =>
        prev.includes(sign.id) ? prev.filter((id) => id !== sign.id) : [...prev, sign.id]
      )
      return
    }
    const next = selectedSign?.id === sign.id ? null : sign
    setSelectedSign(next)
    if (next) {
      onSelectCatalogCode?.(next.signCode, next.id)
    }
  }

  const handleConfirmMerge = async () => {
    if (isSubmitting) return
    if (multiSelect) {
      if (selectedIds.length === 0) return
      const chosen = signTypes.filter((s) => selectedIds.includes(s.id))
      onConfirmMultiple?.(chosen)
      onClose()
      return
    }
    if (!selectedSign) return
    if (pickerMode) {
      onSelectCatalogCode?.(selectedSign.signCode, selectedSign.id)
      onClose()
      return
    }
    setIsSubmitting(true)
    try {
      await onSubmit?.(selectedSign.signCode, selectedSign.id, note.trim())
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!isOpen || (!pickerMode && !selectedReport)) return null

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs"
        onClick={onClose}
      >
        <div
          className="bg-white dark:bg-[#071317] border border-gray-200 dark:border-white/10 rounded-2xl shadow-2xl max-w-4xl w-full h-[84vh] max-h-[88vh] flex flex-col overflow-hidden text-gray-800 dark:text-gray-200"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="px-5 py-4 sm:px-6 border-b border-gray-200 dark:border-white/10 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5 flex-wrap min-w-0">
              <h3 className="font-extrabold text-base sm:text-lg text-gray-900 dark:text-white">
                {isEn ? 'Select Sign Type' : 'Chọn đúng loại biển từ Danh mục'}
              </h3>
              <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                {signTypes.length} {isEn ? 'signs' : 'biển báo'}
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-xl border border-gray-200 dark:border-white/10 flex items-center justify-center text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/5 transition-colors cursor-pointer shrink-0"
            >
              <X size={18} weight="bold" />
            </button>
          </div>

          {/* Search & Filter Toolbar */}
          <div className="p-3.5 sm:p-4 border-b border-gray-200 dark:border-white/10 bg-gray-50/70 dark:bg-black/30 shrink-0 relative z-20">
            <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5">
              <div className="relative flex-1 min-w-0">
                <MagnifyingGlass
                  size={18}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t(
                    'catalog.search_placeholder',
                    isEn ? 'Search by code or sign name...' : 'Tìm theo mã hiệu hoặc tên biển...'
                  )}
                  className="w-full pl-10 pr-9 py-2 text-xs sm:text-sm font-medium rounded-xl border bg-white dark:bg-black/50 border-gray-300 dark:border-white/15 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500 outline-none focus:border-[#007b8b] dark:focus:border-[#00c4de] focus:ring-2 focus:ring-[#007b8b]/20 dark:focus:ring-[#00c4de]/20 transition-all"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-400 hover:text-gray-600 dark:hover:text-white p-1 rounded-md cursor-pointer transition-colors"
                  >
                    ✕
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap shrink-0">
                <CustomSelect
                  direction="down"
                  align="right"
                  size="sm"
                  value={String(selectedCatId)}
                  onChange={(val) => setSelectedCatId(val === 'all' ? 'all' : Number(val))}
                  options={categoryOptions}
                  className="w-full sm:w-44 shrink-0"
                />

                <CustomSelect
                  direction="down"
                  align="right"
                  size="sm"
                  value={statusFilter}
                  onChange={(val) => setStatusFilter(val as 'active' | 'inactive' | 'all')}
                  options={[
                    ...(statusCounts.active > 0 || statusFilter === 'active'
                      ? [{ value: 'active', label: t('catalog.status_active', isEn ? 'Active' : 'Hoạt động'), count: statusCounts.active }]
                      : []),
                    ...(statusCounts.inactive > 0 || statusFilter === 'inactive'
                      ? [{ value: 'inactive', label: t('catalog.status_inactive', isEn ? 'Inactive' : 'Không hoạt động'), count: statusCounts.inactive }]
                      : []),
                    { value: 'all', label: t('catalog.status_all', isEn ? 'All' : 'Tất cả'), count: statusCounts.all },
                  ]}
                  className="w-full sm:w-40 shrink-0"
                />

                <CustomSelect
                  direction="down"
                  align="right"
                  size="sm"
                  value={sortBy}
                  onChange={(val) => setSortBy(val as 'code' | 'name')}
                  options={[
                    { value: 'code', label: t('catalog.sort_code', isEn ? 'Sign code' : 'Mã biển') },
                    { value: 'name', label: t('catalog.sort_name', isEn ? 'Sign name' : 'Tên biển') },
                  ]}
                  className="w-full sm:w-32 shrink-0"
                />
              </div>
            </div>
          </div>

          {/* ─── SIGNS SCROLLABLE LIST (Y hệt trang /review web) ────────── */}
          <div className="flex-1 overflow-y-auto divide-y divide-gray-100 dark:divide-white/5 p-3 sm:p-4 min-h-[260px]">
            {isLoading ? (
              <div className="h-64 flex flex-col items-center justify-center gap-3">
                <CircleNotch size={32} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
                <p className="text-xs text-gray-500 font-medium">
                  {t(
                    'reviewer.catalog_loading',
                    isEn ? 'Loading QCVN 41 traffic sign catalog...' : 'Đang tải toàn bộ danh mục biển báo QCVN 41...'
                  )}
                </p>
              </div>
            ) : filteredSigns.length > 0 ? (
              <div className="space-y-1.5">
                {filteredSigns.map((sign) => {
                  const categoryName = isEn
                    ? sign.category?.nameEn || sign.category?.nameVi || ''
                    : sign.category?.nameVi || ''
                  const displayName = isEn ? sign.nameEn || sign.nameVi : sign.nameVi
                  const isSelected = multiSelect
                    ? selectedIds.includes(sign.id)
                    : selectedSign?.id === sign.id

                  return (
                    <div
                      key={sign.id}
                      title={`${sign.signCode} - ${displayName}${categoryName ? ` (${categoryName})` : ''}`}
                      onClick={() => handleSelectSign(sign)}
                      className={`py-2 px-3 sm:px-3.5 rounded-xl border transition-all cursor-pointer group flex items-center justify-between gap-3 shadow-2xs ${
                        isSelected
                          ? 'bg-[#007b8b]/5 dark:bg-[#00c4de]/10 border-[#007b8b] dark:border-[#00c4de] ring-1 ring-[#007b8b]/25 dark:ring-[#00c4de]/25'
                          : 'bg-white dark:bg-white/[0.02] border-gray-100 dark:border-white/5 hover:bg-gray-50/80 dark:hover:bg-white/[0.06] hover:border-[#007b8b]/40 dark:hover:border-[#00c4de]/40'
                      }`}
                    >
                      {/* Left: Sign Visual Graphic & Essential Info */}
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        {/* Sign Graphic Thumbnail */}
                        <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg p-1 flex items-center justify-center bg-gray-50 dark:bg-black/40 border border-gray-200/80 dark:border-white/10 shrink-0 group-hover:scale-105 transition-transform">
                          <TrafficSignGraphic
                            sign={{
                              code: sign.signCode,
                              nameVi: sign.nameVi,
                              shape: sign.shape || undefined,
                              color: sign.colorScheme || undefined,
                              imageUrl: sign.representativeImageKey || undefined,
                            }}
                            className="w-full h-full object-contain"
                          />
                        </div>

                        {/* Code, Name & Category in single cohesive line */}
                        <div className="min-w-0 flex-1 flex items-center gap-2 flex-wrap sm:flex-nowrap">
                          <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-red-500/10 dark:bg-red-500/20 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-500/30 shrink-0">
                            {sign.signCode}
                          </span>
                          <h4 className="font-semibold text-xs sm:text-sm text-gray-900 dark:text-white truncate">
                            {displayName}
                          </h4>
                          {categoryName && (
                            <span className="text-[10px] sm:text-[11px] font-medium text-gray-500 dark:text-gray-400 px-2 py-0.5 rounded-md bg-gray-100 dark:bg-white/5 border border-gray-200/80 dark:border-white/10 shrink-0 hidden sm:inline">
                              {categoryName}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Right: Select / Selected Pill */}
                      <div className="shrink-0 flex items-center">
                        <span
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                            isSelected
                              ? 'bg-[#007b8b] text-white dark:bg-[#00c4de] dark:text-black shadow-xs'
                              : 'bg-[#007b8b]/10 dark:bg-[#00c4de]/15 text-[#007b8b] dark:text-[#00c4de] group-hover:bg-[#007b8b] group-hover:text-white dark:group-hover:bg-[#00c4de] dark:group-hover:text-black'
                          }`}
                        >
                          {isSelected && <Check size={13} weight="bold" />}
                          <span>
                            {isSelected
                              ? isEn
                                ? 'Selected'
                                : 'Đã chọn'
                              : t('reviewer.btn_select_approve', isEn ? 'Select' : 'Chọn mã này')}
                          </span>
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : isDebouncing ? (
              <div className="py-16 text-center space-y-3">
                <CircleNotch size={24} className="animate-spin text-[#007b8b] dark:text-[#00c4de] mx-auto" />
                <p className="text-xs text-gray-500">
                  {isEn ? 'Searching signs...' : 'Đang tìm kiếm biển báo...'}
                </p>
              </div>
            ) : (
              <div className="py-16 text-center space-y-2">
                <p className="text-sm font-bold text-gray-800 dark:text-gray-200">
                  {isEn ? 'No matching signs found' : 'Không tìm thấy biển báo phù hợp'}
                </p>
                {(search || selectedCatId !== 'all' || statusFilter !== 'active') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('')
                      setDebouncedSearch('')
                      setSelectedCatId('all')
                      setStatusFilter('active')
                      setSortBy('code')
                    }}
                    className="text-xs font-bold text-[#007b8b] dark:text-[#00c4de] hover:underline cursor-pointer pt-1"
                  >
                    {isEn ? 'Clear filters' : 'Xóa bộ lọc tìm kiếm'}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* ─── MODAL FOOTER (Y hệt trang /review web) ────────────────── */}
          <div className="p-3 sm:p-4 border-t border-gray-200 dark:border-white/10 flex items-center justify-between flex-wrap gap-3 text-xs bg-gray-50/70 dark:bg-white/[0.01] shrink-0">
            {multiSelect ? (
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                  {isEn ? `Selected ${selectedIds.length} signs` : `Đã chọn ${selectedIds.length} biển`}
                </span>
                {filteredSigns.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const visibleIds = filteredSigns.map((s) => s.id)
                      const allVisibleSelected = visibleIds.every((id) => selectedIds.includes(id))
                      if (allVisibleSelected) {
                        setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)))
                      } else {
                        setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])))
                      }
                    }}
                    className="px-2.5 py-1 rounded-lg border border-gray-200 dark:border-white/15 bg-white dark:bg-white/5 hover:bg-gray-100 dark:hover:bg-white/10 text-[11px] font-semibold text-gray-700 dark:text-gray-300 transition-colors cursor-pointer"
                  >
                    {filteredSigns.every((s) => selectedIds.includes(s.id))
                      ? isEn
                        ? 'Deselect all'
                        : 'Bỏ chọn tất cả'
                      : isEn
                        ? 'Select all'
                        : 'Chọn tất cả'}
                  </button>
                )}
              </div>
            ) : !pickerMode ? (
              <div className="flex items-center gap-2 flex-1 min-w-[240px] max-w-md">
                <span className="text-[11px] font-bold text-gray-700 dark:text-gray-300 shrink-0">
                  Ghi chú:
                </span>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Nhập ghi chú gộp biển..."
                  className="w-full px-3 py-1.5 text-xs rounded-xl border bg-white dark:bg-black/50 border-gray-300 dark:border-white/15 text-gray-900 dark:text-white placeholder:text-gray-400 outline-none focus:border-[#007b8b] dark:focus:border-[#00c4de] transition-colors"
                />
              </div>
            ) : null}

            <button
              type="button"
              disabled={(multiSelect ? selectedIds.length === 0 : !selectedSign) || isSubmitting}
              onClick={handleConfirmMerge}
              className={`inline-flex items-center justify-center px-5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ml-auto shadow-xs ${
                (multiSelect ? selectedIds.length > 0 : Boolean(selectedSign)) && !isSubmitting
                  ? 'bg-[#007b8b] hover:bg-[#006471] dark:bg-[#00c4de] dark:hover:bg-[#00b2c9] text-white dark:text-black shadow-[#007b8b]/20 cursor-pointer'
                  : 'bg-gray-200 dark:bg-white/10 text-gray-400 cursor-not-allowed'
              }`}
            >
              {isSubmitting ? (
                <span className="inline-flex items-center gap-1.5">
                  <CircleNotch size={14} className="animate-spin" />
                  <span>Đang xử lý...</span>
                </span>
              ) : (
                <span>
                  {confirmLabel ||
                    (multiSelect
                      ? isEn
                        ? `Select ${selectedIds.length} signs`
                        : `Chọn ${selectedIds.length} biển`
                      : pickerMode
                        ? isEn
                          ? 'Select sign'
                          : 'Chọn biển này'
                        : 'Gộp Catalog')}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  )
}

export default MissingSignMergeModal
