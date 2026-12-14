import { useTranslation } from 'react-i18next'

type WalletTab = 'TOPUP' | 'MISSIONS'

interface WalletTabsHeaderProps {
  isDark: boolean
  activeTab: WalletTab
  currentStreak: number
  onSelectTab: (tab: WalletTab) => void
}

/**
 * Top-level tab navigation header for WalletPage (Top-up and Missions).
 */
export function WalletTabsHeader({
  isDark,
  activeTab,
  currentStreak,
  onSelectTab,
}: WalletTabsHeaderProps) {
  const { t } = useTranslation('common')

  return (
    <div className="flex border-b border-gray-200 dark:border-white/10 gap-6 sm:gap-8">
      <button
        type="button"
        onClick={() => onSelectTab('TOPUP')}
        className={`pb-3 text-sm font-extrabold transition-all relative cursor-pointer ${
          activeTab === 'TOPUP'
            ? isDark
              ? 'text-[#00c4de]'
              : 'text-[#007b8b]'
            : 'text-gray-500 hover:text-gray-800 dark:hover:text-gray-300'
        }`}
      >
        <span>{t('wallet.tab_topup')}</span>
        {activeTab === 'TOPUP' && (
          <span
            className={`absolute bottom-0 left-0 right-0 h-0.5 rounded-full ${
              isDark ? 'bg-[#00c4de]' : 'bg-[#007b8b]'
            }`}
          />
        )}
      </button>

      <button
        type="button"
        onClick={() => onSelectTab('MISSIONS')}
        className={`pb-3 text-sm font-extrabold transition-all relative flex items-center gap-2 cursor-pointer ${
          activeTab === 'MISSIONS'
            ? isDark
              ? 'text-[#00c4de]'
              : 'text-[#007b8b]'
            : 'text-gray-500 hover:text-gray-800 dark:hover:text-gray-300'
        }`}
      >
        <span>{t('wallet.tab_missions')}</span>
        {currentStreak > 0 && (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
            {t('wallet.streak_days', { count: currentStreak })}
          </span>
        )}
        {activeTab === 'MISSIONS' && (
          <span
            className={`absolute bottom-0 left-0 right-0 h-0.5 rounded-full ${
              isDark ? 'bg-[#00c4de]' : 'bg-[#007b8b]'
            }`}
          />
        )}
      </button>
    </div>
  )
}
