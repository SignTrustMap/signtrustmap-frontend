import {
  CheckCircle,
  ClockCounterClockwise,
  Trash,
  Question,
  Prohibit,
  ArrowLeft,
  ArrowRight,
} from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'

interface RevalActionFooterProps {
  isDark: boolean
  canPrev: boolean
  canNext: boolean
  onAction: (action: 'confirm' | 'update' | 'retire' | 'unclear' | 'invalid') => void
  onPrev: () => void
  onNext: () => void
}

/**
 * Revalidation action buttons and prev/next navigation footer for RevalidationWorkspacePanel.
 */
export function RevalActionFooter({
  isDark,
  canPrev,
  canNext,
  onAction,
  onPrev,
  onNext,
}: RevalActionFooterProps) {
  const { t } = useTranslation('common')

  return (
    <>
      <div className="px-6 sm:px-8 pb-6 pt-2">
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <button
            type="button"
            onClick={() => onAction('confirm')}
            className="py-3 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-md shadow-emerald-500/20 active:scale-95 transition-all cursor-pointer"
          >
            <CheckCircle size={16} />
            <span>{t('reviewer.btn_reval_confirm')}</span>
            <kbd className="px-1.5 py-0.5 rounded bg-black/20 text-[10px] font-mono">C</kbd>
          </button>

          <button
            type="button"
            onClick={() => onAction('update')}
            className="py-3 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-black font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-md shadow-amber-500/20 active:scale-95 transition-all cursor-pointer"
          >
            <ClockCounterClockwise size={16} />
            <span>{t('reviewer.btn_reval_update')}</span>
            <kbd className="px-1.5 py-0.5 rounded bg-black/20 text-[10px] font-mono">U</kbd>
          </button>

          <button
            type="button"
            onClick={() => onAction('retire')}
            className="py-3 px-3 rounded-xl bg-red-500 hover:bg-red-600 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-md shadow-red-500/20 active:scale-95 transition-all cursor-pointer"
          >
            <Trash size={16} />
            <span>{t('reviewer.btn_reval_retire')}</span>
            <kbd className="px-1.5 py-0.5 rounded bg-black/20 text-[10px] font-mono">D</kbd>
          </button>

          <button
            type="button"
            onClick={() => onAction('unclear')}
            className={`py-3 px-3 rounded-xl border font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              isDark
                ? 'bg-white/5 hover:bg-white/10 border-white/10 text-gray-300'
                : 'bg-gray-100 hover:bg-gray-200 border-gray-200 text-gray-800'
            }`}
          >
            <Question size={16} className="text-cyan-400" />
            <span>{t('reviewer.btn_reval_unclear')}</span>
            <kbd className="px-1.5 py-0.5 rounded bg-black/20 text-[10px] font-mono">?</kbd>
          </button>

          <button
            type="button"
            onClick={() => onAction('invalid')}
            className={`py-3 px-3 rounded-xl border font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all cursor-pointer col-span-2 sm:col-span-1 ${
              isDark
                ? 'bg-white/5 hover:bg-white/10 border-white/10 text-rose-400'
                : 'bg-gray-100 hover:bg-gray-200 border-gray-200 text-rose-700'
            }`}
          >
            <Prohibit size={16} />
            <span>{t('reviewer.btn_reval_invalid')}</span>
            <kbd className="px-1.5 py-0.5 rounded bg-black/20 text-[10px] font-mono">X</kbd>
          </button>
        </div>
      </div>

      <div
        className={`px-6 sm:px-8 py-3.5 border-t flex items-center justify-between text-xs ${
          isDark ? 'border-white/10 bg-white/[0.02]' : 'border-gray-100 bg-gray-50/50'
        }`}
      >
        <button
          type="button"
          disabled={!canPrev}
          onClick={onPrev}
          className="px-3.5 py-1.5 rounded-lg border border-white/10 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer font-semibold"
        >
          <ArrowLeft size={14} />
          <span>{t('reviewer.btn_prev')}</span>
        </button>

        <span className="text-gray-400 font-mono hidden sm:inline">
          {t('reviewer.reval_hotkey_tip')}
        </span>

        <button
          type="button"
          disabled={!canNext}
          onClick={onNext}
          className="px-3.5 py-1.5 rounded-lg border border-white/10 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer font-semibold"
        >
          <span>{t('reviewer.btn_next')}</span>
          <ArrowRight size={14} />
        </button>
      </div>
    </>
  )
}
