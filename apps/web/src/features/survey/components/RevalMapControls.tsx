import { Plus, Minus, Crosshair, NavigationArrow } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'

interface RevalMapControlsProps {
  isDark: boolean
  hasUserCoordinate: boolean
  onCenterOnUser: () => void
  onRecenterAll: () => void
  onZoomIn: () => void
  onZoomOut: () => void
}

/**
 * Floating bottom-right map controls for SurveyRevalidationPage.
 */
export function RevalMapControls({
  isDark,
  hasUserCoordinate,
  onCenterOnUser,
  onRecenterAll,
  onZoomIn,
  onZoomOut,
}: RevalMapControlsProps) {
  const { t } = useTranslation('common')

  return (
    <div className="absolute bottom-6 right-6 z-[1000] flex flex-col items-center gap-3 pointer-events-auto">
      <button
        type="button"
        onClick={onCenterOnUser}
        className={`w-11 h-11 rounded-2xl border flex items-center justify-center shadow-lg hover:shadow-xl transition-all cursor-pointer active:scale-95 ${
          hasUserCoordinate
            ? isDark
              ? 'bg-[#071317] border-[#00c4de]/50 text-[#00c4de]'
              : 'bg-white border-teal-400 text-[#007b8b]'
            : isDark
              ? 'bg-[#071317] hover:bg-[#0c1e24] text-gray-300 border-white/10'
              : 'bg-white hover:bg-gray-50 text-gray-700 border-gray-200'
        }`}
        title={t('survey.reval.my_location')}
      >
        <Crosshair
          size={20}
          weight={hasUserCoordinate ? 'fill' : 'bold'}
          className={hasUserCoordinate ? 'text-[#007b8b] dark:text-[#00c4de] animate-pulse' : ''}
        />
      </button>

      <button
        type="button"
        onClick={onRecenterAll}
        className={`w-11 h-11 rounded-2xl border flex items-center justify-center shadow-lg hover:shadow-xl transition-all cursor-pointer active:scale-95 text-[#007b8b] dark:text-[#00c4de] ${
          isDark
            ? 'bg-[#071317] hover:bg-[#0c1e24] border-white/10'
            : 'bg-white hover:bg-gray-50 border-gray-200'
        }`}
        title={t('survey.reval.recenter_map')}
      >
        <NavigationArrow size={18} weight="bold" />
      </button>

      <div
        className={`flex flex-col rounded-2xl border shadow-lg overflow-hidden ${
          isDark
            ? 'bg-[#071317] border-white/10 text-gray-100'
            : 'bg-white border-gray-200 text-gray-800'
        }`}
      >
        <button
          type="button"
          onClick={onZoomIn}
          className={`w-11 h-10 flex items-center justify-center transition-colors cursor-pointer ${
            isDark ? 'hover:bg-white/10' : 'hover:bg-gray-100'
          }`}
          title={t('survey.reval.zoom_in')}
        >
          <Plus size={18} weight="bold" />
        </button>
        <div className={`w-full h-px ${isDark ? 'bg-white/10' : 'bg-gray-200'}`} />
        <button
          type="button"
          onClick={onZoomOut}
          className={`w-11 h-10 flex items-center justify-center transition-colors cursor-pointer ${
            isDark ? 'hover:bg-white/10' : 'hover:bg-gray-100'
          }`}
          title={t('survey.reval.zoom_out')}
        >
          <Minus size={18} weight="bold" />
        </button>
      </div>
    </div>
  )
}
