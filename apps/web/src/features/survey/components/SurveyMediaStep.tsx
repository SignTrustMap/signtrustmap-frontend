import { useTranslation } from 'react-i18next'
import {
  VideoCamera,
  Camera,
  CheckCircle,
  WarningCircle,
  CircleNotch,
  X,
  Plus,
} from '@phosphor-icons/react'
import { Button } from '@shared/ui'

export interface SelectedPhotoItem {
  id: string
  file: File
  preview: string
  lat?: number
  lng?: number
  capturedAt?: string
  hasGps: boolean
}

interface SurveyMediaStepProps {
  mode: 'video_gpx' | 'photo_gps'
  onModeChange: (mode: 'video_gpx' | 'photo_gps') => void
  videoFile: File | null
  photoFile: File | null
  photoPreview: string | null
  photoItems?: SelectedPhotoItem[]
  hasAutoGps: boolean
  photoLat?: number
  photoLng?: number
  gpxPointsCount?: number
  isAnalyzingGps?: boolean
  onPhotoSelect: (file: File) => void
  onPhotosSelect?: (files: File[]) => void
  onRemovePhoto?: (id: string) => void
  onVideoSelect: (file: File) => void
  onNext: () => void
  isDark: boolean
  gpxFile?: File | null
  onGpxSelect?: (file: File) => void
}

export function SurveyMediaStep({
  mode,
  onModeChange,
  videoFile,
  photoFile,
  photoPreview,
  photoItems = [],
  hasAutoGps,
  photoLat,
  photoLng,
  gpxPointsCount,
  isAnalyzingGps = false,
  onPhotoSelect,
  onPhotosSelect,
  onRemovePhoto,
  onVideoSelect,
  onNext,
  isDark,
}: SurveyMediaStepProps) {
  const { t } = useTranslation('common')
  const effectivePhotosCount = photoItems.length > 0 ? photoItems.length : photoFile ? 1 : 0
  const isMediaSelected = mode === 'video_gpx' ? Boolean(videoFile) : effectivePhotosCount > 0
  const hasRequiredGps =
    mode === 'video_gpx'
      ? Boolean(hasAutoGps)
      : photoItems.length > 0
        ? photoItems.every((p) => p.hasGps && p.lat != null && p.lng != null)
        : Boolean(hasAutoGps && photoLat != null && photoLng != null)
  const canProceed = Boolean(isMediaSelected && hasRequiredGps && !isAnalyzingGps)

  return (
    <div className="space-y-6">
      {/* Mode Selector Tabs */}
      <div
        className={`p-1.5 rounded-2xl border flex gap-2 ${
          isDark ? 'bg-white/5 border-white/10' : 'bg-gray-100 border-gray-200'
        }`}
      >
        <button
          type="button"
          onClick={() => onModeChange('video_gpx')}
          className={`flex-1 py-3 px-4 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
            mode === 'video_gpx'
              ? isDark
                ? 'bg-[#00c4de] text-black shadow-md'
                : 'bg-white text-gray-900 shadow-sm'
              : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'
          }`}
        >
          <VideoCamera size={18} weight="bold" />
          <span>{t('survey.mode_video_gpx')}</span>
        </button>

        <button
          type="button"
          onClick={() => onModeChange('photo_gps')}
          className={`flex-1 py-3 px-4 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
            mode === 'photo_gps'
              ? isDark
                ? 'bg-[#00c4de] text-black shadow-md'
                : 'bg-white text-gray-900 shadow-sm'
              : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'
          }`}
        >
          <Camera size={18} weight="bold" />
          <span>{t('survey.mode_photo_gps')}</span>
        </button>
      </div>

      {/* Media Dropzone Area */}
      {mode === 'video_gpx' ? (
        <div className="space-y-4">
          <div
            className={`p-6 sm:p-8 rounded-2xl border-2 border-dashed text-center flex flex-col items-center justify-center transition-all ${
              videoFile
                ? isDark
                  ? 'border-[#00c4de] bg-[#00c4de]/5'
                  : 'border-[#007b8b] bg-[#007b8b]/5'
                : isDark
                ? 'border-white/15 bg-white/[0.02]'
                : 'border-gray-300 bg-gray-50'
            }`}
          >
            <VideoCamera size={36} className="mb-2 text-[#007b8b] dark:text-[#00c4de]" weight="bold" />
            <span className="text-sm font-extrabold text-gray-900 dark:text-white truncate max-w-sm">
              {videoFile ? videoFile.name : t('survey.drop_video_title')}
            </span>
            <span className="text-xs text-gray-500 mt-1">{t('survey.video_format_hint')}</span>
            <label className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors bg-[#007b8b] text-white hover:bg-[#006673] dark:bg-[#00c4de] dark:text-black dark:hover:bg-[#00b0c8]">
              <Plus size={14} weight="bold" />
              <span>{videoFile ? t('survey.btn_change_video') : t('survey.btn_select_video')}</span>
              <input
                type="file"
                accept="video/mp4,video/quicktime,video/x-matroska"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && onVideoSelect(e.target.files[0])}
              />
            </label>
          </div>

          {/* Video GPS / Companion GPX Card */}
          {videoFile && (
            isAnalyzingGps ? (
              <div className="p-3.5 sm:p-4 rounded-xl border flex items-center gap-3 transition-colors bg-[#007b8b]/5 dark:bg-[#00c4de]/5 border-[#007b8b]/20 dark:border-[#00c4de]/20 text-[#007b8b] dark:text-[#00c4de]">
                <CircleNotch size={20} className="animate-spin shrink-0" />
                <div className="text-xs">
                  <p className="font-bold">{t('survey.checking_gps_title')}</p>
                  <p className="opacity-80 text-[11px] mt-0.5">{t('survey.checking_gps_desc')}</p>
                </div>
              </div>
            ) : (
              <div
                className={`p-3.5 sm:p-4 rounded-xl border flex items-start gap-3 transition-colors ${
                  hasAutoGps
                    ? isDark
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : isDark
                    ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                    : 'bg-amber-50 border-amber-200 text-amber-800'
                }`}
              >
                {hasAutoGps ? (
                  <CheckCircle size={22} weight="bold" className="shrink-0 mt-0.5 text-emerald-500" />
                ) : (
                  <WarningCircle size={20} weight="bold" className="shrink-0 mt-0.5 text-amber-500" />
                )}
                <div className="flex-1 text-xs">
                  <p className="font-bold">
                    {hasAutoGps
                      ? t('survey.video_gps_detected')
                      : t('survey.no_gps_title')}
                  </p>
                  <p className="opacity-90 mt-0.5 leading-relaxed">
                    {hasAutoGps
                      ? gpxPointsCount
                        ? t('survey.gpx_points_ready', { count: gpxPointsCount })
                        : t('survey.gps_detected_desc', {
                            lat: photoLat != null ? photoLat.toFixed(5) : '',
                            lng: photoLng != null ? photoLng.toFixed(5) : '',
                          })
                      : t('survey.no_gps_desc')}
                  </p>
                </div>
              </div>
            )
          )}
        </div>
      ) : (
        /* Photo Mode */
        <div className="space-y-4">
          <div
            className={`p-6 sm:p-8 rounded-2xl border-2 border-dashed text-center flex flex-col items-center justify-center ${
              effectivePhotosCount > 0
                ? isDark
                  ? 'border-[#00c4de] bg-[#00c4de]/5'
                  : 'border-[#007b8b] bg-[#007b8b]/5'
                : isDark
                ? 'border-white/15 bg-white/[0.02]'
                : 'border-gray-300 bg-gray-50'
            }`}
          >
            {photoItems.length > 0 ? (
              <div className="w-full space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  {photoItems.map((item) => (
                    <div
                      key={item.id}
                      className={`relative rounded-xl overflow-hidden border text-left flex flex-col ${
                        isDark ? 'bg-[#0b181d] border-white/10' : 'bg-white border-gray-200 shadow-xs'
                      }`}
                    >
                      <div className="relative aspect-[16/10] w-full bg-black/10">
                        <img
                          src={item.preview}
                          alt={item.file.name}
                          className="w-full h-full object-cover"
                        />
                        {onRemovePhoto && (
                          <button
                            type="button"
                            onClick={() => onRemovePhoto(item.id)}
                            aria-label={t('survey.btn_remove_photo')}
                            className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-red-600 transition-colors cursor-pointer"
                          >
                            <X size={14} weight="bold" />
                          </button>
                        )}
                      </div>
                      <div className="p-2.5 space-y-1.5">
                        <p className="text-xs font-semibold truncate text-gray-900 dark:text-white">
                          {item.file.name}
                        </p>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold ${
                            item.hasGps
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                              : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {item.hasGps && item.lat != null && item.lng != null
                            ? `${item.lat.toFixed(4)}, ${item.lng.toFixed(4)}`
                            : t('survey.photo_no_gps_badge')}
                        </span>
                      </div>
                    </div>
                  ))}

                  {photoItems.length < 3 && (
                    <label
                      className={`min-h-[184px] rounded-xl border-2 border-dashed flex flex-col items-center justify-center p-4 gap-2 cursor-pointer transition-colors ${
                        isDark
                          ? 'border-white/20 hover:border-[#00c4de] bg-white/[0.02] hover:bg-[#00c4de]/5 text-gray-300'
                          : 'border-gray-300 hover:border-[#007b8b] bg-white/70 hover:bg-[#007b8b]/5 text-gray-700'
                      }`}
                    >
                      <span className="w-10 h-10 rounded-full bg-[#007b8b] dark:bg-[#00c4de] text-white dark:text-black flex items-center justify-center shadow-xs">
                        <Plus size={18} weight="bold" />
                      </span>
                      <span className="text-xs font-bold">{t('survey.btn_add_more_photo')}</span>
                      <input
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const files = Array.from(e.target.files || [])
                          if (files.length === 0) return
                          if (onPhotosSelect) {
                            onPhotosSelect(files)
                          } else {
                            onPhotoSelect(files[0])
                          }
                          e.target.value = ''
                        }}
                      />
                    </label>
                  )}
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {t('survey.selected_photos_limit', { count: photoItems.length })}
                </p>
              </div>
            ) : photoPreview ? (
              <div className="space-y-3">
                <img
                  src={photoPreview}
                  alt="Preview"
                  className="max-h-56 rounded-xl object-contain mx-auto border border-white/10 shadow-sm"
                />
                <p className="text-xs font-bold text-gray-900 dark:text-white">
                  {photoFile?.name}
                </p>
              </div>
            ) : (
              <>
                <Camera size={36} className="mb-2 text-[#007b8b] dark:text-[#00c4de]" weight="bold" />
                <span className="text-sm font-extrabold text-gray-900 dark:text-white">
                  {t('survey.drop_photo_title')}
                </span>
                <span className="text-xs text-gray-500 mt-1">
                  {t('survey.photo_multi_hint')}
                </span>
                <label className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors bg-[#007b8b] text-white hover:bg-[#006673] dark:bg-[#00c4de] dark:text-black dark:hover:bg-[#00b0c8]">
                  <Plus size={14} weight="bold" />
                  <span>{t('survey.btn_select_photo')}</span>
                  <input
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const files = Array.from(e.target.files || [])
                      if (files.length === 0) return
                      if (onPhotosSelect) {
                        onPhotosSelect(files)
                      } else {
                        onPhotoSelect(files[0])
                      }
                      e.target.value = ''
                    }}
                  />
                </label>
              </>
            )}
          </div>

          {/* Photo EXIF GPS Card (only show while analyzing or when GPS is missing) */}
          {effectivePhotosCount > 0 && (
            isAnalyzingGps ? (
              <div className="p-3.5 sm:p-4 rounded-xl border flex items-center gap-3 transition-colors bg-[#007b8b]/5 dark:bg-[#00c4de]/5 border-[#007b8b]/20 dark:border-[#00c4de]/20 text-[#007b8b] dark:text-[#00c4de]">
                <CircleNotch size={20} className="animate-spin shrink-0" />
                <p className="text-xs font-bold">{t('survey.checking_gps_title')}</p>
              </div>
            ) : !hasRequiredGps ? (
              <div
                className={`p-3.5 sm:p-4 rounded-xl border flex items-start gap-3 transition-colors ${
                  isDark
                    ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                    : 'bg-amber-50 border-amber-200 text-amber-800'
                }`}
              >
                <WarningCircle size={20} weight="bold" className="shrink-0 mt-0.5 text-amber-500" />
                <div className="flex-1 text-xs">
                  <p className="font-bold">{t('survey.photo_no_gps_title')}</p>
                  <p className="opacity-90 mt-0.5 leading-relaxed">{t('survey.photo_no_gps_desc')}</p>
                </div>
              </div>
            ) : null
          )}
        </div>
      )}

      {/* Next Step CTA */}
      <div className="pt-4 flex justify-end">
        <Button
          type="button"
          variant="primary"
          size="lg"
          disabled={!canProceed}
          onClick={onNext}
        >
          {t('survey.btn_next_step')}
        </Button>
      </div>
    </div>
  )
}
