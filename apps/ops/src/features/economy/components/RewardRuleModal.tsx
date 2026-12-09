import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CircleNotch, X } from '@phosphor-icons/react'
import { ModalPortal } from '@/components/common/ModalPortal'
import type {
  RewardRuleItem,
  UpdateRewardRuleInput,
} from '@/api/services/economy.service'

interface RewardRuleModalProps {
  isOpen: boolean
  editingRule: RewardRuleItem | null
  isSubmitting: boolean
  onClose: () => void
  onSubmit: (payload: UpdateRewardRuleInput) => Promise<void>
}

export function RewardRuleModal({
  isOpen,
  editingRule,
  isSubmitting,
  onClose,
  onSubmit,
}: RewardRuleModalProps) {
  const { t, i18n } = useTranslation('ops')

  const [baseAmount, setBaseAmount] = useState('10')
  const [dailyLimit, setDailyLimit] = useState('20')
  const [isActive, setIsActive] = useState(true)
  const [validationError, setValidationError] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen || !editingRule) return
    setValidationError(null)
    setBaseAmount(String(editingRule.baseAmount))
    setDailyLimit(String(editingRule.dailyLimit))
    setIsActive(editingRule.isActive)
  }, [isOpen, editingRule])

  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, isSubmitting, onClose])

  if (!isOpen || !editingRule) return null

  const hasChanges =
    baseAmount !== String(editingRule.baseAmount) ||
    dailyLimit !== String(editingRule.dailyLimit) ||
    isActive !== editingRule.isActive

  const handleReset = () => {
    setValidationError(null)
    setBaseAmount(String(editingRule.baseAmount))
    setDailyLimit(String(editingRule.dailyLimit))
    setIsActive(editingRule.isActive)
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!hasChanges) return
    const parsedAmount = Number(baseAmount)
    const parsedLimit = Number(dailyLimit)

    if (!Number.isInteger(parsedAmount) || parsedAmount < 0) {
      setValidationError(t('ops:economy_i18n.err_invalid_base_amount'))
      return
    }
    if (!Number.isInteger(parsedLimit) || parsedLimit < 1) {
      setValidationError(t('ops:economy_i18n.err_invalid_daily_limit'))
      return
    }

    await onSubmit({
      baseAmount: parsedAmount,
      dailyLimit: parsedLimit,
      isActive,
    })
  }

  const activityKey = `economy.activities.${editingRule.activityType}`
  const editingActivityLabel = i18n.exists(`ops:${activityKey}`)
    ? t(activityKey)
    : editingRule.activityType

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        onClick={() => {
          if (!isSubmitting) onClose()
        }}
      >
        <div
          className="w-full max-w-md rounded-2xl border border-[#E8E4E3] dark:border-white/10 bg-white dark:bg-[#0A171C] shadow-xl overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#E8E4E3] dark:border-white/10">
            <h3 className="text-base font-semibold text-gray-900 dark:text-white">
              {t('economy.modal_edit_rule_title')}
            </h3>
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              aria-label={t('ops:economy_i18n.aria_close')}
              className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-white/10 dark:hover:text-gray-200 transition-colors disabled:opacity-50"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div className="rounded-xl border border-[#E8E4E3] dark:border-white/10 bg-gray-50 dark:bg-white/[0.03] px-3.5 py-2.5">
              <div className="text-xs font-medium text-gray-500 dark:text-gray-400">
                {t('economy.lbl_activity_type')}
              </div>
              <div className="mt-0.5 text-sm font-semibold text-gray-900 dark:text-white">
                {editingActivityLabel}
              </div>
              <div className="mt-0.5 font-mono text-xs text-gray-500 dark:text-gray-400">
                {editingRule.activityType}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-200">
                  {t('economy.lbl_base_amount')}
                </label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={baseAmount}
                  onChange={(e) => setBaseAmount(e.target.value)}
                  disabled={isSubmitting}
                  className="w-full rounded-xl border border-[#E8E4E3] dark:border-white/15 bg-white dark:bg-[#081115] px-3.5 py-2.5 text-sm font-medium tabular-nums text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007b8b]/40 focus:border-[#007b8b]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-200">
                  {t('economy.lbl_daily_limit')}
                </label>
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={dailyLimit}
                  onChange={(e) => setDailyLimit(e.target.value)}
                  disabled={isSubmitting}
                  className="w-full rounded-xl border border-[#E8E4E3] dark:border-white/15 bg-white dark:bg-[#081115] px-3.5 py-2.5 text-sm font-medium tabular-nums text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007b8b]/40 focus:border-[#007b8b]"
                />
              </div>
            </div>

            <label className="flex items-center justify-between rounded-xl border border-[#E8E4E3] dark:border-white/10 px-3.5 py-2.5 cursor-pointer">
              <span className="text-sm font-medium text-gray-700 dark:text-gray-200">
                {t('economy.lbl_rule_active_toggle')}
              </span>
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                disabled={isSubmitting}
                className="h-4 w-4 rounded border-gray-300 text-[#007b8b] focus:ring-[#007b8b]"
              />
            </label>

            {validationError && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">{validationError}</p>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleReset}
                disabled={isSubmitting || !hasChanges}
                className="px-4 py-2 rounded-xl border border-[#E8E4E3] dark:border-white/15 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {t('economy.btn_reset')}
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !hasChanges}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#007b8b] hover:bg-[#006977] text-sm font-medium text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting && <CircleNotch className="h-4 w-4 animate-spin" />}
                <span>{t('economy.btn_update')}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </ModalPortal>
  )
}
