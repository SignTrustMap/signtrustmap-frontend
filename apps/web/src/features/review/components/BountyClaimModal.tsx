import type { RefObject } from 'react'
import { X, WarningCircle } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import { Modal } from '@/components/common/Modal'
import type { BountyQuestItem } from '@/api/services/reviews.service'
import { ReviewSignThumbnail } from './ReviewSignThumbnail'

interface BountyClaimModalProps {
  quest: BountyQuestItem | null
  isDark: boolean
  claimingId: string | null
  modalMapRef: RefObject<HTMLDivElement | null>
  formatDistance: (meters?: number | null) => string | null
  onClose: () => void
  onConfirm: () => void
}

/**
 * Confirmation modal displaying quest details, mini-map location, and time limit before claiming.
 */
export function BountyClaimModal({
  quest,
  isDark,
  claimingId,
  modalMapRef,
  formatDistance,
  onClose,
  onConfirm,
}: BountyClaimModalProps) {
  const { t } = useTranslation('common')

  return (
    <Modal isOpen={Boolean(quest)} onClose={onClose} maxWidth="max-w-lg">
      {quest && (
        <div
          className={`w-full rounded-2xl border p-6 shadow-2xl text-left ${
            isDark
              ? 'bg-[#071317] border-white/15 text-white'
              : 'bg-white border-[#E8E4E3] text-gray-900'
          }`}
        >
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-gray-200 dark:border-white/10">
            <h2 className="text-lg font-bold">{t('reviewer.bounty.modal_claim_title')}</h2>
            <button
              type="button"
              disabled={Boolean(claimingId)}
              onClick={onClose}
              className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-white cursor-pointer"
            >
              <X size={18} weight="bold" />
            </button>
          </div>

          <div className="mt-4 space-y-4">
            <div
              className={`p-3.5 rounded-xl border flex items-center gap-3.5 ${
                isDark ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-gray-200'
              }`}
            >
              <ReviewSignThumbnail
                cropUrl={quest.signCropUrl}
                frameUrl={quest.bestFrameUrl}
                signCode={quest.signCode}
                alt={quest.signName || quest.title}
                isDark={isDark}
              />
              <div className="min-w-0 flex-1 space-y-1">
                <h3 className="text-sm font-bold text-gray-900 dark:text-white line-clamp-2">
                  {quest.signName || quest.title}
                </h3>
                {quest.signCode && (
                  <p className="text-xs text-gray-500 dark:text-gray-400 font-mono">
                    {t('reviewer.bounty.modal_sign_code', { code: quest.signCode })}
                  </p>
                )}
                <p className="text-xs font-bold text-[#007b8b] dark:text-[#00c4de]">
                  {t('reviewer.bounty.modal_reward', {
                    points:
                      quest.totalRewardCredits ??
                      quest.baseRewardCredits + (quest.escalatedBonusCredits || 0),
                  })}
                </p>
              </div>
            </div>

            {quest.latitude != null && quest.longitude != null && (
              <div className="relative h-44 rounded-xl overflow-hidden border border-gray-200 dark:border-white/10">
                <div ref={modalMapRef} className="w-full h-full z-0" />
                <div
                  className={`absolute bottom-2.5 left-2.5 z-[400] px-3 py-1 rounded-lg text-xs font-bold border shadow-sm ${
                    isDark
                      ? 'bg-[#071317]/90 border-white/15 text-white'
                      : 'bg-white/95 border-gray-200 text-gray-900'
                  }`}
                >
                  {quest.distanceMeters != null
                    ? t('reviewer.bounty.modal_distance_from_you', {
                        distance: formatDistance(quest.distanceMeters),
                      })
                    : quest.displayAddress || quest.roadName || quest.nearestLocation || '—'}
                </div>
              </div>
            )}

            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-2.5 text-xs text-amber-700 dark:text-amber-300">
              <WarningCircle size={18} weight="bold" className="shrink-0 mt-0.5 text-amber-500" />
              <p className="leading-relaxed">
                {t('reviewer.bounty.modal_warning', {
                  minutes: quest.timeLimitMinutes || 120,
                })}
              </p>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-gray-200 dark:border-white/10">
              <button
                type="button"
                disabled={Boolean(claimingId)}
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-gray-500 hover:text-gray-800 dark:hover:text-gray-200 cursor-pointer"
              >
                {t('reviewer.bounty.modal_btn_skip')}
              </button>
              <button
                type="button"
                disabled={Boolean(claimingId)}
                onClick={onConfirm}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-[#007b8b] hover:bg-[#00606d] dark:bg-[#00c4de] dark:hover:bg-[#38dbf1] text-white dark:text-black transition-colors cursor-pointer disabled:opacity-50"
              >
                {claimingId
                  ? t('reviewer.bounty.btn_claiming')
                  : t('reviewer.bounty.modal_btn_confirm')}
              </button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}
