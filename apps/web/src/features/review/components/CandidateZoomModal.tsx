import { X } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import { Modal } from '@/components/common/Modal'

interface CandidateZoomModalProps {
  isOpen: boolean
  isDark: boolean
  code: string
  suggestedName: string
  imageUrl?: string
  onClose: () => void
}

/**
 * Full-resolution image zoom modal for CandidateWorkspaceCard.
 */
export function CandidateZoomModal({
  isOpen,
  isDark,
  code,
  suggestedName,
  imageUrl,
  onClose,
}: CandidateZoomModalProps) {
  const { t } = useTranslation('common')

  return (
    <Modal isOpen={isOpen && Boolean(imageUrl)} onClose={onClose} maxWidth="max-w-4xl" topSpacing="py-6 sm:py-8">
      <div className={`p-4 sm:p-5 rounded-2xl border shadow-2xl ${isDark ? 'bg-[#071317] border-white/15' : 'bg-white border-gray-200'}`}>
        <div className="flex items-center justify-between pb-3 border-b border-gray-200 dark:border-white/10 mb-3">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-lg text-xs font-mono font-bold bg-red-100 dark:bg-red-500/20 text-red-950 dark:text-red-300 border border-red-300 dark:border-red-500/30">
              {code}
            </span>
            <h4 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white">
              {suggestedName}
            </h4>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`p-2 rounded-xl border transition-colors cursor-pointer ${
              isDark
                ? 'border-white/10 hover:bg-white/10 text-gray-300 hover:text-white'
                : 'border-gray-200 hover:bg-gray-100 text-gray-600 hover:text-gray-900'
            }`}
            title={t('reviewer.close_esc')}
          >
            <X size={18} weight="bold" />
          </button>
        </div>
        <div className="max-h-[75vh] overflow-hidden flex items-center justify-center rounded-xl bg-black/5 dark:bg-black/40">
          <img src={imageUrl} alt={suggestedName} className="max-h-[75vh] w-auto object-contain rounded-lg" />
        </div>
      </div>
    </Modal>
  )
}
