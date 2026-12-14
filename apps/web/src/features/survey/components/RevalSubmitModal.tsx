import type { ChangeEvent, FormEvent } from 'react'
import {
  Camera,
  X,
  UploadSimple,
  ImageBroken,
  ArrowsLeftRight,
  GpsFix,
  ShieldCheck,
} from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import { Modal } from '@/components/common/Modal'
import { TrafficSignGraphic } from '@/features/catalog/components/TrafficSignGraphic'
import { resolveImageUrl, resolveRepresentativeSignUrl } from '@/features/product/utils/signUrlHelpers'
import type {
  RevalidationTaskItem,
  RevalidationEvidenceType,
} from '@/api/services/revalidation.service'

interface RevalSubmitModalProps {
  isOpen: boolean
  isDark: boolean
  task: RevalidationTaskItem | null
  taskEvidences: Array<{ mediaUrl?: string | null }>
  statusChip: { label: string; cls: string } | null
  evidenceType: RevalidationEvidenceType
  needsMediaUpload: boolean
  evidencePreview: string | null
  evidenceFile: File | null
  gpsStatus: 'idle' | 'locating' | 'ready' | 'denied'
  distanceFromTarget: number | null
  isTooFar: boolean
  notes: string
  isSubmitting: boolean
  canSubmit: boolean
  onClose: () => void
  onEvidenceTypeChange: (type: RevalidationEvidenceType) => void
  onFileChange: (e: ChangeEvent<HTMLInputElement>) => void
  onNotesChange: (notes: string) => void
  onSubmit: (e: FormEvent) => void
}

/**
 * Field revalidation submission modal with evidence comparison, conclusion selector, photo upload, and GPS proximity check.
 */
export function RevalSubmitModal({
  isOpen,
  isDark,
  task,
  taskEvidences,
  statusChip,
  evidenceType,
  needsMediaUpload,
  evidencePreview,
  evidenceFile,
  gpsStatus,
  distanceFromTarget,
  isTooFar,
  notes,
  isSubmitting,
  canSubmit,
  onClose,
  onEvidenceTypeChange,
  onFileChange,
  onNotesChange,
  onSubmit,
}: RevalSubmitModalProps) {
  const { t } = useTranslation('common')

  const conclusionOptions: Array<{
    id: RevalidationEvidenceType
    title: string
    desc: string
  }> = [
    {
      id: 'STILL_ACTIVE',
      title: t('survey.reval.opt_still_active_title'),
      desc: t('survey.reval.opt_still_active_desc'),
    },
    {
      id: 'REMOVED',
      title: t('survey.reval.opt_removed_title'),
      desc: t('survey.reval.opt_removed_desc'),
    },
    {
      id: 'CHANGED',
      title: t('survey.reval.opt_changed_title'),
      desc: t('survey.reval.opt_changed_desc'),
    },
  ]

  const submitLabel = isSubmitting
    ? t('survey.reval.btn_submitting')
    : needsMediaUpload
      ? t('survey.reval.btn_submit_evidence_changed')
      : t('survey.reval.btn_submit_result')

  return (
    <Modal isOpen={isOpen && Boolean(task)} onClose={onClose} maxWidth="max-w-xl">
      {task && statusChip && (() => {
        const latestEvidence = taskEvidences.length > 0 ? taskEvidences[0] : null
        const standardSignUrl = resolveRepresentativeSignUrl(task.representativeUrl, task.code)
        const submittedPhotoUrl = resolveImageUrl(
          latestEvidence?.mediaUrl || task.historicalCropUrl,
          task.code
        )

        return (
          <div
            className={`w-full rounded-2xl border shadow-2xl relative text-left transition-colors max-h-[88vh] overflow-hidden flex flex-col ${
              isDark ? 'bg-[#071317] border-white/15 text-white' : 'bg-white border-[#E8E4E3] text-gray-900'
            }`}
          >
            <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-4 border-b border-gray-200 dark:border-white/10 shrink-0">
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-lg font-extrabold">{t('survey.reval.inspect_modal_title')}</h2>
                  <span className="font-mono font-extrabold text-xs px-2.5 py-0.5 rounded-md bg-[#007b8b] text-white dark:bg-[#00c4de] dark:text-black">
                    {task.code}
                  </span>
                </div>
                <p className="text-xs text-[#007b8b] dark:text-[#00c4de] font-semibold mt-0.5">
                  {task.roadName || task.displayAddress || `${task.latitude.toFixed(5)}, ${task.longitude.toFixed(5)}`}
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 cursor-pointer"
              >
                <X size={18} weight="bold" />
              </button>
            </div>

            <form onSubmit={onSubmit} className="px-6 py-4 space-y-5 overflow-y-auto flex-1">
              <div
                className={`p-4 rounded-2xl border space-y-3 ${
                  isDark ? 'bg-white/[0.03] border-white/10' : 'bg-gray-50/70 border-gray-200'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-extrabold text-gray-900 dark:text-white truncate">
                      {task.name}
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2 mt-0.5">
                      {task.displayAddress || task.roadName}
                    </p>
                  </div>
                  <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full shrink-0 ${statusChip.cls}`}>
                    <ShieldCheck size={12} weight="fill" />
                    <span>{statusChip.label}</span>
                  </span>
                </div>

                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                  <div
                    className={`h-24 rounded-xl border flex items-center justify-center p-2 ${
                      isDark ? 'bg-black/30 border-white/10' : 'bg-white border-gray-200'
                    }`}
                  >
                    <TrafficSignGraphic
                      sign={{
                        code: task.code,
                        nameVi: task.name,
                        imageUrl: standardSignUrl,
                      }}
                      className="w-16 h-16 object-contain"
                    />
                  </div>

                  <ArrowsLeftRight size={18} className="text-[#007b8b] dark:text-[#00c4de] shrink-0" />

                  <div
                    className={`h-24 rounded-xl border overflow-hidden flex items-center justify-center ${
                      isDark ? 'bg-black/30 border-[#00c4de]/35' : 'bg-white border-[#007b8b]/30'
                    }`}
                  >
                    {submittedPhotoUrl ? (
                      <img src={submittedPhotoUrl} alt={task.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="flex flex-col items-center gap-1 text-gray-400 px-2 text-center">
                        <ImageBroken size={18} />
                        <span className="text-[10px]">{t('survey.reval.evidence_no_photo')}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-gray-900 dark:text-white">
                    {t('survey.reval.conclusion_title')}
                  </span>
                  <span className="text-[11px] font-bold text-rose-500">
                    {t('survey.reval.required_badge')}
                  </span>
                </div>

                <div className="space-y-2">
                  {conclusionOptions.map((opt) => {
                    const active = evidenceType === opt.id
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onEvidenceTypeChange(opt.id)}
                        className={`w-full p-3.5 rounded-2xl border flex items-start gap-3 text-left transition-all cursor-pointer ${
                          active
                            ? isDark
                              ? 'bg-[#00c4de]/10 border-[#00c4de] text-white'
                              : 'bg-teal-50/70 border-[#007b8b] text-gray-900'
                            : isDark
                              ? 'bg-white/[0.02] border-white/10 hover:bg-white/[0.05] text-gray-300'
                              : 'bg-white border-gray-200 hover:bg-gray-50 text-gray-800'
                        }`}
                      >
                        <div
                          className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            active
                              ? isDark
                                ? 'border-[#00c4de] bg-[#00c4de]'
                                : 'border-[#007b8b] bg-[#007b8b]'
                              : 'border-gray-400 dark:border-gray-600'
                          }`}
                        >
                          {active && <div className={`w-1.5 h-1.5 rounded-full ${isDark ? 'bg-black' : 'bg-white'}`} />}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-bold">{opt.title}</div>
                          <div className="text-xs text-[#007b8b] dark:text-[#00c4de] mt-0.5">
                            {opt.desc}
                          </div>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>

              {needsMediaUpload ? (
                <div>
                  <label className="block text-xs font-extrabold text-gray-900 dark:text-white mb-1.5">
                    {t('survey.reval.upload_label')} <span className="text-rose-500">*</span>
                  </label>
                  <div
                    className={`border-2 border-dashed rounded-2xl p-4 text-center cursor-pointer transition-colors relative ${
                      isDark
                        ? 'border-white/20 hover:border-[#00c4de]/60 bg-white/5'
                        : 'border-gray-300 hover:border-[#007b8b]/60 bg-gray-50'
                    }`}
                  >
                    <input
                      type="file"
                      accept="image/*"
                      onChange={onFileChange}
                      className="absolute inset-0 opacity-0 cursor-pointer"
                    />
                    {evidencePreview ? (
                      <div className="flex flex-col items-center gap-2">
                        <img
                          src={evidencePreview}
                          alt="Evidence Preview"
                          className="max-h-44 rounded-xl object-contain border border-white/15"
                        />
                        <span className="text-xs text-emerald-500 font-bold">
                          {t('survey.reval.photo_selected', { name: evidenceFile?.name || '' })}
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center py-3 text-gray-400">
                        <UploadSimple size={24} className="mb-1.5 text-[#007b8b] dark:text-[#00c4de]" />
                        <span className="text-xs font-bold text-gray-700 dark:text-gray-300">
                          {t('survey.reval.upload_cta')}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div
                  className={`p-3 rounded-xl border text-xs ${
                    isDark
                      ? 'bg-white/[0.02] border-white/10 text-gray-400'
                      : 'bg-gray-50 border-gray-200 text-gray-600'
                  }`}
                >
                  {evidenceType === 'STILL_ACTIVE'
                    ? t('survey.reval.no_photo_needed_active')
                    : t('survey.reval.no_photo_needed_removed')}
                </div>
              )}

              <div className="space-y-2">
                <div className="text-xs font-extrabold text-gray-900 dark:text-white">
                  {t('survey.reval.gps_section_title')}
                </div>
                <div
                  className={`p-4 rounded-2xl border space-y-3 ${
                    isDark ? 'bg-white/[0.03] border-white/10' : 'bg-white border-gray-200'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs sm:text-sm font-bold">
                    <GpsFix
                      size={18}
                      weight="bold"
                      className={
                        isTooFar
                          ? 'text-rose-500'
                          : distanceFromTarget != null
                            ? 'text-emerald-500'
                            : 'text-[#007b8b] dark:text-[#00c4de]'
                      }
                    />
                    <span>
                      {gpsStatus === 'locating'
                        ? t('survey.reval.gps_checking')
                        : distanceFromTarget != null
                          ? t('survey.reval.gps_distance', { distance: distanceFromTarget.toFixed(1) })
                          : t('survey.reval.gps_denied')}
                    </span>
                  </div>

                  <p
                    className={`text-xs ${
                      isTooFar
                        ? 'text-rose-500 font-semibold'
                        : distanceFromTarget != null
                          ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                          : 'text-[#007b8b] dark:text-[#00c4de]'
                    }`}
                  >
                    {distanceFromTarget == null
                      ? t('survey.reval.gps_outside_radius')
                      : isTooFar
                        ? t('survey.reval.gps_outside_radius')
                        : t('survey.reval.gps_within_radius')}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-extrabold text-gray-900 dark:text-white">
                  {t('survey.reval.notes_label')}
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => onNotesChange(e.target.value)}
                  rows={2}
                  placeholder={t('survey.reval.notes_input_placeholder')}
                  className={`w-full p-3 text-xs rounded-xl border outline-none transition-all ${
                    isDark
                      ? 'bg-black/40 border-white/15 text-white placeholder-gray-500 focus:border-[#00c4de]'
                      : 'bg-gray-50 border-gray-200 text-gray-900 placeholder-gray-400 focus:border-[#007b8b]'
                  }`}
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={!canSubmit}
                  className={`w-full py-3 px-5 rounded-xl text-xs sm:text-sm font-extrabold transition-all shadow-md flex items-center justify-center gap-2 ${
                    !canSubmit
                      ? 'bg-gray-300 dark:bg-white/10 text-gray-500 dark:text-gray-400 cursor-not-allowed'
                      : isDark
                        ? 'bg-[#00c4de] hover:bg-[#38dbf1] text-black shadow-[#00c4de]/20 cursor-pointer'
                        : 'bg-[#007b8b] hover:bg-[#00606d] text-white shadow-[#007b8b]/20 cursor-pointer'
                  }`}
                >
                  <Camera size={16} weight="bold" />
                  <span>{submitLabel}</span>
                </button>
              </div>
            </form>
          </div>
        )
      })()}
    </Modal>
  )
}
