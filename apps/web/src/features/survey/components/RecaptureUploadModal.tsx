import type { ChangeEvent, FormEvent } from 'react'
import { MapPin, UploadSimple, X } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import { Modal } from '@/components/common/Modal'
import type { SurveyorRecaptureItem } from '@/api/services/reviews.service'
import { resolveImageUrl } from '@/features/product/utils/signUrlHelpers'

interface RecaptureUploadModalProps {
  selectedItem: SurveyorRecaptureItem | null
  isDark: boolean
  file: File | null
  preview: string | null
  isSubmitting: boolean
  reasonTextMap: Record<string, string>
  getReasonLabel: (reason: string) => string
  onClose: () => void
  onFileChange: (e: ChangeEvent<HTMLInputElement>) => void
  onSubmit: (e: FormEvent) => void
}

/**
 * Modal for inspecting a recapture request and uploading a replacement sign photo.
 */
export function RecaptureUploadModal({
  selectedItem,
  isDark,
  file,
  preview,
  isSubmitting,
  reasonTextMap,
  getReasonLabel,
  onClose,
  onFileChange,
  onSubmit,
}: RecaptureUploadModalProps) {
  const { t } = useTranslation('common')

  return (
    <Modal isOpen={Boolean(selectedItem)} onClose={onClose} maxWidth="max-w-lg">
      {selectedItem && (() => {
        const rawImg = selectedItem.sign_crop_url || selectedItem.best_frame_url
        const currentImgUrl = rawImg ? resolveImageUrl(rawImg, selectedItem.sign_code || undefined) : ''
        const isCompleted = Boolean(selectedItem.completed_at)
        const reasonTextClass = reasonTextMap[selectedItem.reason] || reasonTextMap.OTHER

        return (
          <div
            className={`w-full rounded-2xl border shadow-2xl text-left max-h-[88vh] overflow-hidden flex flex-col ${
              isDark ? 'bg-[#071317] border-white/15 text-white' : 'bg-white border-[#E8E4E3] text-gray-900'
            }`}
          >
            <div className="px-6 py-4 border-b border-gray-200 dark:border-white/10 flex items-start justify-between gap-3 shrink-0">
              <div>
                <h2 className="text-base font-extrabold">{t('survey.recaptures.modal_title')}</h2>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  {selectedItem.sign_code ? `${selectedItem.sign_code} • ` : ''}
                  {selectedItem.name_vi || selectedItem.name_en || t('survey.recaptures.sign_fallback')}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 cursor-pointer"
              >
                <X size={18} weight="bold" />
              </button>
            </div>

            <form onSubmit={onSubmit} className="px-6 py-5 space-y-4 overflow-y-auto flex-1">
              {currentImgUrl && (
                <div className="rounded-xl overflow-hidden border border-gray-200 dark:border-white/10 bg-black/10 max-h-48">
                  <img
                    src={currentImgUrl}
                    alt={selectedItem.sign_code || 'Recapture'}
                    className="w-full h-44 object-contain mx-auto"
                  />
                </div>
              )}

              <div
                className={`rounded-xl p-3.5 border text-xs space-y-1.5 ${
                  isDark ? 'bg-white/[0.03] border-white/10' : 'bg-gray-50 border-gray-200'
                }`}
              >
                <div className={`font-bold ${reasonTextClass}`}>
                  {getReasonLabel(selectedItem.reason)}
                </div>
                <div className="flex items-center gap-1.5 font-mono text-gray-600 dark:text-gray-300">
                  <MapPin size={13} className="text-[#007b8b] dark:text-[#00c4de] shrink-0" />
                  <span>
                    {selectedItem.latitude.toFixed(5)}, {selectedItem.longitude.toFixed(5)}
                  </span>
                </div>
                {selectedItem.note && (
                  <p className="text-gray-600 dark:text-gray-400 pt-1">{selectedItem.note}</p>
                )}
              </div>

              {!isCompleted && (
                <>
                  <div
                    className={`border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition-colors relative ${
                      isDark
                        ? 'border-white/20 hover:border-[#00c4de]/60 bg-white/5'
                        : 'border-gray-300 hover:border-[#007b8b]/60 bg-gray-50'
                    }`}
                  >
                    <input
                      type="file"
                      accept="image/*"
                      required
                      onChange={onFileChange}
                      className="absolute inset-0 opacity-0 cursor-pointer"
                    />
                    {preview ? (
                      <div className="flex flex-col items-center gap-2">
                        <img
                          src={preview}
                          alt="Recapture preview"
                          className="max-h-48 rounded-lg object-contain border border-white/15"
                        />
                        <span className="text-xs text-emerald-500 font-bold">{file?.name}</span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center py-4 text-gray-400">
                        <UploadSimple size={28} className="mb-2 text-[#007b8b] dark:text-[#00c4de]" />
                        <span className="text-xs font-bold text-gray-700 dark:text-gray-300">
                          {t('survey.recaptures.upload_cta')}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-2 border-t border-gray-200 dark:border-white/10">
                    <button
                      type="submit"
                      disabled={isSubmitting || !file}
                      className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        isDark
                          ? 'bg-[#00c4de] hover:bg-[#38dbf1] text-black disabled:opacity-40'
                          : 'bg-[#007b8b] hover:bg-[#00606d] text-white disabled:opacity-40'
                      }`}
                    >
                      {isSubmitting ? t('survey.recaptures.btn_submitting') : t('survey.recaptures.btn_submit')}
                    </button>
                  </div>
                </>
              )}
            </form>
          </div>
        )
      })()}
    </Modal>
  )
}
