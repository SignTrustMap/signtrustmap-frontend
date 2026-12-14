import type { MouseEvent } from 'react'
import { ArrowsOutSimple, Plus, Minus } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'

interface PhotoMapControlsProps {
  isDark: boolean
  showFitRoute: boolean
  onResetView: (e: MouseEvent) => void
  onZoomIn: (e: MouseEvent) => void
  onZoomOut: (e: MouseEvent) => void
}

/**
 * Floating bottom-right zoom and fit-route controls for PhotoLocationPicker.
 */
export function PhotoMapControls({
  isDark,
  showFitRoute,
  onResetView,
  onZoomIn,
  onZoomOut,
}: PhotoMapControlsProps) {
  const { t } = useTranslation('common')

  return (
    <div className="absolute right-3.5 bottom-3.5 z-[1000] flex flex-col items-center gap-2 pointer-events-auto">
      {showFitRoute && (
        <button
          type="button"
          onClick={onResetView}
          title={t('survey.map_fit_route')}
          className={`w-9 h-9 rounded-xl border shadow-md flex items-center justify-center transition-colors cursor-pointer active:scale-95 ${
            isDark
              ? 'bg-[#071317] border-white/10 text-gray-200 hover:bg-white/10'
              : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
          }`}
        >
          <ArrowsOutSimple size={16} weight="bold" />
        </button>
      )}

      <div
        className={`flex flex-col rounded-xl border shadow-md overflow-hidden ${
          isDark
            ? 'bg-[#071317] border-white/10 text-gray-100'
            : 'bg-white border-gray-200 text-gray-800'
        }`}
      >
        <button
          type="button"
          onClick={onZoomIn}
          className={`w-9 h-8 flex items-center justify-center transition-colors cursor-pointer active:bg-gray-200 dark:active:bg-white/20 ${
            isDark ? 'hover:bg-white/10' : 'hover:bg-gray-100'
          }`}
          title={t('survey.map_zoom_in')}
        >
          <Plus size={16} weight="bold" />
        </button>

        <div className={`w-full h-px ${isDark ? 'bg-white/10' : 'bg-gray-200'}`} />

        <button
          type="button"
          onClick={onZoomOut}
          className={`w-9 h-8 flex items-center justify-center transition-colors cursor-pointer active:bg-gray-200 dark:active:bg-white/20 ${
            isDark ? 'hover:bg-white/10' : 'hover:bg-gray-100'
          }`}
          title={t('survey.map_zoom_out')}
        >
          <Minus size={16} weight="bold" />
        </button>
      </div>
    </div>
  )
}
