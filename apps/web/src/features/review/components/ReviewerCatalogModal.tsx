import { useState, useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Modal } from '@/components/common/Modal'
import {
  MagnifyingGlass,
  Tag,
  CircleNotch,
  Check,
  X,
} from '@phosphor-icons/react'
import { TrafficSignGraphic, CustomSelect, Button } from '@shared/ui'
import {
  catalogService,
  type BackendCatalogSignType,
  type BackendSignCategory,
} from '@/api/services/catalog.service'
import { mockTrafficCatalog } from '@/data'

export interface ReviewerCatalogModalProps {
  isOpen: boolean
  isDark: boolean
  onClose: () => void
  onSelectSign: (signCode: string, signTypeId?: number, signObj?: BackendCatalogSignType) => void
  onOpenNewSignModal?: () => void
  catalogSearch?: string
  catalogCat?: string
  filteredCatalog?: any[]
  onSearchChange?: (query: string) => void
  onCategoryChange?: (category: any) => void
}

export function ReviewerCatalogModal({
  isOpen,
  isDark,
  onClose,
  onSelectSign,
}: ReviewerCatalogModalProps) {
  const { t } = useTranslation('common')

  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [isDebouncing, setIsDebouncing] = useState(false)
  const [selectedCatId, setSelectedCatId] = useState<number | 'all'>('all')
  const [selectedSign, setSelectedSign] = useState<BackendCatalogSignType | null>(null)

  useEffect(() => {
    if (isOpen) {
      setSelectedSign(null)
    }
  }, [isOpen])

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

  const [signTypes, setSignTypes] = useState<BackendCatalogSignType[]>([])
  const [categories, setCategories] = useState<BackendSignCategory[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [hasLoaded, setHasLoaded] = useState(false)

  useEffect(() => {
    if (!isOpen || hasLoaded) return

    let active = true
    setIsLoading(true)

    Promise.all([
      catalogService.getCategories().catch(() => []),
      catalogService.getAllSignTypes().catch(() => ({ items: [], total: 0 })),
    ])
      .then(([cats, signsRes]) => {
        if (!active) return

        if (cats && cats.length > 0) {
          setCategories(cats)
        }

        if (signsRes?.items && signsRes.items.length > 0) {
          setSignTypes(signsRes.items)
        } else {
          const fallbackSigns: BackendCatalogSignType[] = mockTrafficCatalog.map((s, idx) => ({
            id: Number(s.code.replace(/\D/g, '')) || idx + 100,
            categoryId: 1,
            signCode: s.code,
            nameVi: s.nameVi,
            nameEn: s.nameEn,
            description: s.standardRef,
            shape: s.shape,
            colorScheme: s.color,
            isActive: true,
          }))
          setSignTypes(fallbackSigns)
        }
        setHasLoaded(true)
      })
      .catch((err) => {
        console.warn('[ReviewerCatalogModal] Failed to fetch live catalog, using fallback:', err)
        if (active) {
          const fallbackSigns: BackendCatalogSignType[] = mockTrafficCatalog.map((s, idx) => ({
            id: Number(s.code.replace(/\D/g, '')) || idx + 100,
            categoryId: 1,
            signCode: s.code,
            nameVi: s.nameVi,
            nameEn: s.nameEn,
            description: s.standardRef,
            shape: s.shape,
            colorScheme: s.color,
            isActive: true,
          }))
          setSignTypes(fallbackSigns)
          setHasLoaded(true)
        }
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [isOpen, hasLoaded])

  const categoryOptions = useMemo(() => {
    const opts = [
      { value: 'all', label: t('reviewer.catalog_cat_all'), count: signTypes.length },
    ]
    categories.forEach((cat) => {
      const catCount = signTypes.filter(
        (s) => s.categoryId === cat.id || s.category?.id === cat.id
      ).length
      if (catCount > 0) {
        opts.push({
          value: String(cat.id),
          label: cat.nameVi || cat.nameEn,
          count: catCount,
        })
      }
    })
    return opts
  }, [categories, signTypes, t])

  const filteredSigns = useMemo(() => {
    const q = debouncedSearch.toLowerCase()

    return signTypes.filter((sign) => {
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

      return matchCode || matchNameVi || matchNameEn || matchDesc
    })
  }, [signTypes, selectedCatId, debouncedSearch])

  const handleConfirmSelect = () => {
    if (!selectedSign) return
    onSelectSign(selectedSign.signCode, selectedSign.id, selectedSign)
    onClose()
  }

  if (!isOpen) return null

  return (
    <Modal isOpen={isOpen} onClose={onClose} maxWidth="max-w-4xl" topSpacing="pt-6 sm:pt-10">
      <div
        className={`w-full rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[88vh] transition-colors ${
          isDark ? 'bg-[#071317] border-white/10 text-white' : 'bg-white border-gray-200 text-gray-900'
        }`}
      >
        {/* Header (mirrors MissingSignMergeModal in /settings?tab=demo_mode) */}
        <div className="px-5 py-4 sm:px-6 border-b border-gray-200 dark:border-white/10 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 flex-wrap min-w-0">
            <h3 className="font-extrabold text-base sm:text-lg text-gray-900 dark:text-white">
              {t('reviewer.modal_catalog_title')}
            </h3>
            <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
              {signTypes.length} {t('reviewer.catalog_signs_count')}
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

        {/* Search & Category Filter Toolbar */}
        <div className="p-3.5 sm:p-4 border-b border-gray-200 dark:border-white/10 bg-gray-50/70 dark:bg-black/30 shrink-0 relative z-20">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1 min-w-0">
              <MagnifyingGlass
                size={18}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('reviewer.modal_search_placeholder')}
                className={`w-full pl-10 pr-9 py-2 text-xs sm:text-sm font-medium rounded-xl border outline-none transition-all ${
                  isDark
                    ? 'bg-black/50 border-white/15 text-white placeholder:text-gray-500 focus:border-[#00c4de] focus:ring-2 focus:ring-[#00c4de]/20'
                    : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-[#007b8b] focus:ring-2 focus:ring-[#007b8b]/20'
                }`}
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

            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs text-gray-500 dark:text-gray-400 shrink-0 whitespace-nowrap hidden sm:inline">
                {t('catalog.filter_category_label')}:
              </span>
              <CustomSelect
                direction="down"
                align="right"
                size="sm"
                value={String(selectedCatId)}
                onChange={(val) => setSelectedCatId(val === 'all' ? 'all' : Number(val))}
                options={categoryOptions}
                className="w-full sm:w-56 md:w-64 shrink-0"
              />
            </div>
          </div>
        </div>

        {/* Signs Scrollable List */}
        <div className="flex-1 overflow-y-auto divide-y divide-gray-100 dark:divide-white/5 p-3 sm:p-4 min-h-[260px]">
          {isLoading ? (
            <div className="h-64 flex flex-col items-center justify-center gap-3">
              <CircleNotch size={32} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
              <p className="text-xs text-gray-500">
                {t('reviewer.catalog_loading')}
              </p>
            </div>
          ) : filteredSigns.length > 0 ? (
            <div className="space-y-1.5">
              {filteredSigns.map((sign) => {
                const categoryName = sign.category?.nameVi || ''
                const isSelected = selectedSign?.id === sign.id

                return (
                  <div
                    key={sign.id}
                    onClick={() => setSelectedSign(isSelected ? null : sign)}
                    className={`py-2 px-3 sm:px-3.5 rounded-xl border transition-all cursor-pointer group flex items-center justify-between gap-3 ${
                      isSelected
                        ? isDark
                          ? 'bg-[#00c4de]/10 border-[#00c4de] shadow-2xs'
                          : 'bg-[#007b8b]/5 border-[#007b8b] shadow-2xs'
                        : isDark
                          ? 'bg-white/[0.02] border-white/5 hover:bg-white/[0.06] hover:border-[#00c4de]/40 shadow-2xs'
                          : 'bg-white border-gray-100 hover:bg-gray-50/80 hover:border-[#007b8b]/40 shadow-2xs'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg p-1 flex items-center justify-center bg-gray-50 dark:bg-black/40 border border-gray-200/80 dark:border-white/10 shrink-0">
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

                      <div className="min-w-0 flex-1 flex items-center gap-2 flex-wrap sm:flex-nowrap">
                        <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-red-500/10 dark:bg-red-500/20 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-500/30 shrink-0">
                          {sign.signCode}
                        </span>
                        <h4 className="font-semibold text-xs sm:text-sm text-gray-900 dark:text-white truncate">
                          {sign.nameVi}
                        </h4>
                        {categoryName && (
                          <span className="text-[10px] sm:text-[11px] font-medium text-gray-500 dark:text-gray-400 px-2 py-0.5 rounded-md bg-gray-100 dark:bg-white/5 border border-gray-200/80 dark:border-white/10 shrink-0 hidden sm:inline">
                            {categoryName}
                          </span>
                        )}
                      </div>
                    </div>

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
                            ? t('reviewer.btn_selected_sign')
                            : t('reviewer.btn_select_code')}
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
              <p className="text-xs text-gray-500">{t('common.searching')}</p>
            </div>
          ) : (
            <div className="py-16 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-gray-100 dark:bg-white/5 text-gray-400 mx-auto flex items-center justify-center">
                <Tag size={24} />
              </div>
              <p className="text-sm font-bold text-gray-800 dark:text-gray-200">
                {t('reviewer.catalog_no_match')}
              </p>
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('')
                    setDebouncedSearch('')
                    setSelectedCatId('all')
                  }}
                  className="text-xs font-bold text-[#007b8b] dark:text-[#00c4de] hover:underline cursor-pointer"
                >
                  {t('reviewer.catalog_clear_filters')}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer: Selected summary & Confirm button */}
        <div className="p-3.5 sm:p-4 border-t border-gray-200 dark:border-white/10 flex items-center justify-between flex-wrap gap-3 text-xs bg-gray-50/70 dark:bg-white/[0.01] shrink-0">
          <span className="font-semibold text-gray-700 dark:text-gray-300">
            {selectedSign
              ? `${selectedSign.signCode} · ${selectedSign.nameVi}`
              : t('reviewer.catalog_select_prompt')}
          </span>

          <Button
            variant="primary"
            size="sm"
            disabled={!selectedSign}
            onClick={handleConfirmSelect}
          >
            {t('reviewer.btn_confirm_catalog_sign')}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

export default ReviewerCatalogModal
