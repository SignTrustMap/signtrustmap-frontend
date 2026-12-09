import { useState, useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ArrowLeft,
  Clock,
  MapPin,
  VideoCamera,
  FileText,
  CircleNotch,
  WarningCircle,
  Compass,
  SlidersHorizontal,
  ArrowUp,
  Minus,
  Plus,
} from '@phosphor-icons/react'
import { Button } from '@shared/ui'
import { PhotoLocationPicker } from './PhotoLocationPicker'
import { reverseGeocodeCoordinates, type ResolvedLocation } from '../utils/reverseGeocode'
import type { SelectedPhotoItem } from './SurveyMediaStep'

interface SurveyDetailsStepProps {
  mode: 'video_gpx' | 'photo_gps'
  videoFile: File | null
  photoFile: File | null
  photoPreview: string | null
  photoItems?: SelectedPhotoItem[]
  capturedAt: string
  note: string
  lat?: number
  lng?: number
  endLat?: number
  endLng?: number
  routeCoordinates?: [number, number][]
  durationSeconds?: number
  hasAutoGps: boolean
  signDirection?: number
  isUploading: boolean
  isDark: boolean
  onCapturedAtChange: (val: string) => void
  onNoteChange: (val: string) => void
  onSignDirectionChange?: (deg: number | undefined) => void
  onBack: () => void
  onSubmit: () => void
  gpxFile?: File | null
  onChangeLocation?: (lat: number, lng: number) => void
  onChangeEndLocation?: (lat: number, lng: number) => void
  onGpxSelect?: (file: File) => void
}

function calculateDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLon = ((lon2 - lon1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return Math.round(R * c)
}

function normalizeDeg(deg: number): number {
  return ((Math.round(deg) % 360) + 360) % 360
}

function getCardinalKey(deg: number): string {
  const n = normalizeDeg(deg)
  if (n >= 337.5 || n < 22.5) return 'survey.dir_n'
  if (n < 67.5) return 'survey.dir_ne'
  if (n < 112.5) return 'survey.dir_e'
  if (n < 157.5) return 'survey.dir_se'
  if (n < 202.5) return 'survey.dir_s'
  if (n < 247.5) return 'survey.dir_sw'
  if (n < 292.5) return 'survey.dir_w'
  return 'survey.dir_nw'
}

export function SurveyDetailsStep({
  mode,
  videoFile,
  photoFile,
  photoPreview,
  photoItems = [],
  capturedAt,
  note,
  lat,
  lng,
  endLat,
  endLng,
  routeCoordinates,
  durationSeconds = 60,
  hasAutoGps,
  signDirection,
  isUploading,
  isDark,
  onCapturedAtChange,
  onNoteChange,
  onSignDirectionChange,
  onBack,
  onSubmit,
}: SurveyDetailsStepProps) {
  const { t } = useTranslation('common')
  const isVideo = mode === 'video_gpx'
  const [activePhotoIdx, setActivePhotoIdx] = useState(0)
  const [showManualDirection, setShowManualDirection] = useState(false)

  const currentPhoto =
    !isVideo && photoItems.length > 0
      ? photoItems[Math.min(activePhotoIdx, photoItems.length - 1)]
      : null

  const activePreview = currentPhoto?.preview || photoPreview
  const activeLat = currentPhoto?.lat ?? lat
  const activeLng = currentPhoto?.lng ?? lng

  // Reverse geocoded address states
  const [startAddress, setStartAddress] = useState<ResolvedLocation | null>(null)
  const [endAddress, setEndAddress] = useState<ResolvedLocation | null>(null)
  const [isResolvingStart, setIsResolvingStart] = useState(false)
  const [isResolvingEnd, setIsResolvingEnd] = useState(false)

  useEffect(() => {
    if (activeLat == null || activeLng == null) {
      setStartAddress(null)
      setIsResolvingStart(false)
      return
    }
    let active = true
    setIsResolvingStart(true)
    reverseGeocodeCoordinates(activeLat, activeLng)
      .then((res) => {
        if (active) setStartAddress(res)
      })
      .finally(() => {
        if (active) setIsResolvingStart(false)
      })
    return () => {
      active = false
    }
  }, [activeLat, activeLng])

  useEffect(() => {
    if (!isVideo || endLat == null || endLng == null) {
      setEndAddress(null)
      setIsResolvingEnd(false)
      return
    }
    let active = true
    setIsResolvingEnd(true)
    reverseGeocodeCoordinates(endLat, endLng)
      .then((res) => {
        if (active) setEndAddress(res)
      })
      .finally(() => {
        if (active) setIsResolvingEnd(false)
      })
    return () => {
      active = false
    }
  }, [isVideo, endLat, endLng])

  const roadAxisPair = useMemo<[number, number]>(() => {
    if (
      Array.isArray(startAddress?.roadAxisBearings) &&
      startAddress.roadAxisBearings.length === 2
    ) {
      return [
        normalizeDeg(startAddress.roadAxisBearings[0]),
        normalizeDeg(startAddress.roadAxisBearings[1]),
      ]
    }
    const primary = startAddress?.nearbyRoadAxes?.[0]
    if (primary) {
      return [
        normalizeDeg(primary.bearingDegrees),
        normalizeDeg(primary.oppositeBearingDegrees),
      ]
    }
    if (startAddress?.roadBearingDegrees != null) {
      const b1 = normalizeDeg(startAddress.roadBearingDegrees)
      return [b1, normalizeDeg(b1 + 180)]
    }
    return [0, 180]
  }, [startAddress])

  const roadSnapDistance = startAddress?.nearbyRoadAxes?.[0]?.distanceMeters

  const estimatedDistance =
    isVideo && lat != null && lng != null && endLat != null && endLng != null
      ? calculateDistanceMeters(lat, lng, endLat, endLng)
      : null

  const needsDirection = !isVideo && signDirection == null
  const canSubmit = Boolean(!isUploading && activeLat != null && activeLng != null && hasAutoGps && !needsDirection)

  return (
    <div className="space-y-6">
      {/* 1. Media Preview (Large Photo for photo_gps, Summary Card for video_gpx) */}
      {isVideo ? (
        <div
          className={`p-4 sm:p-5 rounded-2xl border flex items-center justify-between flex-wrap gap-4 ${
            isDark ? 'bg-white/[0.02] border-white/10' : 'bg-gray-50/80 border-gray-200'
          }`}
        >
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-[#007b8b]/15 dark:bg-[#00c4de]/15 text-[#007b8b] dark:text-[#00c4de] flex items-center justify-center shrink-0">
              <VideoCamera size={26} weight="bold" />
            </div>
            <div>
              <p className="text-sm font-black text-gray-900 dark:text-white truncate max-w-xs sm:max-w-md">
                {videoFile?.name || 'dashcam-video'}
              </p>
              <p className="text-xs text-gray-500 font-mono mt-0.5">
                {videoFile ? `${(videoFile.size / (1024 * 1024)).toFixed(1)} MB` : ''}
                {durationSeconds ? ` • ~${Math.round(durationSeconds)}s` : ''}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {activePreview && (
            <div className="rounded-2xl overflow-hidden border border-gray-200 dark:border-white/10 bg-black/5 dark:bg-black/30">
              <img
                src={activePreview}
                alt={currentPhoto?.file.name || photoFile?.name || 'Survey photo'}
                className="w-full max-h-72 object-cover"
              />
            </div>
          )}

          {photoItems.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {photoItems.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActivePhotoIdx(idx)}
                  className={`relative w-16 h-12 rounded-xl overflow-hidden border-2 shrink-0 transition-all cursor-pointer ${
                    idx === activePhotoIdx
                      ? 'border-[#007b8b] dark:border-[#00c4de] ring-2 ring-[#007b8b]/20 dark:ring-[#00c4de]/20'
                      : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                >
                  <img src={item.preview} alt={item.file.name} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. Captured Time & Coordinates / Address (Mobile Layout adapted to System Theme) */}
      {isVideo ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Start Point Card */}
          <div
            className={`p-4 rounded-2xl border space-y-2.5 transition-colors ${
              isDark ? 'bg-white/[0.03] border-white/10' : 'bg-white border-gray-200 shadow-xs'
            }`}
          >
            <span className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider block">
              {t('survey.start_point')}
            </span>

            {lat != null && lng != null ? (
              <div className="space-y-1 pt-0.5">
                <div className="flex items-center gap-1.5">
                  <MapPin size={14} className="text-[#007b8b] dark:text-[#00c4de] shrink-0" weight="bold" />
                  <span className="font-bold text-sm text-gray-900 dark:text-white truncate">
                    {startAddress?.roadName || t('survey.route_road_default')}
                  </span>
                  {isResolvingStart && (
                    <CircleNotch size={12} className="animate-spin text-[#007b8b] dark:text-[#00c4de] shrink-0" />
                  )}
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2 pl-5">
                  {startAddress?.displayAddress || t('survey.resolving_address')}
                </p>
              </div>
            ) : (
              <div className="py-2.5 px-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-400 text-xs flex items-center gap-2">
                <WarningCircle size={16} className="shrink-0" weight="bold" />
                <span>{t('survey.no_coords_warning')}</span>
              </div>
            )}

            <div className="pt-2 flex items-center justify-between border-t border-gray-100 dark:border-white/5 text-[11px] font-mono text-gray-500">
              <span className="text-gray-400">{t('survey.coord_label')}</span>
              {lat != null && lng != null ? (
                <span className="font-semibold text-gray-700 dark:text-gray-300">
                  {lat.toFixed(6)}, {lng.toFixed(6)}
                </span>
              ) : (
                <span className="text-amber-600 dark:text-amber-400 italic">
                  {t('survey.coords_unassigned')}
                </span>
              )}
            </div>
          </div>

          {/* End Point Card */}
          <div
            className={`p-4 rounded-2xl border space-y-2.5 transition-colors ${
              isDark ? 'bg-white/[0.03] border-white/10' : 'bg-white border-gray-200 shadow-xs'
            }`}
          >
            <span className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider block">
              {t('survey.end_point')}
            </span>

            {endLat != null && endLng != null ? (
              <div className="space-y-1 pt-0.5">
                <div className="flex items-center gap-1.5">
                  <MapPin size={14} className="text-[#007b8b] dark:text-[#00c4de] shrink-0" weight="bold" />
                  <span className="font-bold text-sm text-gray-900 dark:text-white truncate">
                    {endAddress?.roadName || t('survey.end_point_default')}
                  </span>
                  {isResolvingEnd && (
                    <CircleNotch size={12} className="animate-spin text-[#007b8b] dark:text-[#00c4de] shrink-0" />
                  )}
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2 pl-5">
                  {endAddress?.displayAddress || t('survey.resolving_address')}
                </p>
              </div>
            ) : (
              <div className="py-2.5 px-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-400 text-xs flex items-center gap-2">
                <WarningCircle size={16} className="shrink-0" weight="bold" />
                <span>{t('survey.no_end_coord')}</span>
              </div>
            )}

            <div className="pt-2 flex items-center justify-between border-t border-gray-100 dark:border-white/5 text-[11px] font-mono text-gray-500">
              <span className="text-gray-400">{t('survey.coord_label')}</span>
              {endLat != null && endLng != null ? (
                <span className="font-semibold text-gray-700 dark:text-gray-300">
                  {endLat.toFixed(6)}, {endLng.toFixed(6)}
                </span>
              ) : (
                <span className="text-amber-600 dark:text-amber-400 italic">
                  {t('survey.coords_unassigned')}
                </span>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Coordinates */}
          <div
            className={`p-4 rounded-2xl border space-y-1.5 ${
              isDark ? 'bg-white/[0.03] border-white/10' : 'bg-white border-gray-200 shadow-xs'
            }`}
          >
            <span className="text-xs font-bold text-gray-700 dark:text-gray-300 block">
              {t('survey.coord_label')}
            </span>
            <div className="flex items-center gap-2 text-sm font-mono font-semibold text-gray-900 dark:text-white">
              <MapPin size={16} className="text-[#007b8b] dark:text-[#00c4de] shrink-0" weight="bold" />
              <span>
                {activeLat != null && activeLng != null
                  ? `${activeLat.toFixed(6)}, ${activeLng.toFixed(6)}`
                  : t('survey.coords_unassigned')}
              </span>
            </div>
          </div>

          {/* Real Street Address */}
          <div
            className={`p-4 rounded-2xl border space-y-1.5 ${
              isDark ? 'bg-white/[0.03] border-white/10' : 'bg-white border-gray-200 shadow-xs'
            }`}
          >
            <span className="text-xs font-bold text-gray-700 dark:text-gray-300 flex items-center gap-2">
              <span>{t('survey.lbl_real_address')}</span>
              {isResolvingStart && (
                <CircleNotch size={12} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
              )}
            </span>
            <div className="flex items-start gap-2 text-xs sm:text-sm font-medium text-gray-800 dark:text-gray-200">
              <MapPin size={16} className="text-[#007b8b] dark:text-[#00c4de] shrink-0 mt-0.5" weight="bold" />
              <span className="line-clamp-2">
                {startAddress?.displayAddress || t('survey.resolving_address')}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 3. Interactive Map Preview */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase font-mono flex items-center gap-1.5">
            <MapPin size={16} className="text-[#007b8b] dark:text-[#00c4de]" weight="bold" />
            <span>{isVideo ? t('survey.route_map_preview') : t('survey.sign_map_preview')}</span>
          </label>
          {isVideo && (
            <span className="text-[11px] font-mono text-gray-500 font-semibold">
              {routeCoordinates && routeCoordinates.length > 1
                ? t('survey.route_points_count', { count: routeCoordinates.length })
                : estimatedDistance != null
                ? t('survey.estimated_length', { meters: estimatedDistance })
                : ''}
            </span>
          )}
        </div>

        <PhotoLocationPicker
          mode={mode}
          lat={activeLat}
          lng={activeLng}
          endLat={endLat}
          endLng={endLng}
          routeCoordinates={routeCoordinates}
          signDirection={signDirection}
          height="280px"
        />
      </div>

      {/* 4. Sign Direction Selector (Photo Mode - matching Mobile) */}
      {!isVideo && (
        <div
          className={`p-4 sm:p-5 rounded-2xl border space-y-4 ${
            isDark ? 'bg-white/[0.03] border-white/10' : 'bg-white border-gray-200 shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <Compass size={18} className="text-[#007b8b] dark:text-[#00c4de]" weight="duotone" />
              <h4 className="text-sm font-extrabold text-gray-900 dark:text-white">
                {t('survey.lbl_sign_direction')}
              </h4>
            </div>

            <span
              className={`px-3 py-1 rounded-full text-xs font-bold border ${
                signDirection != null
                  ? isDark
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : isDark
                    ? 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                    : 'bg-amber-50 border-amber-200 text-amber-700'
              }`}
            >
              {signDirection != null
                ? t('survey.direction_selected_badge', { deg: normalizeDeg(signDirection) })
                : t('survey.direction_required_badge')}
            </span>
          </div>

          <p className="text-xs text-[#007b8b] dark:text-[#00c4de] font-medium">
            {t('survey.direction_hint')}
          </p>

          {(startAddress?.roadName || roadSnapDistance != null) && (
            <div className="flex items-center justify-between text-xs pt-1">
              <span className="font-bold text-gray-900 dark:text-white">
                {startAddress?.roadName || t('survey.route_road_default')}
              </span>
              {roadSnapDistance != null && (
                <span className="font-mono text-[#007b8b] dark:text-[#00c4de]">
                  ~{roadSnapDistance.toFixed(1)}m
                </span>
              )}
            </div>
          )}

          {/* 2 Road Axis Cards */}
          <div className="grid grid-cols-2 gap-3">
            {roadAxisPair.map((deg) => {
              const isSelected = signDirection != null && normalizeDeg(signDirection) === deg
              return (
                <button
                  key={deg}
                  type="button"
                  onClick={() => onSignDirectionChange?.(deg)}
                  className={`p-3.5 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                    isSelected
                      ? isDark
                        ? 'bg-[#00c4de]/15 border-[#00c4de] ring-1 ring-[#00c4de]'
                        : 'bg-teal-50/70 border-[#007b8b] ring-1 ring-[#007b8b]'
                      : isDark
                        ? 'bg-white/[0.02] border-white/10 hover:border-white/25'
                        : 'bg-gray-50/70 border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div>
                    <div className="text-base font-extrabold font-mono text-gray-900 dark:text-white">
                      {deg}°
                    </div>
                    <div className="text-xs font-semibold text-[#007b8b] dark:text-[#00c4de] mt-0.5">
                      {t(getCardinalKey(deg))}
                    </div>
                  </div>
                  <span
                    className={`w-8 h-8 rounded-full flex items-center justify-center border ${
                      isSelected
                        ? 'bg-[#007b8b] dark:bg-[#00c4de] text-white dark:text-black border-transparent'
                        : 'border-[#007b8b]/30 dark:border-[#00c4de]/30 text-[#007b8b] dark:text-[#00c4de]'
                    }`}
                  >
                    <ArrowUp
                      size={15}
                      weight="bold"
                      style={{ transform: `rotate(${deg}deg)` }}
                    />
                  </span>
                </button>
              )
            })}
          </div>

          {/* Manual Toggle + Manual Controls */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            {showManualDirection ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSignDirectionChange?.(normalizeDeg((signDirection ?? 0) - 15))}
                  className="p-2 rounded-lg border border-gray-200 dark:border-white/15 hover:bg-gray-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  <Minus size={14} weight="bold" />
                </button>
                <input
                  type="number"
                  min={0}
                  max={359}
                  value={signDirection != null ? normalizeDeg(signDirection) : 0}
                  onChange={(e) => {
                    const num = Number(e.target.value)
                    if (Number.isFinite(num)) onSignDirectionChange?.(normalizeDeg(num))
                  }}
                  className={`w-20 px-2.5 py-1.5 rounded-lg border text-center font-mono text-xs font-bold outline-none ${
                    isDark
                      ? 'bg-black/40 border-white/15 text-white'
                      : 'bg-gray-50 border-gray-300 text-gray-900'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => onSignDirectionChange?.(normalizeDeg((signDirection ?? 0) + 15))}
                  className="p-2 rounded-lg border border-gray-200 dark:border-white/15 hover:bg-gray-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  <Plus size={14} weight="bold" />
                </button>
              </div>
            ) : (
              <span />
            )}

            <button
              type="button"
              onClick={() => {
                setShowManualDirection((v) => !v)
                if (signDirection == null) onSignDirectionChange?.(roadAxisPair[0])
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                isDark
                  ? 'border-white/15 text-[#00c4de] hover:bg-white/5'
                  : 'border-gray-200 text-[#007b8b] hover:bg-gray-50'
              }`}
            >
              <SlidersHorizontal size={14} weight="bold" />
              <span>{t('survey.btn_manual_direction')}</span>
            </button>
          </div>
        </div>
      )}

      {/* 5. Captured At & Note */}
      <div className="space-y-4">
        <div>
          <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5 uppercase font-mono flex items-center gap-1.5">
            <Clock size={15} />
            <span>{t('survey.lbl_captured_at')}</span>
          </label>
          {(() => {
            const capturedTime = capturedAt ? new Date(capturedAt).getTime() : NaN
            const now = Date.now()
            const isFuture = Number.isFinite(capturedTime) && capturedTime > now + 5 * 60 * 1000
            const isTooOld = Number.isFinite(capturedTime) && capturedTime < now - 30 * 86400 * 1000
            const captureError = isFuture
              ? t('survey.captured_at_future')
              : isTooOld
              ? t('survey.captured_at_too_old')
              : null
            const minDate = new Date(now - 30 * 86400 * 1000).toISOString().slice(0, 16)
            const maxDate = new Date(now + 5 * 60 * 1000).toISOString().slice(0, 16)

            return (
              <>
                <input
                  type="datetime-local"
                  min={minDate}
                  max={maxDate}
                  value={capturedAt ? capturedAt.slice(0, 16) : ''}
                  onChange={(e) => onCapturedAtChange(new Date(e.target.value).toISOString())}
                  className={`w-full px-3.5 py-2.5 text-xs sm:text-sm font-medium rounded-xl border outline-none transition-all ${
                    captureError
                      ? 'border-red-500 focus:border-red-500'
                      : isDark
                      ? 'bg-black/50 border-white/15 text-white focus:border-[#00c4de]'
                      : 'bg-gray-50 border-gray-300 text-gray-900 focus:border-[#007b8b]'
                  }`}
                />
                {captureError ? (
                  <p className="mt-1 text-xs text-red-500 font-medium">{captureError}</p>
                ) : null}
              </>
            )
          })()}
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5 uppercase font-mono flex items-center gap-1.5">
            <FileText size={15} />
            <span>{t('survey.lbl_survey_note')}</span>
          </label>
          <textarea
            rows={3}
            value={note}
            onChange={(e) => onNoteChange(e.target.value)}
            placeholder={t('survey.ph_survey_note')}
            className={`w-full px-3.5 py-2.5 text-xs sm:text-sm font-medium rounded-xl border outline-none transition-all resize-y ${
              isDark
                ? 'bg-black/50 border-white/15 text-white focus:border-[#00c4de]'
                : 'bg-gray-50 border-gray-300 text-gray-900 focus:border-[#007b8b]'
            }`}
          />
        </div>
      </div>

      {/* Warning banner when direction is required */}
      {needsDirection && (
        <div
          className={`p-3.5 rounded-xl border flex items-center gap-2.5 text-xs font-semibold ${
            isDark
              ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
              : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}
        >
          <Compass size={18} className="shrink-0 text-amber-500" weight="bold" />
          <span>{t('survey.direction_warning')}</span>
        </div>
      )}

      {/* 6. Action Footer (Back & Submit) */}
      <div className="pt-4 flex items-center justify-between border-t border-gray-100 dark:border-white/10">
        <Button
          type="button"
          variant="outline"
          size="md"
          onClick={onBack}
          leftIcon={<ArrowLeft size={16} weight="bold" />}
        >
          {t('survey.btn_back_step')}
        </Button>

        <Button
          type="button"
          variant="primary"
          size="lg"
          disabled={!canSubmit}
          isLoading={isUploading}
          onClick={onSubmit}
        >
          {isUploading
            ? t('survey.btn_uploading')
            : needsDirection
            ? t('survey.btn_select_direction_to_submit')
            : t('survey.btn_submit_job')}
        </Button>
      </div>
    </div>
  )
}
