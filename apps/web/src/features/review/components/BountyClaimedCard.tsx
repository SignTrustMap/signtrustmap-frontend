import { useTranslation } from 'react-i18next'
import type { ReviewerQuestClaim } from '@/api/services/reviews.service'
import { ReviewSignThumbnail } from './ReviewSignThumbnail'

interface BountyClaimedCardProps {
  claim: ReviewerQuestClaim
  isDark: boolean
  isBusy: boolean
  typeLabel: string
  onAbandon: (claim: ReviewerQuestClaim) => void
  onStart: (claim: ReviewerQuestClaim) => void
}

/**
 * Claimed bounty quest card with remaining time, abandon, and start actions.
 */
export function BountyClaimedCard({
  claim,
  isDark,
  isBusy,
  typeLabel,
  onAbandon,
  onStart,
}: BountyClaimedCardProps) {
  const { t } = useTranslation('common')
  const address = claim.displayAddress || claim.roadName || claim.nearestLocation || '—'
  const remainingMins =
    claim.remainingSeconds != null
      ? Math.max(0, Math.ceil(claim.remainingSeconds / 60))
      : claim.timeLimitMinutes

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
            {claim.signCode && (
              <span className="px-2 py-0.5 rounded-md text-xs font-mono font-extrabold bg-[#007b8b]/12 text-[#007b8b] dark:bg-[#00c4de]/15 dark:text-[#00c4de]">
                {claim.signCode}
              </span>
            )}
            <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">
              {typeLabel}
            </span>
          </div>
          <span className="text-xs font-extrabold font-mono text-[#007b8b] dark:text-[#00c4de] shrink-0">
            +{claim.totalRewardCredits ?? claim.baseRewardCredits}{' '}
            {t('reviewer.bounty.points_unit')}
          </span>
        </div>

        <div className="flex items-start gap-3">
          <ReviewSignThumbnail
            cropUrl={claim.signCropUrl}
            frameUrl={claim.bestFrameUrl}
            signCode={claim.signCode}
            alt={claim.signName || claim.title || 'Quest'}
            isDark={isDark}
          />
          <div className="min-w-0 flex-1 space-y-1">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white line-clamp-1">
              {claim.signName || claim.title || t('reviewer.bounty.type_candidate')}
            </h3>
            <p className="text-xs text-gray-600 dark:text-gray-400 line-clamp-2">{address}</p>
            <p className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold">
              {t('reviewer.bounty.remaining_minutes', { minutes: remainingMins })}
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-200 dark:border-white/10">
        <button
          type="button"
          disabled={isBusy}
          onClick={() => onAbandon(claim)}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer disabled:opacity-50 ${
            isDark
              ? 'border-white/15 text-gray-300 hover:bg-white/5'
              : 'border-gray-300 text-gray-700 hover:bg-gray-50'
          }`}
        >
          {t('reviewer.bounty.btn_abandon')}
        </button>

        <button
          type="button"
          onClick={() => onStart(claim)}
          className="px-4 py-1.5 rounded-xl text-xs font-bold bg-[#007b8b] hover:bg-[#00606d] dark:bg-[#00c4de] dark:hover:bg-[#38dbf1] text-white dark:text-black transition-colors cursor-pointer"
        >
          {t('reviewer.bounty.btn_start')}
        </button>
      </div>
    </div>
  )
}
