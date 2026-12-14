import { PencilSimple, X, MapPin, Clock } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import { Modal } from '@/components/common/Modal'
import type { SurveySubmission } from '@shared/types'

interface ReturnedSubmissionModalProps<T extends SurveySubmission> {
  item: T | null
  isDark: boolean
  statusMeta: { label: string; textClass: string } | null
  canAnnotate: boolean
  onClose: () => void
  onAnnotate: (id: string) => void
}

/**
 * Detail modal for inspecting or starting annotation on a returned survey submission.
 */
export function ReturnedSubmissionModal<T extends SurveySubmission>({
  item,
  isDark,
  statusMeta,
  canAnnotate,
  onClose,
  onAnnotate,
}: ReturnedSubmissionModalProps<T>) {
  const { t } = useTranslation('common')

  return (
    <Modal isOpen={Boolean(item)} onClose={onClose} maxWidth="max-w-lg">
      {item && statusMeta && (
        <div
          className={`rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[88vh] text-left ${
            isDark ? 'bg-[#071317] border-white/10 text-gray-100' : 'bg-white border-[#E8E4E3] text-gray-900'
          }`}
        >
          <div className="px-6 py-4 border-b border-gray-200 dark:border-white/10 flex items-center justify-between gap-3 shrink-0">
            <div>
              <h2 className="text-base font-extrabold">{t('survey.returned.modal_title')}</h2>
              <p className="text-xs font-mono text-gray-500 dark:text-gray-400">
                #{item.id.slice(0, 10)}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>

          <div className="px-6 py-5 space-y-4 overflow-y-auto flex-1 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className={`font-bold ${statusMeta.textClass}`}>{statusMeta.label}</span>
              <span className="text-gray-500 dark:text-gray-400 flex items-center gap-1 font-mono">
                <Clock size={13} />
                <span>{new Date(item.createdAt).toLocaleString('vi-VN')}</span>
              </span>
            </div>

            <div
              className={`rounded-xl p-4 space-y-2 border ${
                isDark ? 'bg-white/[0.03] border-white/10' : 'bg-gray-50 border-gray-200'
              }`}
            >
              <div className="font-bold text-sm text-gray-900 dark:text-white">
                {item.note || t('survey.returned.item_default_title')}
              </div>
              {item.latitude != null && item.longitude != null && (
                <div className="flex items-center gap-1.5 font-mono text-gray-600 dark:text-gray-300">
                  <MapPin size={14} className="text-[#007b8b] dark:text-[#00c4de] shrink-0" />
                  <span>
                    {Number(item.latitude).toFixed(5)}, {Number(item.longitude).toFixed(5)}
                  </span>
                </div>
              )}
            </div>

            {canAnnotate && (
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => onAnnotate(item.id)}
                  className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    isDark
                      ? 'bg-[#00c4de] hover:bg-[#38dbf1] text-black'
                      : 'bg-[#007b8b] hover:bg-[#00606d] text-white'
                  }`}
                >
                  <PencilSimple size={14} weight="bold" />
                  <span>{t('survey.returned.btn_annotate')}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  )
}
