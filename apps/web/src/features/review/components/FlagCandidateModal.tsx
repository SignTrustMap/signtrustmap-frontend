import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Flag, X } from '@phosphor-icons/react'
import { useTheme } from '@/context/ThemeContext'
import { Modal } from '@/components/common/Modal'
import { Button } from '@shared/ui'
import type { FlagReasonCode } from '@/features/review/types'

export type MobileReportIssueType = 'missing_type' | 'other'

interface FlagCandidateModalProps {
  isOpen: boolean
  onClose: () => void
  candidateId: string
  signCode: string
  isDark?: boolean
  onConfirmFlag: (reason: FlagReasonCode, notes: string, issueType?: MobileReportIssueType) => void
  isSubmitting?: boolean
}

export function FlagCandidateModal({
  isOpen,
  onClose,
  candidateId,
  signCode,
  isDark: propIsDark,
  onConfirmFlag,
  isSubmitting = false,
}: FlagCandidateModalProps) {
  const { t } = useTranslation('common')
  const { isDark: themeDark } = useTheme()
  const isDark = propIsDark !== undefined ? propIsDark : themeDark

  const [issueType, setIssueType] = useState<MobileReportIssueType>('missing_type')
  const [notes, setNotes] = useState('')

  if (!isOpen) return null

  const options: Array<{ id: MobileReportIssueType; label: string }> = [
    {
      id: 'missing_type',
      label: t('reviewer.report_missing_type'),
    },
    {
      id: 'other',
      label: t('reviewer.report_other_issue'),
    },
  ]

  const isOther = issueType === 'other'
  const canSubmit = !isSubmitting && (!isOther || notes.trim().length > 0)

  const handleSubmit = () => {
    if (!canSubmit) return
    const mappedReason = (
      issueType === 'missing_type' ? 'qcvn_non_compliant' : 'other'
    ) as FlagReasonCode
    const finalNote = notes.trim()
    onConfirmFlag(mappedReason, finalNote, issueType)
    setNotes('')
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} maxWidth="max-w-lg" topSpacing="pt-10 sm:pt-16">
      <div
        className={`rounded-2xl border p-6 space-y-5 shadow-2xl transition-colors text-left ${
          isDark ? 'bg-[#071317] border-white/10 text-gray-100' : 'bg-white border-[#E8E4E3] text-gray-900'
        }`}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-gray-100 dark:border-white/10">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="p-1.5 rounded-lg bg-amber-500/10 text-amber-500 dark:bg-amber-400/15 dark:text-amber-400">
                <Flag size={18} weight="fill" />
              </span>
              <h3 className="font-extrabold text-base sm:text-lg text-gray-900 dark:text-white">
                {t('reviewer.flag_modal_title')}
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

        {/* Mobile-parity 2 Radio Options */}
        <div className="space-y-2.5">
          {options.map((opt) => {
            const isSelected = issueType === opt.id
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setIssueType(opt.id)}
                className={`w-full px-4 py-3 rounded-xl border flex items-center justify-between gap-3 text-left transition-all cursor-pointer ${
                  isSelected
                    ? isDark
                      ? 'bg-[#00c4de]/10 border-[#00c4de] text-white'
                      : 'bg-teal-50/70 border-[#007b8b] text-gray-900'
                    : isDark
                      ? 'bg-white/[0.02] border-white/10 hover:bg-white/[0.05] text-gray-300'
                      : 'bg-gray-50/70 border-gray-200 hover:bg-gray-100/70 text-gray-800'
                }`}
              >
                <span className="text-xs sm:text-sm font-bold">{opt.label}</span>
                <div
                  className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                    isSelected
                      ? isDark
                        ? 'border-[#00c4de] bg-[#00c4de]'
                        : 'border-[#007b8b] bg-[#007b8b]'
                      : 'border-gray-400 dark:border-gray-600'
                  }`}
                >
                  {isSelected && (
                    <div className={`w-1.5 h-1.5 rounded-full ${isDark ? 'bg-black' : 'bg-white'}`} />
                  )}
                </div>
              </button>
            )
          })}

          {isOther && (
            <div className="pt-2 space-y-1.5">
              <label className="text-xs font-bold text-gray-700 dark:text-gray-300 block">
                {t('reviewer.flag_notes_label')}{' '}
                <span className="text-rose-500">*</span>
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                placeholder={t('reviewer.flag_notes_placeholder')}
                className={`w-full p-3 text-xs rounded-xl border outline-none transition-all ${
                  isDark
                    ? 'bg-black/40 border-white/15 text-white placeholder-gray-500 focus:border-[#00c4de]'
                    : 'bg-white border-gray-300 text-gray-900 placeholder-gray-400 focus:border-[#007b8b]'
                }`}
              />
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="flex items-center justify-end pt-3 border-t border-gray-100 dark:border-white/10">
          <Button
            variant="primary"
            size="md"
            disabled={!canSubmit}
            isLoading={isSubmitting}
            onClick={handleSubmit}
          >
            {isSubmitting
              ? t('reviewer.btn_flagging')
              : t('reviewer.btn_confirm_flag')}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
