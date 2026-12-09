import { useState } from 'react'
import { X, BookOpen, WarningCircle } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import { Modal } from '@/components/common/Modal'
import { Button } from '@shared/ui'
import { TrafficSignGraphic } from '@/features/catalog/components/TrafficSignGraphic'

export type DeclineReasonKey =
  | 'Sign Not Found'
  | 'Incorrect Sign Type'
  | 'Too Poor Image Quality'
  | 'Duplicate Submission'
  | 'Other'

const QUICK_REMEDY_SIGNS = [
  { code: 'P.103a', nameVi: 'Cấm xe ô tô' },
  { code: 'P.103b', nameVi: 'Cấm xe ô tô rẽ phải' },
  { code: 'P.130', nameVi: 'Cấm dừng xe và đỗ xe' },
  { code: 'P.131b', nameVi: 'Cấm đỗ xe ngày lẻ' },
]

interface DeclineCandidateModalProps {
  isOpen: boolean
  onClose: () => void
  candidateId: string
  signCode: string
  isDark: boolean
  onConfirmDecline: (reason: string, detail?: string) => void
  onSelectRemedySign?: (signCode: string) => void
  onOpenCatalog: () => void
  isSubmitting?: boolean
}

export function DeclineCandidateModal({
  isOpen,
  onClose,
  candidateId,
  signCode,
  isDark,
  onConfirmDecline,
  onSelectRemedySign,
  onOpenCatalog,
  isSubmitting = false,
}: DeclineCandidateModalProps) {
  const { t } = useTranslation('common')
  const [selectedReason, setSelectedReason] = useState<DeclineReasonKey | null>(null)
  const [selectedRemedyCode, setSelectedRemedyCode] = useState<string | null>(null)
  const [detail, setDetail] = useState('')

  if (!isOpen) return null

  const reasons: Array<{ key: DeclineReasonKey; label: string }> = [
    {
      key: 'Sign Not Found',
      label: t('reviewer.decline_not_found'),
    },
    {
      key: 'Incorrect Sign Type',
      label: t('reviewer.decline_incorrect_type'),
    },
    {
      key: 'Too Poor Image Quality',
      label: t('reviewer.decline_poor_quality'),
    },
    {
      key: 'Duplicate Submission',
      label: t('reviewer.decline_duplicate'),
    },
    {
      key: 'Other',
      label: t('reviewer.decline_other'),
    },
  ]

  const isOther = selectedReason === 'Other'
  const canConfirm = Boolean(
    selectedRemedyCode || (selectedReason && (!isOther || detail.trim().length > 0))
  )

  const handleConfirm = () => {
    if (!canConfirm || isSubmitting) return

    if (selectedRemedyCode && onSelectRemedySign) {
      onSelectRemedySign(selectedRemedyCode)
      setSelectedRemedyCode(null)
      setSelectedReason(null)
      setDetail('')
      return
    }

    if (selectedReason) {
      onConfirmDecline(selectedReason, detail.trim() || undefined)
      setSelectedReason(null)
      setDetail('')
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} maxWidth="max-w-lg" topSpacing="pt-8 sm:pt-12">
      <div
        className={`rounded-2xl border p-6 space-y-5 shadow-2xl transition-colors text-left ${
          isDark
            ? 'bg-[#071317] border-white/10 text-gray-100'
            : 'bg-white border-[#E8E4E3] text-gray-900'
        }`}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-gray-100 dark:border-white/10">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="p-1.5 rounded-lg bg-rose-500/10 text-rose-500 dark:bg-rose-500/15 dark:text-rose-400">
                <WarningCircle size={18} weight="fill" />
              </span>
              <h3 className="font-extrabold text-base sm:text-lg text-gray-900 dark:text-white">
                {t('reviewer.decline_modal_title')}
              </h3>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 font-mono">
              #{candidateId.length > 12 ? candidateId.slice(0, 8) : candidateId} · {signCode}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl border border-gray-200 dark:border-white/10 text-gray-400 hover:text-gray-600 dark:hover:text-white cursor-pointer transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Section 1: Suggested signs (from mobile) */}
        <div className="space-y-2.5">
          <span className="text-xs font-bold text-[#007b8b] dark:text-[#00c4de] block">
            {t('reviewer.suggest_sign_title')}
          </span>
          <div className="grid grid-cols-2 gap-2.5">
            {QUICK_REMEDY_SIGNS.map((item) => {
              const isSelected = selectedRemedyCode === item.code
              return (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => {
                    setSelectedRemedyCode(item.code)
                    setSelectedReason(null)
                  }}
                  className={`p-3 rounded-xl border flex flex-col items-center text-center gap-1.5 transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[#007b8b] bg-[#007b8b]/10 dark:border-[#00c4de] dark:bg-[#00c4de]/10'
                      : isDark
                        ? 'border-white/10 bg-white/[0.02] hover:bg-white/[0.05]'
                        : 'border-gray-200 bg-gray-50/70 hover:bg-white hover:shadow-xs'
                  }`}
                >
                  <TrafficSignGraphic sign={{ code: item.code }} size={44} />
                  <span className="text-xs font-mono font-extrabold text-gray-900 dark:text-white">
                    {item.code}
                  </span>
                  <span className="text-[11px] font-medium text-[#007b8b] dark:text-[#00c4de] line-clamp-1">
                    {item.nameVi}
                  </span>
                </button>
              )
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              onClose()
              onOpenCatalog()
            }}
            className={`w-full py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              isDark
                ? 'border-white/10 bg-white/[0.03] hover:bg-white/[0.07] text-gray-200'
                : 'border-gray-200 bg-white hover:bg-gray-50 text-gray-800'
            }`}
          >
            <BookOpen size={14} weight="bold" />
            <span>{t('reviewer.btn_browse_full_catalog')}</span>
          </button>
        </div>

        {/* Section 2: Direct decline reasons (exact mobile options) */}
        <div className="space-y-2">
          <span className="text-xs font-bold text-[#007b8b] dark:text-[#00c4de] block">
            {t('reviewer.decline_direct_title')}
          </span>

          <div className="space-y-1.5">
            {reasons.map((r) => {
              const isSelected = selectedReason === r.key
              return (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => {
                    setSelectedReason(r.key)
                    setSelectedRemedyCode(null)
                  }}
                  className={`w-full px-3.5 py-2.5 rounded-xl border flex items-center gap-3 text-left transition-all cursor-pointer ${
                    isSelected
                      ? isDark
                        ? 'bg-rose-500/10 border-rose-500 text-white'
                        : 'bg-rose-50/70 border-rose-500 text-gray-900'
                      : isDark
                        ? 'bg-white/[0.02] border-white/10 hover:bg-white/[0.05] text-gray-300'
                        : 'bg-gray-50/70 border-gray-200 hover:bg-gray-100/70 text-gray-800'
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                      isSelected
                        ? 'border-rose-500 bg-rose-500'
                        : 'border-gray-400 dark:border-gray-600'
                    }`}
                  >
                    {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                  </div>
                  <span className="text-xs sm:text-sm font-semibold">{r.label}</span>
                </button>
              )
            })}
          </div>

          {isOther && (
            <textarea
              rows={2}
              value={detail}
              onChange={(e) => setDetail(e.target.value)}
              placeholder={t('reviewer.decline_other_placeholder')}
              className={`w-full mt-2 px-3 py-2 rounded-xl border text-xs focus:outline-none ${
                isDark
                  ? 'bg-black/40 border-white/15 text-white placeholder:text-gray-500'
                  : 'bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-400'
              }`}
            />
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end pt-2 border-t border-gray-100 dark:border-white/10">
          <Button
            variant={selectedRemedyCode ? 'primary' : 'danger'}
            size="sm"
            onClick={handleConfirm}
            disabled={!canConfirm || isSubmitting}
          >
            {isSubmitting
              ? t('reviewer.btn_submitting')
              : selectedRemedyCode
                ? t('reviewer.btn_confirm_select')
                : t('reviewer.btn_confirm_decline')}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
