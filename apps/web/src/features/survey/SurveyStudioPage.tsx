import { useState, useRef, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, WarningCircle } from '@phosphor-icons/react'
import { useTheme } from '@/context/ThemeContext'
import { useToast } from '@/context/ToastContext'
import { useTranslation } from 'react-i18next'
import { PageHeader } from '@shared/ui'
import { FullScreenDropzone } from '@/components/common/FullScreenDropzone'
import type { CoordinateSource } from '@shared/types'
import { submissionsService, type ChunkedUploadProgress } from '@/api/services/submissions.service'
import {
  parseGpxFile,
  extractImageFileMetadata,
  extractGpsFromVideoFile,
  createCompanionGpxFile,
  estimateEndCoordinate,
} from './utils'
import {
  SurveyMediaStep,
  SurveyDetailsStep,
  SurveyChunkProgress,
  SurveyFinishView,
  type SelectedPhotoItem,
} from './components'

export type SurveyStudioStep = 'media' | 'details' | 'uploading' | 'finish'

/**
 * SurveyStudioPage: Dedicated ingestion studio matching mobile's 3-step interaction:
 * Step 1: Media Selection & EXIF/Video-container GPS auto-detection
 * Step 2: Location Map Confirmation & Submission Metadata
 * Step 3: Chunked Upload Progress & Finish Screen
 */
export default function SurveyStudioPage() {
  const { isDark } = useTheme()
  const { t } = useTranslation('common')
  const toast = useToast()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const initialMode = searchParams.get('mode') === 'photo_gps' ? 'photo_gps' : 'video_gpx'

  const [currentStep, setCurrentStep] = useState<SurveyStudioStep>('media')
  const [mode, setMode] = useState<'video_gpx' | 'photo_gps'>(initialMode)
  const [capturedAt, setCapturedAt] = useState<string>(new Date().toISOString())
  const [videoFile, setVideoFile] = useState<File | null>(null)
  const [gpxFile, setGpxFile] = useState<File | null>(null)
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)
  const [photoItems, setPhotoItems] = useState<SelectedPhotoItem[]>([])

  // Coordinates & Trajectory
  const [photoLat, setPhotoLat] = useState<number | undefined>(undefined)
  const [photoLng, setPhotoLng] = useState<number | undefined>(undefined)
  const [endLat, setEndLat] = useState<number | undefined>(undefined)
  const [endLng, setEndLng] = useState<number | undefined>(undefined)
  const [durationSeconds, setDurationSeconds] = useState(60)
  const [note, setNote] = useState('')
  const [signDirection, setSignDirection] = useState<number | undefined>(undefined)
  const [hasAutoGps, setHasAutoGps] = useState(false)
  const [isAnalyzingGps, setIsAnalyzingGps] = useState(false)
  const [gpxPointsCount, setGpxPointsCount] = useState<number | undefined>()

  // Chunked Upload State
  const [isUploading, setIsUploading] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const isPausedRef = useRef(false)
  const abortControllerRef = useRef<AbortController | null>(null)

  useEffect(() => {
    isPausedRef.current = isPaused
  }, [isPaused])

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort()
    }
  }, [])

  const [chunkProgress, setChunkProgress] = useState<ChunkedUploadProgress>({
    step: 'initializing',
    percent: 0,
  })
  const [submittedId, setSubmittedId] = useState<string | undefined>()
  const [submittedStatus, setSubmittedStatus] = useState<string>('QUEUED')
  const [error, setError] = useState('')

  const [routeCoordinates, setRouteCoordinates] = useState<[number, number][]>([])

  const hasRequiredGps =
    mode === 'video_gpx'
      ? Boolean(videoFile && hasAutoGps)
      : photoItems.length > 0
        ? photoItems.every((p) => p.hasGps && p.lat != null && p.lng != null)
        : Boolean(photoFile && hasAutoGps && photoLat != null && photoLng != null)

  const isMediaValid = !isAnalyzingGps && hasRequiredGps

  const handleStepClick = (targetStep: SurveyStudioStep) => {
    if (isUploading) return

    if (targetStep === 'media') {
      setCurrentStep('media')
      return
    }

    if (targetStep === 'details') {
      if (isMediaValid) {
        setCurrentStep('details')
      } else {
        if (mode === 'photo_gps' && photoFile && !hasAutoGps) {
          toast.warning(t('survey.err_photo_no_exif'))
        } else if (mode === 'video_gpx' && videoFile && !hasAutoGps) {
          toast.warning(t('survey.err_video_no_gps'))
        }
      }
      return
    }

    if (targetStep === 'uploading') {
      if (currentStep === 'uploading' || currentStep === 'finish') {
        setCurrentStep('uploading')
      }
    }
  }

  const handleModeChange = (newMode: 'video_gpx' | 'photo_gps') => {
    setMode(newMode)
    setVideoFile(null)
    setPhotoFile(null)
    setPhotoPreview(null)
    setPhotoItems([])
    setGpxFile(null)
    setGpxPointsCount(undefined)
    setRouteCoordinates([])
    setHasAutoGps(false)
    setIsAnalyzingGps(false)
    setPhotoLat(undefined)
    setPhotoLng(undefined)
    setEndLat(undefined)
    setEndLng(undefined)
  }

  const syncPrimaryFromPhotoItems = (items: SelectedPhotoItem[]) => {
    const first = items[0]
    if (!first) {
      setPhotoFile(null)
      setPhotoPreview(null)
      setPhotoLat(undefined)
      setPhotoLng(undefined)
      setEndLat(undefined)
      setEndLng(undefined)
      setHasAutoGps(false)
      return
    }
    setPhotoFile(first.file)
    setPhotoPreview(first.preview)
    setPhotoLat(first.lat)
    setPhotoLng(first.lng)
    setHasAutoGps(items.every((p) => p.hasGps && p.lat != null && p.lng != null))
    if (first.capturedAt) {
      setCapturedAt(first.capturedAt)
    }
    if (first.lat != null && first.lng != null) {
      const end = estimateEndCoordinate(first.lng, first.lat, 60)
      setEndLng(end[0])
      setEndLat(end[1])
    }
  }

  const handlePhotosSelect = async (files: File[]) => {
    const remainingSlots = Math.max(0, 3 - photoItems.length)
    if (remainingSlots <= 0) {
      toast.warning(t('survey.max_photos_reached'))
      return
    }
    const picked = files.slice(0, remainingSlots)
    setGpxFile(null)
    setGpxPointsCount(undefined)
    setIsAnalyzingGps(true)

    try {
      const newItems: SelectedPhotoItem[] = await Promise.all(
        picked.map(async (file, index) => {
          const preview = await new Promise<string>((resolve) => {
            const reader = new FileReader()
            reader.onloadend = () => resolve((reader.result as string) || '')
            reader.readAsDataURL(file)
          })
          try {
            const meta = await extractImageFileMetadata(file)
            const hasGps = Boolean(meta.latitude && meta.longitude)
            return {
              id: `${Date.now()}-${index}-${file.name}`,
              file,
              preview,
              lat: meta.latitude ?? undefined,
              lng: meta.longitude ?? undefined,
              capturedAt: meta.capturedAt ?? undefined,
              hasGps,
            }
          } catch {
            return {
              id: `${Date.now()}-${index}-${file.name}`,
              file,
              preview,
              hasGps: false,
            }
          }
        })
      )
      const combined = [...photoItems, ...newItems]
      setPhotoItems(combined)
      syncPrimaryFromPhotoItems(combined)
    } finally {
      setIsAnalyzingGps(false)
    }
  }

  const handleRemovePhoto = (id: string) => {
    const next = photoItems.filter((item) => item.id !== id)
    setPhotoItems(next)
    syncPrimaryFromPhotoItems(next)
  }

  // Handle Photo Selection with automatic EXIF GPS extraction
  const handlePhotoSelect = async (file: File) => {
    setPhotoFile(file)
    // Clear any previous GPX file and GPS state
    setGpxFile(null)
    setGpxPointsCount(undefined)
    setHasAutoGps(false)
    setIsAnalyzingGps(true)

    const reader = new FileReader()
    reader.onloadend = () => {
      setPhotoPreview(reader.result as string)
    }
    reader.readAsDataURL(file)

    try {
      const meta = await extractImageFileMetadata(file)
      if (meta.latitude && meta.longitude) {
        setPhotoLat(meta.latitude)
        setPhotoLng(meta.longitude)
        setHasAutoGps(true)
        if (meta.capturedAt) {
          setCapturedAt(meta.capturedAt)
        }
        const end = estimateEndCoordinate(meta.longitude, meta.latitude, 60)
        setEndLng(end[0])
        setEndLat(end[1])
      } else {
        setHasAutoGps(false)
        setGpxFile(null)
        setGpxPointsCount(undefined)
        setPhotoLat(undefined)
        setPhotoLng(undefined)
        setEndLat(undefined)
        setEndLng(undefined)
      }
    } catch (err) {
      console.warn('[SurveyStudio] Failed to inspect image EXIF:', err)
      setHasAutoGps(false)
      setPhotoLat(undefined)
      setPhotoLng(undefined)
      setEndLat(undefined)
      setEndLng(undefined)
    } finally {
      setIsAnalyzingGps(false)
    }
  }

  // Handle Video Selection with container GPS extraction (QuickTime, NMEA, camm, GPMF, loci)
  const handleVideoSelect = async (file: File) => {
    setVideoFile(file)
    // Clear any previous GPX file and GPS state
    setGpxFile(null)
    setGpxPointsCount(undefined)
    setRouteCoordinates([])
    setHasAutoGps(false)
    setIsAnalyzingGps(true)

    try {
      const meta = await extractGpsFromVideoFile(file)
      const dur = meta?.durationSeconds || 60
      setDurationSeconds(dur)

      if (meta && meta.latitude && meta.longitude) {
        setPhotoLat(meta.latitude)
        setPhotoLng(meta.longitude)
        setHasAutoGps(true)
        if (meta.capturedAt) {
          setCapturedAt(meta.capturedAt)
        }

        if (meta.trackPoints && meta.trackPoints.length > 1) {
          setRouteCoordinates(meta.trackPoints)
          const lastPt = meta.trackPoints[meta.trackPoints.length - 1]
          setEndLat(lastPt[0])
          setEndLng(lastPt[1])
          setGpxPointsCount(meta.trackPoints.length)

          const companionGpx = createCompanionGpxFile({
            startCoordinate: [meta.longitude, meta.latitude],
            endCoordinate: [lastPt[1], lastPt[0]],
            trackPoints: meta.trackPoints,
            capturedAt: meta.capturedAt || capturedAt || new Date().toISOString(),
            durationSeconds: dur,
            fileName: `${file.name.replace(/\.[^/.]+$/, '')}-telemetry.gpx`,
          })
          setGpxFile(companionGpx)
        } else {
          const end = estimateEndCoordinate(meta.longitude, meta.latitude, dur)
          setEndLng(end[0])
          setEndLat(end[1])
          setRouteCoordinates([[meta.latitude, meta.longitude], [end[1], end[0]]])

          // Auto-generate companion GPX file from video telemetry
          const companionGpx = createCompanionGpxFile({
            startCoordinate: [meta.longitude, meta.latitude],
            endCoordinate: end,
            capturedAt: meta.capturedAt || capturedAt || new Date().toISOString(),
            durationSeconds: dur,
            fileName: `${file.name.replace(/\.[^/.]+$/, '')}-companion.gpx`,
          })
          setGpxFile(companionGpx)
          setGpxPointsCount(2)
        }
      } else {
        setHasAutoGps(false)
        setGpxFile(null)
        setGpxPointsCount(undefined)
        setRouteCoordinates([])
        setPhotoLat(undefined)
        setPhotoLng(undefined)
        setEndLat(undefined)
        setEndLng(undefined)
      }
    } catch (err) {
      console.warn('[SurveyStudio] Failed to inspect video file for GPS:', err)
      setHasAutoGps(false)
      setGpxFile(null)
      setGpxPointsCount(undefined)
      setRouteCoordinates([])
      setPhotoLat(undefined)
      setPhotoLng(undefined)
      setEndLat(undefined)
      setEndLng(undefined)
    } finally {
      setIsAnalyzingGps(false)
    }
  }

  // Handle GPX Trajectory Selection (Strictly .gpx)
  const handleGpxSelect = async (file: File) => {
    try {
      if (!file.name.toLowerCase().endsWith('.gpx') && !file.type.includes('gpx')) {
        toast.warning(t('survey.err_gpx_format'))
        return
      }

      setGpxFile(file)
      const parsed = await parseGpxFile(file)
      if (parsed.firstPoint) {
        setPhotoLat(parsed.firstPoint.latitude)
        setPhotoLng(parsed.firstPoint.longitude)
        setGpxPointsCount(parsed.totalPoints)
        setHasAutoGps(true)
        if (parsed.lastPoint) {
          setEndLat(parsed.lastPoint.latitude)
          setEndLng(parsed.lastPoint.longitude)
        }
        if (parsed.coordinates && parsed.coordinates.length > 0) {
          const latLngs: [number, number][] = parsed.coordinates.map(([lon, lat]) => [lat, lon])
          setRouteCoordinates(latLngs)
        }
        if (parsed.startTime) {
          setCapturedAt(parsed.startTime)
        }
        toast.success(
          t('survey.gpx_parsed_msg', { count: parsed.totalPoints }),
          t('survey.gpx_valid_title')
        )
      }
    } catch (err) {
      console.warn('[SurveyStudio] Failed to parse GPX file:', err)
      toast.error(t('survey.err_gpx_read'))
    }
  }

  // Submit Chunked Upload
  const handleUpload = async () => {
    if (isUploading) return
    setError('')

    if (!hasRequiredGps) {
      if (mode === 'photo_gps') {
        setError(t('survey.err_photo_gps_required'))
        toast.warning(t('survey.err_photo_no_exif'))
      } else {
        setError(t('survey.err_video_gps_required'))
        toast.warning(t('survey.err_video_no_gps'))
      }
      setCurrentStep('media')
      return
    }

    if (photoLat == null || photoLng == null) {
      setError(t('survey.err_coord_required'))
      toast.warning(t('survey.err_coord_required_short'))
      setCurrentStep('details')
      return
    }

    const captureTimestamp = capturedAt ? new Date(capturedAt).getTime() : NaN
    if (!Number.isFinite(captureTimestamp)) {
      setError(t('survey.err_captured_at_invalid'))
      toast.warning(t('survey.err_captured_at_invalid'))
      setCurrentStep('details')
      return
    }
    const now = Date.now()
    if (captureTimestamp > now + 5 * 60 * 1000) {
      setError(t('survey.captured_at_future'))
      toast.warning(t('survey.captured_at_future'))
      setCurrentStep('details')
      return
    }
    if (captureTimestamp < now - 30 * 86400 * 1000) {
      setError(t('survey.captured_at_too_old'))
      toast.warning(t('survey.captured_at_too_old'))
      setCurrentStep('details')
      return
    }

    setIsUploading(true)
    setIsPaused(false)
    isPausedRef.current = false
    setCurrentStep('uploading')

    const abortController = new AbortController()
    abortControllerRef.current = abortController

    try {
      const isVideo = mode === 'video_gpx'
      if (isVideo) {
        const targetFile = videoFile!
        let finalGpx = gpxFile
        // Auto-synthesize companion GPX if video without separate GPX file
        if (!finalGpx && photoLng != null && photoLat != null) {
          const finalEndLng = endLng ?? photoLng
          const finalEndLat = endLat ?? photoLat
          finalGpx = createCompanionGpxFile({
            startCoordinate: [photoLng, photoLat],
            endCoordinate: [finalEndLng, finalEndLat],
            trackPoints: routeCoordinates.length > 1 ? routeCoordinates : undefined,
            capturedAt: capturedAt || new Date().toISOString(),
            durationSeconds: durationSeconds || 60,
            fileName: `${targetFile.name.replace(/\.[^/.]+$/, '')}-companion.gpx`,
          })
        }

        const result = await submissionsService.executeFullChunkedUpload(targetFile, {
          submissionType: 'VIDEO_GPX',
          capturedAt: capturedAt || new Date().toISOString(),
          coordinateSource: 'FILE GPX',
          note: note.trim() || undefined,
          latitude: photoLat,
          longitude: photoLng,
          durationSeconds: durationSeconds || 60,
          gpxFile: finalGpx || undefined,
          signal: abortController.signal,
          checkPaused: () => isPausedRef.current,
          onProgress: (p) => {
            setChunkProgress(p)
          },
        })

        setSubmittedId(result.submissionId)
        setSubmittedStatus(result.status || 'QUEUED')
      } else {
        const photosToUpload =
          photoItems.length > 0
            ? photoItems
            : [
                {
                  id: 'single',
                  file: photoFile!,
                  preview: photoPreview || '',
                  lat: photoLat,
                  lng: photoLng,
                  capturedAt,
                  hasGps: hasAutoGps,
                },
              ]

        const trimmedNote = note.trim()
        const directionTag =
          signDirection != null ? `[TrafficDirection: ${Math.round(signDirection)}°]` : ''
        const finalPhotoNote = directionTag
          ? trimmedNote
            ? `${trimmedNote}\n${directionTag}`
            : directionTag
          : trimmedNote || undefined

        let lastResult: { submissionId: string; status: string } | null = null
        for (let i = 0; i < photosToUpload.length; i++) {
          const item = photosToUpload[i]
          const basePercent = Math.round((i / photosToUpload.length) * 100)
          const slicePercent = 100 / photosToUpload.length
          const source: CoordinateSource = item.hasGps ? 'IMAGE EXIF' : 'DEVICE_GPS'
          lastResult = await submissionsService.executeFullChunkedUpload(item.file, {
            submissionType: 'SINGLE_IMAGE',
            capturedAt: item.capturedAt || capturedAt || new Date().toISOString(),
            coordinateSource: source,
            note: finalPhotoNote,
            latitude: item.lat ?? photoLat,
            longitude: item.lng ?? photoLng,
            durationSeconds: 60,
            signal: abortController.signal,
            checkPaused: () => isPausedRef.current,
            onProgress: (p) => {
              setChunkProgress({
                ...p,
                percent: Math.min(100, Math.round(basePercent + (p.percent / 100) * slicePercent)),
              })
            },
          })
        }

        setSubmittedId(lastResult?.submissionId)
        setSubmittedStatus(lastResult?.status || 'QUEUED')
      }
      setCurrentStep('finish')
      toast.success(t('survey.upload_success_title'))
    } catch (err: any) {
      if (abortController.signal.aborted) {
        toast.info(t('survey.info_upload_cancelled'))
        setCurrentStep('details')
        return
      }
      console.error('[SurveyStudio] Upload error:', err)
      setError(err.message || t('survey.err_upload_retry'))
      toast.error(err.message || t('survey.err_upload_failed'))
      setCurrentStep('details')
    } finally {
      setIsUploading(false)
    }
  }

  const handleReset = () => {
    abortControllerRef.current?.abort()
    setCurrentStep('media')
    setSubmittedId(undefined)
    setVideoFile(null)
    setGpxFile(null)
    setPhotoFile(null)
    setPhotoPreview(null)
    setPhotoItems([])
    setPhotoLat(undefined)
    setPhotoLng(undefined)
    setEndLat(undefined)
    setEndLng(undefined)
    setNote('')
    setSignDirection(undefined)
    setChunkProgress({ step: 'initializing', percent: 0 })
    setError('')
  }

  const handleGlobalDropFiles = (fileList: FileList) => {
    const files = Array.from(fileList)
    if (files.length === 0) return

    const imageFiles = files.filter(
      (f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp)$/i.test(f.name),
    )
    const videoFiles = files.filter(
      (f) => f.type.startsWith('video/') || /\.(mp4|mov|mkv)$/i.test(f.name),
    )
    const gpxFiles = files.filter((f) => /\.gpx$/i.test(f.name))

    if (imageFiles.length > 0 && (mode === 'photo_gps' || videoFiles.length === 0)) {
      if (mode !== 'photo_gps') setMode('photo_gps')
      void handlePhotosSelect(imageFiles)
      return
    }
    if (videoFiles.length > 0) {
      if (mode !== 'video_gpx') setMode('video_gpx')
      void handleVideoSelect(videoFiles[0])
      return
    }
    if (gpxFiles.length > 0) {
      if (mode !== 'video_gpx') setMode('video_gpx')
      void handleGpxSelect(gpxFiles[0])
    }
  }

  return (
    <div className="min-h-screen pb-16 transition-colors">
      <FullScreenDropzone
        enabled={currentStep === 'media' && !isUploading}
        onDropFiles={handleGlobalDropFiles}
        label={t('survey.dropzone_label')}
      />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        <PageHeader
          bordered
          title={
            <span className="inline-flex items-center gap-3 flex-wrap">
              <button
                type="button"
                onClick={() => navigate('/workspace?tab=survey')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border tracking-normal transition-colors cursor-pointer ${
                  isDark
                    ? 'bg-white/5 border-white/10 text-gray-200 hover:bg-white/10'
                    : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50 shadow-xs'
                }`}
              >
                <ArrowLeft size={15} weight="bold" />
                <span>{t('reviewer.bounty.btn_back')}</span>
              </button>
              <span>{t('survey.title')}</span>
            </span>
          }
        />

        {/* Stepper Progress Bar (Interactive & Clean) */}
        {currentStep !== 'finish' && (
          <div
            className={`p-1.5 sm:p-2 rounded-2xl border flex items-center justify-between text-xs font-bold transition-colors ${isDark ? 'bg-white/5 border-white/10' : 'bg-white border-gray-200 shadow-xs'
              }`}
          >
            {/* Step 1: Media */}
            <button
              type="button"
              onClick={() => handleStepClick('media')}
              disabled={isUploading}
              title={t('survey.stepper_media')}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl transition-all ${currentStep === 'media'
                ? isDark
                  ? 'bg-[#00c4de]/10 text-[#00c4de]'
                  : 'bg-[#007b8b]/10 text-[#007b8b]'
                : isMediaValid
                  ? 'text-gray-700 dark:text-gray-300 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer'
                  : 'text-gray-400 dark:text-gray-500 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer'
                }`}
            >
              <span
                className={`w-2.5 h-2.5 rounded-full transition-all shrink-0 ${currentStep === 'media'
                  ? 'bg-[#007b8b] dark:bg-[#00c4de] ring-4 ring-[#007b8b]/20 dark:ring-[#00c4de]/20'
                  : isMediaValid
                    ? 'bg-emerald-500'
                    : 'bg-gray-300 dark:bg-gray-600'
                  }`}
              />
              <span className="truncate">{t('survey.stepper_media')}</span>
            </button>

            {/* Divider 1 */}
            <div
              className={`flex-1 h-px mx-1 sm:mx-3 transition-colors ${isMediaValid
                ? 'bg-emerald-500/40 dark:bg-emerald-500/30'
                : 'bg-gray-200 dark:bg-white/10'
                }`}
            />

            {/* Step 2: Location and Details */}
            <button
              type="button"
              onClick={() => handleStepClick('details')}
              disabled={!isMediaValid || isUploading}
              title={isMediaValid ? t('survey.stepper_details') : t('survey.stepper_select_media_first')}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl transition-all ${currentStep === 'details'
                ? isDark
                  ? 'bg-[#00c4de]/10 text-[#00c4de]'
                  : 'bg-[#007b8b]/10 text-[#007b8b]'
                : isMediaValid
                  ? 'text-gray-700 dark:text-gray-300 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer'
                  : 'text-gray-400 dark:text-gray-600 opacity-60 cursor-not-allowed'
                }`}
            >
              <span
                className={`w-2.5 h-2.5 rounded-full transition-all shrink-0 ${currentStep === 'details'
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

            {/* Divider 2 */}
            <div
              className={`flex-1 h-px mx-1 sm:mx-3 transition-colors ${currentStep === 'uploading'
                ? 'bg-emerald-500/40 dark:bg-emerald-500/30'
                : 'bg-gray-200 dark:bg-white/10'
                }`}
            />

            {/* Step 3: AI Processing */}
            <button
              type="button"
              onClick={() => handleStepClick('uploading')}
              disabled={currentStep !== 'uploading'}
              title={t('survey.stepper_upload')}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl transition-all ${currentStep === 'uploading'
                ? isDark
                  ? 'bg-[#00c4de]/10 text-[#00c4de]'
                  : 'bg-[#007b8b]/10 text-[#007b8b]'
                : 'text-gray-400 dark:text-gray-600 opacity-60 cursor-not-allowed'
                }`}
            >
              <span
                className={`w-2.5 h-2.5 rounded-full transition-all shrink-0 ${currentStep === 'uploading'
                  ? 'bg-[#007b8b] dark:bg-[#00c4de] ring-4 ring-[#007b8b]/20 dark:ring-[#00c4de]/20'
                  : 'bg-gray-300 dark:bg-gray-700'
                  }`}
              />
              <span className="truncate">{t('survey.stepper_upload')}</span>
            </button>
          </div>
        )}

        {/* Error Alert */}
        {error && (
          <div className="p-4 rounded-xl bg-red-500/15 border border-red-500/30 text-red-600 dark:text-red-400 text-xs sm:text-sm flex items-center gap-2.5 font-semibold">
            <WarningCircle size={18} weight="bold" className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Stepped Body Container */}
        <div
          className={`p-6 sm:p-8 rounded-3xl border shadow-sm ${isDark ? 'bg-[#071317] border-white/10' : 'bg-white border-gray-200'
            }`}
        >
          {currentStep === 'media' && (
            <SurveyMediaStep
              mode={mode}
              onModeChange={handleModeChange}
              videoFile={videoFile}
              gpxFile={gpxFile}
              photoFile={photoFile}
              photoPreview={photoPreview}
              photoItems={photoItems}
              hasAutoGps={hasAutoGps}
              isAnalyzingGps={isAnalyzingGps}
              photoLat={photoLat}
              photoLng={photoLng}
              gpxPointsCount={gpxPointsCount}
              onPhotoSelect={handlePhotoSelect}
              onPhotosSelect={handlePhotosSelect}
              onRemovePhoto={handleRemovePhoto}
              onVideoSelect={handleVideoSelect}
              onGpxSelect={handleGpxSelect}
              onNext={() => {
                if (isMediaValid) {
                  setCurrentStep('details')
                } else {
                  if (mode === 'photo_gps' && photoFile && !hasAutoGps) {
                    toast.warning(t('survey.err_photo_no_exif'))
                  } else if (mode === 'video_gpx' && videoFile && !hasAutoGps) {
                    toast.warning(t('survey.err_video_no_gps'))
                  }
                }
              }}
              isDark={isDark}
            />
          )}

          {currentStep === 'details' && (
            <SurveyDetailsStep
              mode={mode}
              videoFile={videoFile}
              photoFile={photoFile}
              photoPreview={photoPreview}
              photoItems={photoItems}
              capturedAt={capturedAt}
              note={note}
              lat={photoLat}
              lng={photoLng}
              endLat={endLat}
              endLng={endLng}
              routeCoordinates={routeCoordinates}
              durationSeconds={durationSeconds}
              hasAutoGps={hasAutoGps}
              signDirection={signDirection}
              isUploading={isUploading}
              isDark={isDark}
              onCapturedAtChange={setCapturedAt}
              onNoteChange={setNote}
              onSignDirectionChange={setSignDirection}
              onBack={() => setCurrentStep('media')}
              onSubmit={handleUpload}
            />
          )}

          {currentStep === 'uploading' && (
            <div className="py-6 space-y-6">
              <SurveyChunkProgress
                progress={chunkProgress}
                isPaused={isPaused}
                isDark={isDark}
                onTogglePause={() => setIsPaused((p) => !p)}
              />
            </div>
          )}

          {currentStep === 'finish' && (
            <SurveyFinishView
              submissionId={submittedId}
              status={submittedStatus}
              isDark={isDark}
              onReset={handleReset}
            />
          )}
        </div>
      </div>
    </div>
  )
}
