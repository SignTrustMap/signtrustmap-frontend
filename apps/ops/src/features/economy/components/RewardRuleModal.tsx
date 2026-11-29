import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CircleNotch } from '@phosphor-icons/react'
import { ModalPortal } from '@/components/common/ModalPortal'
import type {
  CreateRewardRuleInput,
  RewardRuleItem,
  UpdateRewardRuleInput,
} from '@/api/services/economy.service'

const PRESET_ACTIVITY_CODES = [
  'SURVEY_REWARD',
  'REVIEW_REWARD',
  'REVALIDATION_REWARD',
  'SIGN_DECOMMISSION_REWARD',
  'HAZARD_REPORT_REWARD',
  'HAZARD_CONFIRM_REWARD',
  'DAILY_TASK_REWARD',
  'NAVIGATION_FEE',
  'CUSTOM_PROFILE_SPEND',
] as const

const CUSTOM_OPTION = '__CUSTOM__'

interface RewardRuleModalProps {
  isOpen: boolean
  editingRule: RewardRuleItem | null
  existingCodes: string[]
  isSubmitting: boolean
  onClose: () => void
  onSubmit: (payload: CreateRewardRuleInput | UpdateRewardRuleInput) => Promise<void>
}

export function RewardRuleModal({
  isOpen,
  editingRule,
  existingCodes,
  isSubmitting,
  onClose,
  onSubmit,
}: RewardRuleModalProps) {
  const { t } = useTranslation('ops')

  const [selectedActivity, setSelectedActivity] = useState<string>('SURVEY_REWARD')
  const [customCode, setCustomCode] = useState('')
  const [baseAmount, setBaseAmount] = useState('10')
  const [dailyLimit, setDailyLimit] = useState('20')
  const [isActive, setIsActive] = useState(true)
  const [validationError, setValidationError] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen) return
    setValidationError(null)
    if (editingRule) {
      setSelectedActivity(editingRule.activityType)
      setCustomCode('')
      setBaseAmount(String(editingRule.baseAmount))
      setDailyLimit(String(editingRule.dailyLimit))
      setIsActive(editingRule.isActive)
    } else {
      const availablePreset = PRESET_ACTIVITY_CODES.find((code) => !existingCodes.includes(code))
      setSelectedActivity(availablePreset ?? CUSTOM_OPTION)
      setCustomCode('')
      setBaseAmount('10')
      setDailyLimit('20')
      setIsActive(true)
    }
  }, [isOpen, editingRule, existingCodes])

  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, isSubmitting, onClose])

  if (!isOpen) return null

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    const parsedAmount = Number(baseAmount)
    const parsedLimit = Number(dailyLimit)

    if (!Number.isInteger(parsedAmount) || parsedAmount < 0) {
      setValidationError('Mức credit phải là số nguyên lớn hơn hoặc bằng 0.')
      return
    }
    if (!Number.isInteger(parsedLimit) || parsedLimit < 1) {
      setValidationError('Giới hạn mỗi ngày phải là số nguyên lớn hơn hoặc bằng 1.')
      return
    }

    if (editingRule) {
      await onSubmit({
        baseAmount: parsedAmount,
        dailyLimit: parsedLimit,
        isActive,
      })
      return
    }

    const finalCode =
      selectedActivity === CUSTOM_OPTION ? customCode.trim().toUpperCase() : selectedActivity
    if (!finalCode) {
      setValidationError('Vui lòng chọn hoặc nhập mã hoạt động.')
      return
    }

    await onSubmit({
      activityType: finalCode,
      baseAmount: parsedAmount,
      dailyLimit: parsedLimit,
      isActive,
    })
  }

  const editingActivityLabel = editingRule
    ? t(`economy.activities.${editingRule.activityType}`, {
        defaultValue: editingRule.activityType,
      })
    : ''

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
        <div className="px-6 py-4 border-b border-[#E8E4E3] dark:border-white/10">
          <h3 className="text-base font-semibold text-gray-900 dark:text-white">
            {editingRule ? t('economy.modal_edit_rule_title') : t('economy.modal_add_rule_title')}
          </h3>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {editingRule ? (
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
          ) : (
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-200">
                {t('economy.lbl_activity_select')}
              </label>
              <select
                value={selectedActivity}
                onChange={(e) => setSelectedActivity(e.target.value)}
                disabled={isSubmitting}
                className="w-full rounded-xl border border-[#E8E4E3] dark:border-white/15 bg-white dark:bg-[#081115] px-3.5 py-2.5 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007b8b]/40 focus:border-[#007b8b]"
              >
                {PRESET_ACTIVITY_CODES.map((code) => (
                  <option key={code} value={code}>
                    {t(`economy.activities.${code}`, { defaultValue: code })}
                  </option>
                ))}
                <option value={CUSTOM_OPTION}>{t('economy.opt_custom_activity')}</option>
              </select>

              {selectedActivity === CUSTOM_OPTION && (
                <div className="pt-2 space-y-1.5">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-200">
                    {t('economy.lbl_custom_activity_code')}
                  </label>
                  <input
                    type="text"
                    value={customCode}
                    onChange={(e) => setCustomCode(e.target.value)}
                    placeholder={t('economy.ph_custom_activity_code')}
                    disabled={isSubmitting}
                    className="w-full rounded-xl border border-[#E8E4E3] dark:border-white/15 bg-white dark:bg-[#081115] px-3.5 py-2.5 text-sm font-mono uppercase text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007b8b]/40 focus:border-[#007b8b]"
                  />
                </div>
              )}
            </div>
          )}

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
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl border border-[#E8E4E3] dark:border-white/15 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors disabled:opacity-50"
            >
              {t('economy.btn_cancel')}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#007b8b] hover:bg-[#006977] text-sm font-medium text-white transition-colors disabled:opacity-60"
            >
              {isSubmitting && <CircleNotch className="h-4 w-4 animate-spin" />}
              <span>{t('economy.btn_confirm')}</span>
            </button>
          </div>
        </form>
      </div>
      </div>
    </ModalPortal>
  )
}
