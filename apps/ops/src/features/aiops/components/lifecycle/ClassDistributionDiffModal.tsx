import { useState, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { ModalPortal } from '@/components/common/ModalPortal'
import { Pagination } from '@/components/common/Pagination'
import type { ClassDistributionDiffResponse } from '@/api/services/aiops.service'

interface ClassDistributionDiffModalProps {
  diffData: ClassDistributionDiffResponse | null
  loading: boolean
  onClose: () => void
}

export function ClassDistributionDiffModal({
  diffData,
  loading,
  onClose,
}: ClassDistributionDiffModalProps) {
  const { t, i18n } = useTranslation()
  const addedClasses = diffData?.added_classes || []
  const changedClasses = diffData?.changed_classes || []
  const removedClasses = diffData?.removed_classes || []

  const [activeSubTab, setActiveSubTab] = useState<'added' | 'changed' | 'removed'>(() =>
    addedClasses.length === 0 && changedClasses.length > 0 ? 'changed' : 'added'
  )
  const [searchQuery, setSearchQuery] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const hasSupportShots = useMemo(
    () => addedClasses.some((c) => (c.support_shot_count ?? 0) > 0),
    [addedClasses]
  )

  const filteredAdded = useMemo(() => {
    if (!searchQuery.trim()) return addedClasses
    const q = searchQuery.toLowerCase()
    return addedClasses.filter(
      (c) =>
        c.sign_code.toLowerCase().includes(q) ||
        c.name_vi.toLowerCase().includes(q) ||
        (c.name_en && c.name_en.toLowerCase().includes(q))
    )
  }, [addedClasses, searchQuery])

  const filteredChanged = useMemo(() => {
    if (!searchQuery.trim()) return changedClasses
    const q = searchQuery.toLowerCase()
    return changedClasses.filter(
      (c) =>
        c.sign_code.toLowerCase().includes(q) ||
        c.name_vi.toLowerCase().includes(q) ||
        (c.name_en && c.name_en.toLowerCase().includes(q))
    )
  }, [changedClasses, searchQuery])

  const filteredRemoved = useMemo(() => {
    if (!searchQuery.trim()) return removedClasses
    const q = searchQuery.toLowerCase()
    return removedClasses.filter(
      (c) =>
        c.sign_code.toLowerCase().includes(q) ||
        c.name_vi.toLowerCase().includes(q) ||
        (c.name_en && c.name_en.toLowerCase().includes(q))
    )
  }, [removedClasses, searchQuery])

  const activeFilteredList =
    activeSubTab === 'added'
      ? filteredAdded
      : activeSubTab === 'changed'
      ? filteredChanged
      : filteredRemoved

  const paginatedList = useMemo(() => {
    const start = (currentPage - 1) * pageSize
    return activeFilteredList.slice(start, start + pageSize)
  }, [activeFilteredList, currentPage, pageSize])

  const handleSubTabChange = (tab: 'added' | 'changed' | 'removed') => {
    setActiveSubTab(tab)
    setCurrentPage(1)
  }

  const handleSearchChange = (val: string) => {
    setSearchQuery(val)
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
          className="w-full max-w-4xl max-h-[85vh] flex flex-col bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-xl shadow-2xl overflow-hidden text-left my-auto animate-in zoom-in-95"
        >
          {/* Header */}
          <div className="px-5 py-3.5 border-b border-gray-200 dark:border-white/10 shrink-0 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <h3 className="text-base font-bold text-gray-900 dark:text-white truncate">
                {t('ops:aiops_life.compare_with_version', {
                  version: diffData?.compared_version_tag || t('ops:aiops_life.active_version_fallback'),
                })}
              </h3>
              {diffData && (
                <span className="px-2 py-0.5 rounded-md text-xs font-mono font-semibold bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-300 shrink-0">
                  {t('ops:aiops_life.unchanged_classes_count', {
                    count: diffData.unchanged_classes_count,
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

        {/* Sub-tabs & Search */}
        <div className="px-5 py-3 border-b border-gray-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0 bg-gray-50/30 dark:bg-white/[0.01]">
          <div className="inline-flex items-center p-1 rounded-lg bg-gray-100 dark:bg-white/5 border border-gray-200/80 dark:border-white/10 text-xs font-mono">
            <button
              type="button"
              onClick={() => handleSubTabChange('added')}
              className={`px-3 py-1 rounded-md transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeSubTab === 'added'
                  ? 'bg-white dark:bg-[#0A171C] text-[#007b8b] dark:text-[#00c4de] font-bold shadow-2xs'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              <span>{t('ops:aiops_life.tab_new_classes')}</span>
              <span className="text-[10px] opacity-75 font-mono">{addedClasses.length}</span>
            </button>
            <button
              type="button"
              onClick={() => handleSubTabChange('changed')}
              className={`px-3 py-1 rounded-md transition-colors cursor-pointer flex items-center gap-1.5 ${
                activeSubTab === 'changed'
                  ? 'bg-white dark:bg-[#0A171C] text-[#007b8b] dark:text-[#00c4de] font-bold shadow-2xs'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              <span>{t('ops:aiops_life.tab_changed_samples')}</span>
              <span className="text-[10px] opacity-75 font-mono">{changedClasses.length}</span>
            </button>
            {removedClasses.length > 0 && (
              <button
                type="button"
                onClick={() => handleSubTabChange('removed')}
                className={`px-3 py-1 rounded-md transition-colors cursor-pointer flex items-center gap-1.5 ${
                  activeSubTab === 'removed'
                    ? 'bg-white dark:bg-[#0A171C] text-rose-600 dark:text-rose-400 font-bold shadow-2xs'
                    : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                <span>{t('ops:aiops_life.tab_removed_classes')}</span>
                <span className="text-[10px] opacity-75 font-mono">{removedClasses.length}</span>
              </button>
            )}
          </div>

          <div className="w-full sm:w-64">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder={t('ops:aiops_life.search_code_name_placeholder')}
              className="w-full px-3 py-1.5 rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-[#061115] text-xs text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:border-[#007b8b]"
            />
          </div>
        </div>

        {/* Content Table */}
        <div className="overflow-y-auto flex-1">
          {loading ? (
            <div className="p-12 text-center text-xs font-mono text-gray-400">
              {t('ops:aiops_life.loading_data')}
            </div>
          ) : activeSubTab === 'added' ? (
            filteredAdded.length === 0 ? (
              <div className="p-12 text-center text-xs text-gray-400 border border-gray-200 dark:border-white/10 rounded-lg m-5">
                {t('ops:aiops_life.empty_new_classes')}
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-gray-50 dark:bg-[#061115] border-b border-gray-200 dark:border-white/10 text-[11px] text-gray-500 dark:text-gray-400 font-mono z-10 shadow-2xs">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold w-36">{t('ops:aiops_life.col_sign_code')}</th>
                    <th className="py-2.5 px-4 font-semibold">{t('ops:aiops_life.col_sign_name')}</th>
                    <th className="py-2.5 px-4 font-semibold w-32">{t('ops:aiops_life.col_source')}</th>
                    <th className="py-2.5 px-4 font-semibold text-right w-28">{t('ops:aiops_life.col_verified_samples')}</th>
                    {hasSupportShots && (
                      <th className="py-2.5 px-4 font-semibold text-right w-28">{t('ops:aiops_life.col_support_shot')}</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                  {(paginatedList as typeof addedClasses).map((item) => {
                    const shotCount = item.support_shot_count ?? 0
                    return (
                      <tr key={item.sign_code} className="hover:bg-gray-50/80 dark:hover:bg-white/[0.02] transition-colors">
                        <td className="py-2.5 px-4 font-mono font-bold text-gray-900 dark:text-white whitespace-nowrap">
                          <div className="flex items-center gap-2.5">
                            {item.preview_image_url && (
                              <img
                                src={item.preview_image_url}
                                alt={item.sign_code}
                                className="w-7 h-7 rounded object-contain bg-neutral-100 dark:bg-black/40 border border-gray-200 dark:border-white/10 shrink-0"
                              />
                            )}
                            <span>{item.sign_code}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-4 text-gray-800 dark:text-gray-200 font-medium">
                          {i18n.language?.startsWith('en')
                            ? item.name_en || item.name_vi || '-'
                            : item.name_vi || item.name_en || '-'}
                        </td>
                        <td className="py-2.5 px-4 text-gray-500 dark:text-gray-400 font-mono whitespace-nowrap">
                          {item.source === 'both'
                            ? t('ops:aiops_life.source_both')
                            : item.source === 'support_shot'
                            ? t('ops:aiops_life.source_support_shot')
                            : t('ops:aiops_life.source_verified')}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                          +{item.current_verified_count}
                        </td>
                        {hasSupportShots && (
                          <td className="py-2.5 px-4 text-right font-mono font-bold whitespace-nowrap">
                            {shotCount > 0 ? (
                              <span className="text-[#007b8b] dark:text-[#00c4de]">+{shotCount}</span>
                            ) : (
                              <span className="text-gray-300 dark:text-gray-600">-</span>
                            )}
                          </td>
                        )}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )
          ) : activeSubTab === 'changed' ? (
            filteredChanged.length === 0 ? (
              <div className="p-12 text-center text-xs text-gray-400 border border-gray-200 dark:border-white/10 rounded-lg m-5">
                {t('ops:aiops_life.empty_changed_classes')}
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-gray-50 dark:bg-[#061115] border-b border-gray-200 dark:border-white/10 text-[11px] text-gray-500 dark:text-gray-400 font-mono z-10 shadow-2xs">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold w-28">{t('ops:aiops_life.col_sign_code')}</th>
                    <th className="py-2.5 px-4 font-semibold">{t('ops:aiops_life.col_sign_name')}</th>
                    <th className="py-2.5 px-4 font-semibold text-right w-24">{t('ops:aiops_life.col_before')}</th>
                    <th className="py-2.5 px-4 font-semibold text-right w-24">{t('ops:aiops_life.col_current')}</th>
                    <th className="py-2.5 px-4 font-semibold text-right w-28">{t('ops:aiops_life.col_change')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                  {(paginatedList as typeof changedClasses).map((item) => {
                    const isUp = item.delta_samples > 0
                    return (
                      <tr key={item.sign_code} className="hover:bg-gray-50/80 dark:hover:bg-white/[0.02] transition-colors">
                        <td className="py-2.5 px-4 font-mono font-bold text-gray-900 dark:text-white whitespace-nowrap">
                          {item.sign_code}
                        </td>
                        <td className="py-2.5 px-4 text-gray-800 dark:text-gray-200 font-medium">
                          {i18n.language?.startsWith('en')
                            ? item.name_en || item.name_vi || '-'
                            : item.name_vi || item.name_en || '-'}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-gray-400">
                          {item.previous_samples_count}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-bold text-gray-900 dark:text-white">
                          {item.current_samples_count}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono whitespace-nowrap">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[11px] font-bold border ${
                              isUp
                                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                                : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
                            }`}
                          >
                            {isUp ? `+${item.delta_samples}` : item.delta_samples}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )
          ) : (
            filteredRemoved.length === 0 ? (
              <div className="p-12 text-center text-xs text-gray-400 border border-gray-200 dark:border-white/10 rounded-lg m-5">
                {t('ops:aiops_life.empty_removed_classes')}
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-gray-50 dark:bg-[#061115] border-b border-gray-200 dark:border-white/10 text-[11px] text-gray-500 dark:text-gray-400 font-mono z-10 shadow-2xs">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold w-28">{t('ops:aiops_life.col_sign_code')}</th>
                    <th className="py-2.5 px-4 font-semibold">{t('ops:aiops_life.col_sign_name')}</th>
                    <th className="py-2.5 px-4 font-semibold text-right w-36">{t('ops:aiops_life.col_prev_model_samples')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                  {(paginatedList as typeof removedClasses).map((item) => (
                    <tr key={item.sign_code} className="hover:bg-gray-50/80 dark:hover:bg-white/[0.02] transition-colors">
                      <td className="py-2.5 px-4 font-mono font-bold text-gray-900 dark:text-white whitespace-nowrap">
                        {item.sign_code}
                      </td>
                      <td className="py-2.5 px-4 text-gray-800 dark:text-gray-200 font-medium">
                        {i18n.language?.startsWith('en')
                          ? item.name_en || item.name_vi || '-'
                          : item.name_vi || item.name_en || '-'}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-rose-600 dark:text-rose-400 font-bold whitespace-nowrap">
                        {item.previous_samples_count}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          )}
        </div>

        {/* Footer with Catalog-style Pagination */}
        <div className="px-5 py-2.5 bg-gray-50/50 dark:bg-white/[0.02] border-t border-gray-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex-1 min-w-0">
            {activeFilteredList.length > 0 && (
              <Pagination
                currentPage={currentPage}
                totalItems={activeFilteredList.length}
                pageSize={pageSize}
                onPageChange={setCurrentPage}
                onPageSizeChange={(sz) => {
                  setPageSize(sz)
                  setCurrentPage(1)
                }}
                pageSizeOptions={[5, 10, 20, 50]}
                itemLabel={t('ops:aiops_life.item_label_class')}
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
