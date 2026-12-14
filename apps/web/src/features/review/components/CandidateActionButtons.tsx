import {
  CheckCircle,
  XCircle,
  Flag,
  ArrowBendUpRight,
  CircleNotch,
} from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'

interface CandidateActionButtonsProps {
  isDark: boolean
  isSubmitting: boolean
  isFarGps: boolean
  submittingAction?: 'approve' | 'reject' | 'skip' | 'flag' | null
  hasSkip: boolean
  hasFlag: boolean
  onApprove: () => void
  onDecline: () => void
  onSkip?: () => void
  onFlag?: () => void
}

/**
 * Primary (Approve / Decline) and secondary (Skip / Flag) action buttons for CandidateWorkspaceCard.
 */
export function CandidateActionButtons({
  isDark,
  isSubmitting,
  isFarGps,
  submittingAction,
  hasSkip,
  hasFlag,
  onApprove,
  onDecline,
  onSkip,
  onFlag,
}: CandidateActionButtonsProps) {
  const { t } = useTranslation('common')

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          disabled={isSubmitting || isFarGps}
          onClick={onApprove}
          className={`py-3.5 px-4 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] shadow-xs ${
            isSubmitting || isFarGps ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
          } ${
            isDark
              ? 'bg-[#00c4de] hover:bg-[#00b2ca] text-gray-950 font-extrabold'
              : 'bg-[#007b8b] hover:bg-[#006876] text-white'
          }`}
        >
          {isSubmitting && submittingAction === 'approve' ? (
            <CircleNotch size={18} className="animate-spin" />
          ) : (
            <CheckCircle size={18} weight="bold" />
          )}
          <span>
            {isSubmitting && submittingAction === 'approve'
              ? t('reviewer.btn_approving')
              : t('reviewer.btn_approve')}
          </span>
        </button>

        <button
          type="button"
          disabled={isSubmitting || isFarGps}
          onClick={onDecline}
          className={`py-3.5 px-4 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all border active:scale-[0.98] shadow-xs ${
            isSubmitting || isFarGps ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
          } ${
            isDark
              ? 'bg-red-500/10 hover:bg-red-500/20 border-red-500/30 text-red-300'
              : 'bg-red-50 hover:bg-red-100 border-red-200 text-red-700'
          }`}
        >
          {isSubmitting && submittingAction === 'reject' ? (
            <CircleNotch size={18} className="animate-spin" />
          ) : (
            <XCircle size={18} weight="bold" />
          )}
          <span>
            {isSubmitting && submittingAction === 'reject'
              ? t('reviewer.btn_declining')
              : t('reviewer.btn_reject')}
          </span>
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {hasSkip && onSkip && (
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onSkip}
            className={`py-2.5 px-3 rounded-xl border font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs active:scale-[0.98] ${
              isSubmitting ? 'opacity-80 cursor-not-allowed' : ''
            } ${
              isDark
                ? 'bg-white/5 hover:bg-white/10 border-white/10 text-gray-300'
                : 'bg-white hover:bg-gray-100 border-gray-200 text-gray-700'
            }`}
          >
            {isSubmitting && submittingAction === 'skip' ? (
              <CircleNotch size={15} className="animate-spin" />
            ) : (
              <ArrowBendUpRight size={15} weight="bold" />
            )}
            <span>{t('reviewer.btn_skip')}</span>
          </button>
        )}

        {hasFlag && onFlag && (
          <button
            type="button"
            disabled={isSubmitting || isFarGps}
            onClick={onFlag}
            className={`py-2.5 px-3 rounded-xl border font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow-xs active:scale-[0.98] ${
              isSubmitting || isFarGps ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
            } ${
              isDark
                ? 'bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/30 text-amber-300'
                : 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-900'
            }`}
          >
            {isSubmitting && submittingAction === 'flag' ? (
              <CircleNotch size={15} className="animate-spin" />
            ) : (
              <Flag size={15} weight="bold" />
            )}
            <span>
              {isSubmitting && submittingAction === 'flag'
                ? t('reviewer.btn_flagging')
                : t('reviewer.btn_flag')}
            </span>
          </button>
        )}
      </div>
    </div>
  )
}
