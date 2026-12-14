import { MapPin } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'

export interface CandidateCheckInState {
  status: 'idle' | 'checking' | 'nearby' | 'far' | 'error'
  distanceMeters?: number
  message?: string
}

interface CandidateMetadataCardProps {
  code: string
  suggestedName: string
  roadName?: string | null
  lat: number
  lng: number
  capturedAt?: string
  cardinalDirection?: string
  checkInState: CandidateCheckInState
  isDark: boolean
}

export function CandidateMetadataCard({
  code,
  suggestedName,
  roadName,
  lat,
  lng,
  capturedAt,
  cardinalDirection,
  checkInState,
  isDark,
}: CandidateMetadataCardProps) {
  const { t } = useTranslation('common')

  return (
    <div
      className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${
        isDark ? 'bg-white/[0.02] border-white/10' : 'bg-gray-50/70 border-gray-200'
      }`}
    >
      {/* Inline Sign Code + Name */}
      <div className="flex items-center gap-2.5 flex-wrap pb-3 border-b border-gray-200/60 dark:border-white/10">
        <span className="px-2.5 py-0.5 rounded-lg text-sm font-mono font-black bg-gray-900 text-white dark:bg-white dark:text-gray-950 shadow-2xs shrink-0">
          {code}
        </span>
        <h3 className="text-base sm:text-lg font-black text-gray-900 dark:text-white leading-snug">
          {suggestedName}
        </h3>
      </div>

      {/* Real API Metadata (no duplicate GPS) */}
      <div className="p-3.5 rounded-xl bg-white dark:bg-white/[0.03] border border-gray-200/70 dark:border-white/10 space-y-2 text-xs">
        {roadName &&
          !roadName.includes(lat.toFixed(4)) &&
          roadName !== 'Đường khảo sát (Camera GPS)' && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-gray-500 dark:text-gray-400 shrink-0">
                {t('reviewer.lbl_road')}
              </span>
              <span className="font-bold text-gray-900 dark:text-gray-100 truncate text-right">
                {roadName}
              </span>
            </div>
          )}

        <div className="flex items-center justify-between gap-2">
          <span className="text-gray-500 dark:text-gray-400">
            {t('reviewer.lbl_coords')}
          </span>
          <span className="font-mono font-semibold text-gray-700 dark:text-gray-300">
            {lat.toFixed(5)}, {lng.toFixed(5)}
          </span>
        </div>

        {capturedAt && (
          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-gray-100 dark:border-white/5">
            <span className="text-gray-500 dark:text-gray-400">
              {t('reviewer.lbl_captured_at')}
            </span>
            <span className="font-medium text-gray-700 dark:text-gray-300">
              {new Date(capturedAt).toLocaleString('vi-VN')}
            </span>
          </div>
        )}

        {cardinalDirection && (
          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-gray-100 dark:border-white/5">
            <span className="text-gray-500 dark:text-gray-400">
              {t('reviewer.lbl_direction')}
            </span>
            <span className="font-semibold text-gray-700 dark:text-gray-300">
              {cardinalDirection}
            </span>
          </div>
        )}
      </div>

      {/* Proximity Check-in (auto-checked on load) */}
      <div className="p-3 rounded-xl bg-white dark:bg-white/[0.03] border border-gray-200/70 dark:border-white/10 flex items-center gap-2 text-xs">
        <MapPin size={15} className="shrink-0 text-[#007b8b] dark:text-[#00c4de]" />
        <span className="truncate font-semibold text-gray-700 dark:text-gray-300">
          {checkInState.status === 'checking' && t('reviewer.checkin_checking')}
          {checkInState.status === 'nearby' && t('reviewer.checkin_nearby')}
          {checkInState.status === 'far' &&
            (checkInState.distanceMeters != null
              ? t('reviewer.checkin_far_distance', {
                  distance: Math.round(checkInState.distanceMeters),
                })
              : t('reviewer.checkin_far'))}
          {checkInState.status === 'error' && checkInState.message}
          {checkInState.status === 'idle' && t('reviewer.checkin_checking')}
        </span>
      </div>
    </div>
  )
}
