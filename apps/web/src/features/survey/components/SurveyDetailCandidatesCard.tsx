import { MagnifyingGlassPlus, CheckCircle } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import type { ExtractedCandidateItem } from '@/features/survey/types'

interface SurveyDetailCandidatesCardProps {
  isDark: boolean
  cardClass: string
  candidates: ExtractedCandidateItem[]
  onSelectCandidate: (cand: ExtractedCandidateItem) => void
  onZoomImage: (url: string) => void
}

/**
 * Detected traffic signs list card inside SurveyDetailModal.
 */
export function SurveyDetailCandidatesCard({
  isDark,
  cardClass,
  candidates,
  onSelectCandidate,
  onZoomImage,
}: SurveyDetailCandidatesCardProps) {
  const { t } = useTranslation('common')

  return (
    <div className={`${cardClass} space-y-3`}>
      <h3 className="text-sm font-extrabold text-gray-900 dark:text-white">
        {t('survey.detail.detected_signs_title', { count: candidates.length })}
      </h3>

      {candidates.length === 0 ? (
        <p className="text-xs text-gray-500 dark:text-gray-400 py-3 text-center">
          {t('survey.candidates_empty')}
        </p>
      ) : (
        <div className="space-y-2.5">
          {candidates.map((cand) => {
            const confPct =
              cand.confidence <= 1
                ? (cand.confidence * 100).toFixed(2)
                : cand.confidence.toFixed(2)

            return (
              <div
                key={cand.id}
                onClick={() => onSelectCandidate(cand)}
                className={`p-3 rounded-xl border flex items-center gap-3.5 transition-colors ${
                  isDark
                    ? 'bg-white/[0.02] border-white/10 hover:bg-white/[0.05]'
                    : 'bg-gray-50/70 border-gray-200 hover:bg-gray-50'
                }`}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    if (cand.cropImageUrl) onZoomImage(cand.cropImageUrl)
                  }}
                  className="relative w-14 h-14 rounded-xl overflow-hidden border border-gray-200 dark:border-white/10 bg-gray-100 dark:bg-black/30 shrink-0 cursor-pointer group"
                >
                  {cand.cropImageUrl ? (
                    <img
                      src={cand.cropImageUrl}
                      alt={cand.signName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs font-mono font-bold text-gray-400">
                      {cand.signCode}
                    </div>
                  )}
                  <span className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-black/65 text-white flex items-center justify-center">
                    <MagnifyingGlassPlus size={10} weight="bold" />
                  </span>
                </button>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-[#007b8b]/10 dark:bg-[#00c4de]/15 text-[#007b8b] dark:text-[#00c4de] border border-[#007b8b]/20 dark:border-[#00c4de]/30">
                      {cand.signCode}
                    </span>
                    <span className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white truncate">
                      {cand.signName}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    <CheckCircle size={14} weight="fill" />
                    <span>{t('survey.detail.confidence_label', { value: confPct })}</span>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
