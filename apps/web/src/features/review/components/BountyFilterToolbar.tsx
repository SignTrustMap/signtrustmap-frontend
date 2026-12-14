import { MagnifyingGlass } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import type { QuestTargetType } from '@/api/services/reviews.service'

type BountyTab = 'AVAILABLE' | 'CLAIMED'
type TypeFilter = 'ALL' | QuestTargetType

interface BountyFilterToolbarProps {
  isDark: boolean
  activeTab: BountyTab
  claimedCount: number
  typeFilter: TypeFilter
  searchQuery: string
  onTabChange: (tab: BountyTab) => void
  onTypeFilterChange: (filter: TypeFilter) => void
  onSearchChange: (query: string) => void
}

/**
 * Tab switcher, quest-type filter pills, and search input for ReviewBountyPage.
 */
export function BountyFilterToolbar({
  isDark,
  activeTab,
  claimedCount,
  typeFilter,
  searchQuery,
  onTabChange,
  onTypeFilterChange,
  onSearchChange,
}: BountyFilterToolbarProps) {
  const { t } = useTranslation('common')

  return (
    <>
      <div className="flex items-center gap-6 border-b border-gray-200 dark:border-white/10">
        <button
          type="button"
          onClick={() => onTabChange('AVAILABLE')}
          className={`pb-3 text-sm font-extrabold relative cursor-pointer transition-colors ${
            activeTab === 'AVAILABLE'
              ? 'text-[#007b8b] dark:text-[#00c4de]'
              : 'text-gray-500 hover:text-gray-800 dark:hover:text-gray-200'
          }`}
        >
          <span>{t('reviewer.bounty.tab_available')}</span>
          {activeTab === 'AVAILABLE' && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-[#007b8b] dark:bg-[#00c4de]" />
          )}
        </button>

        <button
          type="button"
          onClick={() => onTabChange('CLAIMED')}
          className={`pb-3 text-sm font-extrabold relative flex items-center gap-2 cursor-pointer transition-colors ${
            activeTab === 'CLAIMED'
              ? 'text-[#007b8b] dark:text-[#00c4de]'
              : 'text-gray-500 hover:text-gray-800 dark:hover:text-gray-200'
          }`}
        >
          <span>{t('reviewer.bounty.tab_claimed')}</span>
          {claimedCount > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-[#007b8b]/15 text-[#007b8b] dark:bg-[#00c4de]/20 dark:text-[#00c4de]">
              {claimedCount}
            </span>
          )}
          {activeTab === 'CLAIMED' && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-[#007b8b] dark:bg-[#00c4de]" />
          )}
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'ALL', label: t('reviewer.bounty.filter_all') },
              { id: 'CANDIDATE_VALIDATION', label: t('reviewer.bounty.type_candidate') },
              { id: 'REVALIDATION_TASK', label: t('reviewer.bounty.type_revalidation') },
            ] as const
          ).map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => onTypeFilterChange(pill.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                typeFilter === pill.id
                  ? 'bg-[#007b8b] text-white dark:bg-[#00c4de] dark:text-black'
                  : isDark
                    ? 'bg-white/5 text-gray-300 hover:bg-white/10 border border-white/10'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-80">
          <MagnifyingGlass
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t('reviewer.bounty.search_placeholder')}
            className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs focus:outline-none ${
              isDark
                ? 'bg-black/40 border-white/10 text-white placeholder:text-gray-500'
                : 'bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-400'
            }`}
          />
        </div>
      </div>
    </>
  )
}
