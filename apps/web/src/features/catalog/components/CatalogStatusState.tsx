import { WarningCircle, ArrowClockwise, CircleNotch } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'

interface CatalogStatusStateProps {
  mode: 'loading' | 'error' | 'searching' | 'empty'
  isDark: boolean
  errorMsg?: string | null
  onRetry?: () => void
  onResetSearch?: () => void
}

/**
 * Renders loading, error, debouncing-search, or empty states for CatalogPage.
 */
export function CatalogStatusState({
  mode,
  isDark,
  errorMsg,
  onRetry,
  onResetSearch,
}: CatalogStatusStateProps) {
  const { t } = useTranslation('common')

  if (mode === 'loading') {
    return (
      <div className="py-16 px-6 text-center space-y-3 rounded-2xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0A171C] shadow-xs">
        <CircleNotch size={28} className="animate-spin text-[#007b8b] dark:text-[#00c4de] mx-auto" />
        <p className="text-xs text-neutral-500 font-medium">{t('catalog.loading')}</p>
      </div>
    )
  }

  if (mode === 'error') {
    return (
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
          onClick={onRetry}
          className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold bg-[#007b8b] text-white dark:bg-[#00c4de] dark:text-black hover:opacity-90 transition-opacity cursor-pointer shadow-md mt-2"
        >
          <ArrowClockwise size={15} weight="bold" />
          <span>{t('catalog.retry')}</span>
        </button>
      </div>
    )
  }

  if (mode === 'searching') {
    return (
      <div className="py-16 px-6 text-center space-y-3 rounded-2xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0A171C] shadow-xs">
        <CircleNotch size={28} className="animate-spin text-[#007b8b] dark:text-[#00c4de] mx-auto" />
        <p className="text-xs text-gray-500 font-medium">{t('common.searching')}</p>
      </div>
    )
  }

  return (
    <div className="py-12 px-6 text-center rounded-2xl border border-[#E8E4E3] dark:border-white/10 bg-white dark:bg-[#0A171C] shadow-xs">
      <p className="text-sm font-medium text-gray-700 dark:text-gray-200">
        {t('catalog.no_results_title')}
      </p>
      <button
        type="button"
        onClick={onResetSearch}
        className="mt-3 px-4 py-2 rounded-xl text-xs font-semibold border border-[#E8E4E3] dark:border-white/15 text-[#007b8b] dark:text-[#00c4de] hover:bg-[#007b8b]/5 dark:hover:bg-[#00c4de]/10 transition-colors cursor-pointer"
      >
        {t('catalog.reset_search')}
      </button>
    </div>
  )
}
