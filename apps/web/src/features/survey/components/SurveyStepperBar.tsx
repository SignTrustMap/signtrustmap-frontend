import { useTranslation } from 'react-i18next'

type StudioStep = 'media' | 'details' | 'uploading' | 'finish'

interface SurveyStepperBarProps {
  isDark: boolean
  currentStep: StudioStep
  isMediaValid: boolean
  isUploading: boolean
  onStepClick: (step: StudioStep) => void
}

/**
 * Interactive 3-step progress bar for SurveyStudioPage (Media -> Details -> AI Processing).
 */
export function SurveyStepperBar({
  isDark,
  currentStep,
  isMediaValid,
  isUploading,
  onStepClick,
}: SurveyStepperBarProps) {
  const { t } = useTranslation('common')

  if (currentStep === 'finish') return null

  return (
    <div
      className={`p-1.5 sm:p-2 rounded-2xl border flex items-center justify-between text-xs font-bold transition-colors ${
        isDark ? 'bg-white/5 border-white/10' : 'bg-white border-gray-200 shadow-xs'
      }`}
    >
      <button
        type="button"
        onClick={() => onStepClick('media')}
        disabled={isUploading}
        title={t('survey.stepper_media')}
        className={`flex items-center gap-2 px-3 py-2 rounded-xl transition-all ${
          currentStep === 'media'
            ? isDark
              ? 'bg-[#00c4de]/10 text-[#00c4de]'
              : 'bg-[#007b8b]/10 text-[#007b8b]'
            : isMediaValid
              ? 'text-gray-700 dark:text-gray-300 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer'
              : 'text-gray-400 dark:text-gray-500 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer'
        }`}
      >
        <span
          className={`w-2.5 h-2.5 rounded-full transition-all shrink-0 ${
            currentStep === 'media'
              ? 'bg-[#007b8b] dark:bg-[#00c4de] ring-4 ring-[#007b8b]/20 dark:ring-[#00c4de]/20'
              : isMediaValid
                ? 'bg-emerald-500'
                : 'bg-gray-300 dark:bg-gray-600'
          }`}
        />
        <span className="truncate">{t('survey.stepper_media')}</span>
      </button>

      <div
        className={`flex-1 h-px mx-1 sm:mx-3 transition-colors ${
          isMediaValid ? 'bg-emerald-500/40 dark:bg-emerald-500/30' : 'bg-gray-200 dark:bg-white/10'
        }`}
      />

      <button
        type="button"
        onClick={() => onStepClick('details')}
        disabled={!isMediaValid || isUploading}
        title={isMediaValid ? t('survey.stepper_details') : t('survey.stepper_select_media_first')}
        className={`flex items-center gap-2 px-3 py-2 rounded-xl transition-all ${
          currentStep === 'details'
            ? isDark
              ? 'bg-[#00c4de]/10 text-[#00c4de]'
              : 'bg-[#007b8b]/10 text-[#007b8b]'
            : isMediaValid
              ? 'text-gray-700 dark:text-gray-300 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer'
              : 'text-gray-400 dark:text-gray-600 opacity-60 cursor-not-allowed'
        }`}
      >
        <span
          className={`w-2.5 h-2.5 rounded-full transition-all shrink-0 ${
            currentStep === 'details'
              ? 'bg-[#007b8b] dark:bg-[#00c4de] ring-4 ring-[#007b8b]/20 dark:ring-[#00c4de]/20'
              : currentStep === 'uploading'
                ? 'bg-emerald-500'
                : isMediaValid
                  ? 'bg-gray-400 dark:bg-gray-500'
                  : 'bg-gray-300 dark:bg-gray-700'
          }`}
        />
        <span className="truncate">{t('survey.stepper_details')}</span>
      </button>

      <div
        className={`flex-1 h-px mx-1 sm:mx-3 transition-colors ${
          currentStep === 'uploading'
            ? 'bg-emerald-500/40 dark:bg-emerald-500/30'
            : 'bg-gray-200 dark:bg-white/10'
        }`}
      />

      <button
        type="button"
        onClick={() => onStepClick('uploading')}
        disabled={currentStep !== 'uploading'}
        title={t('survey.stepper_upload')}
        className={`flex items-center gap-2 px-3 py-2 rounded-xl transition-all ${
          currentStep === 'uploading'
            ? isDark
              ? 'bg-[#00c4de]/10 text-[#00c4de]'
              : 'bg-[#007b8b]/10 text-[#007b8b]'
            : 'text-gray-400 dark:text-gray-600 opacity-60 cursor-not-allowed'
        }`}
      >
        <span
          className={`w-2.5 h-2.5 rounded-full transition-all shrink-0 ${
            currentStep === 'uploading'
              ? 'bg-[#007b8b] dark:bg-[#00c4de] ring-4 ring-[#007b8b]/20 dark:ring-[#00c4de]/20'
              : 'bg-gray-300 dark:bg-gray-700'
          }`}
        />
        <span className="truncate">{t('survey.stepper_upload')}</span>
      </button>
    </div>
  )
}
