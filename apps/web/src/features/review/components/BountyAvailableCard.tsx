import { useTranslation } from 'react-i18next'
import type { BountyQuestItem } from '@/api/services/reviews.service'
import { ReviewSignThumbnail } from './ReviewSignThumbnail'

interface BountyAvailableCardProps {
  quest: BountyQuestItem
  isDark: boolean
  isBusy: boolean
  typeLabel: string
  distanceText: string | null
  dateText: string | null
  onClaimClick: (quest: BountyQuestItem) => void
}

/**
 * Available bounty quest card with reward summary and claim action.
 */
export function BountyAvailableCard({
  quest,
  isDark,
  isBusy,
  typeLabel,
  distanceText,
  dateText,
  onClaimClick,
}: BountyAvailableCardProps) {
  const { t } = useTranslation('common')
  const address = quest.displayAddress || quest.roadName || quest.nearestLocation || '—'

  return (
    <div
      className={`p-4 rounded-2xl border flex flex-col justify-between gap-4 transition-colors ${
        isDark
          ? 'bg-white/[0.03] border-white/10 hover:border-white/20'
          : 'bg-gray-50/50 border-gray-200 hover:bg-white hover:shadow-sm'
      }`}
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            {quest.signCode && (
              <span className="px-2 py-0.5 rounded-md text-xs font-mono font-extrabold bg-[#007b8b]/12 text-[#007b8b] dark:bg-[#00c4de]/15 dark:text-[#00c4de]">
                {quest.signCode}
              </span>
            )}
            <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">
              {typeLabel}
            </span>
            {quest.isPromoted && (
              <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400">
                {t('reviewer.bounty.bonus_badge')}
              </span>
            )}
          </div>
          <span className="text-xs font-extrabold font-mono text-[#007b8b] dark:text-[#00c4de] shrink-0">
            +{quest.totalRewardCredits} {t('reviewer.bounty.points_unit')}
          </span>
        </div>

        <div className="flex items-start gap-3">
          <ReviewSignThumbnail
            cropUrl={quest.signCropUrl}
            frameUrl={quest.bestFrameUrl}
            signCode={quest.signCode}
            alt={quest.signName || quest.title}
            isDark={isDark}
          />
          <div className="min-w-0 flex-1 space-y-1">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white line-clamp-1">
              {quest.signName || quest.title}
            </h3>
            <p className="text-xs text-gray-600 dark:text-gray-400 line-clamp-2">{address}</p>
            {(distanceText || dateText) && (
              <p className="text-[11px] text-gray-500 dark:text-gray-500">
                {[distanceText && t('reviewer.bounty.distance', { distance: distanceText }), dateText]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 pt-3 border-t border-gray-200 dark:border-white/10">
        <span className="text-xs text-gray-500 dark:text-gray-400">
          {t('reviewer.bounty.time_limit', { minutes: quest.timeLimitMinutes || 120 })}
        </span>

        <button
          type="button"
          disabled={isBusy}
          onClick={() => onClaimClick(quest)}
          className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-[#007b8b] hover:bg-[#00606d] dark:bg-[#00c4de] dark:hover:bg-[#38dbf1] text-white dark:text-black transition-colors cursor-pointer disabled:opacity-50"
        >
          {isBusy ? t('reviewer.bounty.btn_claiming') : t('reviewer.bounty.btn_claim')}
        </button>
      </div>
    </div>
  )
}
