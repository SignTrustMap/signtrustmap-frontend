import { Check, MagnifyingGlass } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import type { BackendCatalogSignType } from '@/api/services/catalog.service'

export const RETURNED_FILTER_TABS = [
  { id: 'ALL', key: 'survey.returned.filter_all' },
  { id: 'P', key: 'survey.returned.filter_p' },
  { id: 'W', key: 'survey.returned.filter_w' },
  { id: 'R', key: 'survey.returned.filter_r' },
  { id: 'I', key: 'survey.returned.filter_i' },
  { id: 'T', key: 'survey.returned.filter_t' },
] as const

export type ReturnedFilterTabId = (typeof RETURNED_FILTER_TABS)[number]['id']

interface ReturnedSignPickerPanelProps {
  isDark: boolean
  isLocked: boolean
  isSubmitting: boolean
  mediaFileId: string | null
  boxesCount: number
  selectedSignCode?: string
  selectedSignTypeId?: number
  hasSelectedBox: boolean
  categoryTab: ReturnedFilterTabId
  onChangeCategoryTab: (tab: ReturnedFilterTabId) => void
  searchQuery: string
  onChangeSearchQuery: (q: string) => void
  filteredSigns: BackendCatalogSignType[]
  onAssignSign: (sign: BackendCatalogSignType) => void
  notes: string
  onChangeNotes: (notes: string) => void
  onConfirmNoSign: () => void
  onSubmitAnnotations: () => void
}

export function ReturnedSignPickerPanel({
  isDark,
  isLocked,
  isSubmitting,
  mediaFileId,
  boxesCount,
  selectedSignCode,
  selectedSignTypeId,
  hasSelectedBox,
  categoryTab,
  onChangeCategoryTab,
  searchQuery,
  onChangeSearchQuery,
  filteredSigns,
  onAssignSign,
  notes,
  onChangeNotes,
  onConfirmNoSign,
  onSubmitAnnotations,
}: ReturnedSignPickerPanelProps) {
  const { t } = useTranslation('common')

  return (
    <div
      className={`lg:col-span-5 p-5 rounded-2xl border space-y-4 ${
        isDark ? 'bg-[#071317] border-white/10' : 'bg-white border-[#E8E4E3]'
      }`}
    >
      <div>
        <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-1">
          {hasSelectedBox
            ? t('survey.returned.pick_sign_for_box', { code: selectedSignCode || '—' })
            : t('survey.returned.pick_sign_prompt')}
        </h3>

        <div className="flex flex-wrap gap-1.5 mt-2">
          {RETURNED_FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeCategoryTab(tab.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                categoryTab === tab.id
                  ? 'bg-[#007b8b] text-white dark:bg-[#00c4de] dark:text-black'
                  : isDark
                    ? 'bg-white/5 text-gray-300 hover:bg-white/10'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {t(tab.key)}
            </button>
          ))}
        </div>
      </div>

      <div className="relative">
        <MagnifyingGlass
          size={15}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
        />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onChangeSearchQuery(e.target.value)}
          placeholder={t('survey.returned.search_sign_placeholder')}
          className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs focus:outline-none ${
            isDark
              ? 'bg-black/40 border-white/10 text-white placeholder:text-gray-500'
              : 'bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-400'
          }`}
        />
      </div>

      <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
        {filteredSigns.slice(0, 60).map((sign) => {
          const isAssigned = selectedSignTypeId === sign.id
          return (
            <button
              key={sign.id}
              type="button"
              disabled={!hasSelectedBox || isLocked}
              onClick={() => onAssignSign(sign)}
              className={`w-full flex items-center justify-between gap-3 p-2.5 rounded-xl border text-left transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                isAssigned
                  ? 'border-[#007b8b] bg-[#007b8b]/10 dark:border-[#00c4de] dark:bg-[#00c4de]/10'
                  : isDark
                    ? 'border-white/10 hover:bg-white/5'
                    : 'border-gray-200 hover:bg-gray-50'
              }`}
            >
              <div className="min-w-0">
                <span className="font-mono font-extrabold text-xs text-[#007b8b] dark:text-[#00c4de]">
                  {sign.signCode}
                </span>
                <p className="text-xs font-semibold text-gray-900 dark:text-white truncate">
                  {sign.nameVi || sign.nameEn}
                </p>
              </div>
              {isAssigned && <Check size={16} weight="bold" className="text-[#007b8b] dark:text-[#00c4de] shrink-0" />}
            </button>
          )
        })}
      </div>

      <div>
        <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
          {t('survey.returned.notes_label')}
        </label>
        <textarea
          rows={2}
          maxLength={500}
          disabled={isLocked}
          value={notes}
          onChange={(e) => onChangeNotes(e.target.value)}
          placeholder={t('survey.returned.notes_placeholder')}
          className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none ${
            isDark
              ? 'bg-black/40 border-white/10 text-white placeholder:text-gray-500'
              : 'bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-400'
          }`}
        />
      </div>

      {!isLocked && (
        <div className="flex flex-col sm:flex-row gap-2.5 pt-2 border-t border-gray-200 dark:border-white/10">
          <button
            type="button"
            disabled={isSubmitting || !mediaFileId}
            onClick={onConfirmNoSign}
            className={`flex-1 px-4 py-2.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer disabled:opacity-40 ${
              isDark
                ? 'border-white/15 text-gray-200 hover:bg-white/5'
                : 'border-gray-300 text-gray-700 hover:bg-gray-50'
            }`}
          >
            {t('survey.returned.btn_confirm_no_sign')}
          </button>
          <button
            type="button"
            disabled={isSubmitting || boxesCount === 0 || !mediaFileId}
            onClick={onSubmitAnnotations}
            className={`flex-1 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-40 ${
              isDark
                ? 'bg-[#00c4de] hover:bg-[#38dbf1] text-black'
                : 'bg-[#007b8b] hover:bg-[#00606d] text-white'
            }`}
          >
            {isSubmitting ? t('survey.returned.btn_submitting') : t('survey.returned.btn_submit_annotation')}
          </button>
        </div>
      )}
    </div>
  )
}
