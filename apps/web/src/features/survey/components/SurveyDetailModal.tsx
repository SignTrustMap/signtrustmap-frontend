import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  X,
  WarningCircle,
  Compass,
  ArrowCounterClockwise,
  ArrowsClockwise,
  Check,
  Copy,
  MagnifyingGlassPlus,
  ChartBar,
  CheckCircle,
} from '@phosphor-icons/react'
import { useTheme } from '@/context/ThemeContext'
import { useTranslation } from 'react-i18next'
import { Modal } from '@/components/common/Modal'
import { SurveyRouteMap } from './SurveyRouteMap'
import { submissionsService } from '@/api/services/submissions.service'
import { resolveImageUrl } from '@/features/product/utils/signUrlHelpers'
import type { SurveySubmissionItem, ExtractedCandidateItem } from '@/data'
import type { SubmissionStatus } from '@shared/types'

interface SurveyDetailModalProps {
  isOpen: boolean
  onClose: () => void
  submission: SurveySubmissionItem | null
  getStatusBadge: (status: SurveySubmissionItem['status']) => {
    label: string
    bg: string
    icon?: React.ReactNode
  }
}

interface LiveSubmissionMeta {
  id: string
  status: SubmissionStatus
  submissionType?: string
  note?: string | null
  coordinateSource?: string | null
  latitude?: number | null
  longitude?: number | null
  capturedAt?: string | null
  createdAt?: string | null
  failureReason?: string | null
  totalCandidatesExtracted?: number | null
}

export function SurveyDetailModal({
  isOpen,
  onClose,
  submission,
  getStatusBadge,
}: SurveyDetailModalProps) {
  const { isDark } = useTheme()
  const { t, i18n } = useTranslation('common')
  const [selectedCandidate, setSelectedCandidate] = useState<ExtractedCandidateItem | null>(null)
  const [liveMeta, setLiveMeta] = useState<LiveSubmissionMeta | null>(null)
  const [liveCandidates, setLiveCandidates] = useState<ExtractedCandidateItem[]>([])
  const [primaryImageUrl, setPrimaryImageUrl] = useState<string>('')
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [copiedId, setCopiedId] = useState(false)
  const [zoomedImageUrl, setZoomedImageUrl] = useState<string | null>(null)

  const currentPipelineStatus: SubmissionStatus =
    liveMeta?.status ||
    (submission?.stage?.toUpperCase() as SubmissionStatus) ||
    (submission?.status === 'Completed'
      ? 'COMPLETED'
      : submission?.status === 'Failed'
      ? 'FAILED'
      : 'DETECTING')

  const fetchStatus = useCallback(
    async (manual = false) => {
      if (!submission?.id) return
      if (manual) setIsRefreshing(true)
      try {
        const res = await submissionsService.getSubmissionStatus(submission.id)
        if (!res?.submission) return
        const sub = res.submission as any
        setLiveMeta({
          id: sub.id,
          status: sub.status,
          submissionType: sub.submissionType,
          note: sub.note,
          coordinateSource: sub.coordinateSource,
          latitude: sub.latitude,
          longitude: sub.longitude,
          capturedAt: sub.capturedAt,
          createdAt: sub.createdAt,
          failureReason: sub.failureReason,
          totalCandidatesExtracted: sub.totalCandidatesExtracted,
        })

        // Resolve primary uploaded photo (for photo_gps / SINGLE_IMAGE)
        const rawMediaFiles = Array.isArray((res as any).mediaFiles)
          ? (res as any).mediaFiles
          : Array.isArray(sub.mediaFiles)
          ? sub.mediaFiles
          : []
        let foundImgUrl = ''
        for (const m of rawMediaFiles) {
          const mType = String(m.mediaType || m.media_type || '').toUpperCase()
          const rawUrl = m.fileUrl || m.file_url || m.storageKey || m.url || ''
          if (mType === 'IMAGE' && rawUrl) {
            foundImgUrl = resolveImageUrl(rawUrl)
            break
          }
        }
        if (!foundImgUrl && Array.isArray((res as any).sessions)) {
          for (const s of (res as any).sessions) {
            const sType = String(s.mediaType || s.media_type || '').toUpperCase()
            const rawUrl = s.storageKey || s.storage_key || s.fileUrl || s.file_url || s.url || ''
            if (sType === 'IMAGE' && rawUrl) {
              foundImgUrl = resolveImageUrl(rawUrl)
              break
            }
          }
        }

        if (Array.isArray(res.candidates) && res.candidates.length > 0) {
          const mapped: ExtractedCandidateItem[] = res.candidates.map((c: any, idx: number) => {
            const signType = c.predictedSignType
            const signCode = signType?.signCode || c.code || 'P.102'
            const sec = c.timestampSec ?? idx * 5
            const mins = Math.floor(sec / 60)
            const remainingSec = sec % 60
            const timestampStr = `${String(mins).padStart(2, '0')}:${String(remainingSec).padStart(2, '0')}`
            const rawCrop = c.signCropUrl || c.sign_crop_url || c.cropUrl || ''
            if (!foundImgUrl && (c.bestFrameUrl || c.best_frame_url)) {
              foundImgUrl = resolveImageUrl(c.bestFrameUrl || c.best_frame_url)
            }

            return {
              id: c.id || `CAND-${idx}`,
              signCode,
              signName: signType?.nameVi || signType?.nameEn || c.name || t('survey.recaptures.sign_fallback'),
              category: (signCode?.charAt(0) || c.category || 'P') as any,
              confidence: c.confidence ?? 0.88,
              cropFrameSec: sec,
              timestampStr,
              lat: c.latitude ?? submission.routePoints?.[0]?.[0] ?? 10.7769,
              lng: c.longitude ?? submission.routePoints?.[0]?.[1] ?? 106.7009,
              trafficDirection: c.trafficDirection || 'Northbound',
              distanceMeters: c.distanceMeters ?? 12.5,
              reviewStatus:
                c.status === 'APPROVED' ? 'Approved' : c.status === 'REJECTED' ? 'Rejected' : 'Pending',
              reviewCount: c.reviewCount ?? 1,
              reviewerVoteRatio: c.reviewerVoteRatio,
              cropImageUrl: resolveImageUrl(rawCrop, signCode),
            }
          })
          setLiveCandidates(mapped)
        } else {
          setLiveCandidates([])
        }

        setPrimaryImageUrl(foundImgUrl)
      } catch {
        // Keep static props if request fails
      } finally {
        if (manual) setIsRefreshing(false)
      }
    },
    [submission?.id, submission?.routePoints],
  )

  useEffect(() => {
    if (!isOpen || !submission?.id) {
      setLiveMeta(null)
      setLiveCandidates([])
      setPrimaryImageUrl('')
      setZoomedImageUrl(null)
      return
    }

    void fetchStatus(false)

    const isProcessing =
      submission.status === 'Processing' ||
      !['COMPLETED', 'FAILED', 'REJECTED', 'NO_SIGN_DETECTED'].includes(currentPipelineStatus)

    let interval: ReturnType<typeof setInterval> | null = null
    if (isProcessing) {
      interval = setInterval(() => {
        void fetchStatus(false)
      }, 5000)
    }

    return () => {
      if (interval) clearInterval(interval)
    }
  }, [isOpen, submission?.id, submission?.status, currentPipelineStatus, fetchStatus])

  if (!submission) return null

  const badge = getStatusBadge(submission.status)
  const displayCandidates = liveCandidates.length > 0 ? liveCandidates : submission.candidates || []
  const isVideo =
    liveMeta?.submissionType === 'VIDEO_GPX' || submission.mediaType === 'video_gpx'
  const dateLocale = i18n.language?.startsWith('en') ? 'en-US' : 'vi-VN'
  const formatDisplayDate = (iso?: string | null) => {
    if (!iso) return submission.uploadDate
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return submission.uploadDate
    return d.toLocaleString(dateLocale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const isFailed =
    submission.status === 'Failed' ||
    currentPipelineStatus === 'FAILED' ||
    currentPipelineStatus === 'REJECTED'
  const isCompleted =
    submission.status === 'Completed' ||
    currentPipelineStatus === 'COMPLETED' ||
    currentPipelineStatus === 'NO_SIGN_DETECTED'

  const extractedCount =
    liveMeta?.totalCandidatesExtracted ??
    (displayCandidates.length > 0 ? displayCandidates.length : submission.detectedSignsCount)

  const gpsSourceLabel = (() => {
    const src = (liveMeta?.coordinateSource || '').toUpperCase()
    if (src === 'EXIF' || src === 'IMAGE') return t('survey.detail.gps_source_image')
    if (src === 'GPX') return t('survey.detail.gps_source_gpx')
    if (src === 'DEVICE' || src === 'GPS') return t('survey.detail.gps_source_device')
    return isVideo ? t('survey.detail.gps_source_gpx') : t('survey.detail.gps_source_image')
  })()

  const noteText =
    (liveMeta?.note ?? submission.tripName)?.trim() || t('survey.detail.no_note')
  const coordSuffix =
    liveMeta?.latitude != null && liveMeta?.longitude != null
      ? `GPS: ${liveMeta.latitude}, ${liveMeta.longitude}`
      : submission.route

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(submission.id)
      setCopiedId(true)
      setTimeout(() => setCopiedId(false), 1800)
    } catch {
      // Ignore clipboard errors
    }
  }

  const cardClass = `rounded-2xl border p-4 sm:p-5 transition-colors ${
    isDark ? 'bg-white/[0.03] border-white/10' : 'bg-white border-gray-200 shadow-xs'
  }`

  return (
    <>
      <Modal isOpen={isOpen} onClose={onClose} maxWidth="max-w-2xl" topSpacing="pt-6 sm:pt-10 pb-8">
        <div
          className={`rounded-2xl border shadow-2xl transition-colors max-h-[88vh] overflow-hidden flex flex-col ${
            isDark
              ? 'bg-[#071317] border-white/10 text-gray-100'
              : 'bg-gray-50 border-[#E8E4E3] text-gray-900'
          }`}
        >
          {/* ─── Header ──────────────────────────────────────────────────── */}
          <div
            className={`px-5 sm:px-6 py-4 border-b flex items-center justify-between gap-4 shrink-0 ${
              isDark ? 'bg-[#071317] border-white/10' : 'bg-white border-gray-200'
            }`}
          >
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-gray-900 dark:text-white">
                {t('survey.detail.title')}
              </h2>
              <p className="text-xs font-mono text-gray-500 dark:text-gray-400 truncate">
                #{submission.id.slice(0, 10)}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void fetchStatus(true)}
                disabled={isRefreshing}
                className={`p-2 rounded-xl border transition-colors cursor-pointer disabled:opacity-50 ${
                  isDark
                    ? 'border-white/10 hover:bg-white/10 text-gray-300'
                    : 'border-gray-200 hover:bg-gray-100 text-gray-600'
                }`}
              >
                <ArrowsClockwise size={17} className={isRefreshing ? 'animate-spin' : ''} />
              </button>

              <button
                type="button"
                onClick={onClose}
                className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                  isDark
                    ? 'border-white/10 hover:bg-white/10 text-gray-400 hover:text-white'
                    : 'border-gray-200 hover:bg-gray-100 text-gray-500 hover:text-gray-900'
                }`}
              >
                <X size={17} />
              </button>
            </div>
          </div>

          {/* ─── Scrollable Body ─────────────────────────────────────────── */}
          <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
            {/* 1. Status & 3-step Stepper Card */}
            <div
              className={`rounded-2xl border p-4 sm:p-5 space-y-5 ${
                isCompleted
                  ? isDark
                    ? 'bg-emerald-950/20 border-emerald-500/30'
                    : 'bg-emerald-50/40 border-emerald-200'
                  : isFailed
                  ? isDark
                    ? 'bg-red-950/20 border-red-500/30'
                    : 'bg-red-50/40 border-red-200'
                  : isDark
                  ? 'bg-[#00c4de]/5 border-[#00c4de]/25'
                  : 'bg-teal-50/40 border-teal-200'
              }`}
            >
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <span className={`text-xs font-bold px-3 py-1 rounded-full border ${badge.bg}`}>
                  {badge.label}
                </span>
                <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">
                  {formatDisplayDate(liveMeta?.createdAt)}
                </span>
              </div>

              {/* 3-step horizontal progress */}
              <div className="grid grid-cols-[auto_1fr_auto_1fr_auto] items-center gap-2 px-2">
                {/* Step 1: Uploaded */}
                <div className="flex flex-col items-center gap-1.5">
                  <div className="w-7 h-7 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-xs">
                    <Check size={14} weight="bold" />
                  </div>
                  <span className="text-[11px] font-semibold text-gray-700 dark:text-gray-300 whitespace-nowrap">
                    {t('survey.detail.step_uploaded')}
                  </span>
                </div>

                <div
                  className={`h-0.5 rounded-full mb-5 ${
                    isCompleted || !isFailed ? 'bg-emerald-500' : 'bg-red-400'
                  }`}
                />

                {/* Step 2: AI Detection */}
                <div className="flex flex-col items-center gap-1.5">
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center shadow-xs ${
                      isFailed
                        ? 'bg-red-500 text-white'
                        : isCompleted
                        ? 'bg-emerald-500 text-white'
                        : 'bg-[#007b8b] dark:bg-[#00c4de] text-white dark:text-black animate-pulse'
                    }`}
                  >
                    {isFailed ? <X size={14} weight="bold" /> : <Check size={14} weight="bold" />}
                  </div>
                  <span className="text-[11px] font-semibold text-gray-700 dark:text-gray-300 whitespace-nowrap">
                    {t('survey.detail.step_ai')}
                  </span>
                </div>

                <div
                  className={`h-0.5 rounded-full mb-5 ${
                    isCompleted
                      ? 'bg-emerald-500'
                      : isFailed
                      ? 'bg-red-300 dark:bg-red-800'
                      : 'bg-gray-200 dark:bg-white/15'
                  }`}
                />

                {/* Step 3: Done */}
                <div className="flex flex-col items-center gap-1.5">
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center shadow-xs ${
                      isCompleted
                        ? 'bg-emerald-500 text-white'
                        : isFailed
                        ? 'bg-red-500 text-white'
                        : 'bg-gray-200 dark:bg-white/15 text-gray-500 dark:text-gray-400'
                    }`}
                  >
                    {isFailed ? <X size={14} weight="bold" /> : <Check size={14} weight="bold" />}
                  </div>
                  <span className="text-[11px] font-semibold text-gray-700 dark:text-gray-300 whitespace-nowrap">
                    {t('survey.detail.step_done')}
                  </span>
                </div>
              </div>
            </div>

            {/* Failure Alert */}
            {isFailed && (liveMeta?.failureReason || submission.failureReason) && (
              <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-500/40 text-red-900 dark:text-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <WarningCircle size={20} className="text-red-600 dark:text-red-400 shrink-0 mt-0.5" weight="fill" />
                  <div>
                    <h5 className="font-bold text-xs sm:text-sm text-red-800 dark:text-red-300">
                      {t('survey.failure_notice_title')}
                    </h5>
                    <p className="text-xs mt-0.5 leading-relaxed">
                      {liveMeta?.failureReason || submission.failureReason}
                    </p>
                  </div>
                </div>
                <Link
                  to="/survey/upload"
                  className="px-3 py-1.5 rounded-lg bg-red-600 text-white hover:bg-red-700 text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors"
                >
                  <ArrowCounterClockwise size={13} />
                  <span>{t('survey.btn_retry_submission')}</span>
                </Link>
              </div>
            )}

            {/* 2. Photo Preview (for photo submission) */}
            {!isVideo && primaryImageUrl && (
              <div
                onClick={() => setZoomedImageUrl(primaryImageUrl)}
                className="relative rounded-2xl overflow-hidden border border-gray-200 dark:border-white/10 bg-black/5 dark:bg-black/40 cursor-pointer group"
              >
                <img
                  src={primaryImageUrl}
                  alt={noteText}
                  className="w-full max-h-72 object-cover"
                />
                <div className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/70 text-white text-xs font-semibold backdrop-blur-xs group-hover:bg-black/85 transition-colors">
                  <MagnifyingGlassPlus size={14} weight="bold" />
                  <span>{t('survey.detail.click_to_zoom')}</span>
                </div>
              </div>
            )}

            {/* Route Map (for video submission with routePoints) */}
            {isVideo && submission.routePoints && submission.routePoints.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase text-gray-600 dark:text-gray-400 tracking-wider flex items-center gap-1.5">
                  <Compass size={15} className="text-[#007b8b] dark:text-[#00c4de]" />
                  <span>{t('survey.map_route_title')}</span>
                </h4>
                <SurveyRouteMap
                  routePoints={submission.routePoints}
                  candidates={displayCandidates}
                  selectedCandidateId={selectedCandidate?.id}
                  onSelectCandidate={(cand) => setSelectedCandidate(cand)}
                  height="240px"
                />
              </div>
            )}

            {/* 3. Detection Results Card */}
            <div className={cardClass}>
              <div className="flex items-center gap-2 mb-4">
                <ChartBar size={18} weight="duotone" className="text-[#007b8b] dark:text-[#00c4de]" />
                <h3 className="text-sm font-extrabold text-gray-900 dark:text-white">
                  {t('survey.detail.recognition_title')}
                </h3>
              </div>

              <div className="grid grid-cols-2 divide-x divide-gray-200 dark:divide-white/10 text-center py-1">
                <div className="px-3">
                  <div className="text-2xl font-extrabold text-[#007b8b] dark:text-[#00c4de]">
                    {extractedCount}
                  </div>
                  <div className="text-xs font-medium text-[#007b8b] dark:text-[#00c4de] mt-1">
                    {t('survey.detail.signs_extracted')}
                  </div>
                </div>
                <div className="px-3">
                  <div className="text-xl sm:text-2xl font-extrabold text-gray-900 dark:text-white">
                    {gpsSourceLabel}
                  </div>
                  <div className="text-xs font-medium text-[#007b8b] dark:text-[#00c4de] mt-1">
                    {t('survey.detail.gps_source')}
                  </div>
                </div>
              </div>
            </div>

            {/* 4. Survey Record Information Card */}
            <div className={`${cardClass} space-y-3`}>
              <h3 className="text-sm font-extrabold text-gray-900 dark:text-white">
                {t('survey.detail.info_title')}
              </h3>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-4">
                  <span className="font-medium text-[#007b8b] dark:text-[#00c4de] shrink-0">
                    {t('survey.detail.submission_id')}
                  </span>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-gray-800 dark:text-gray-200 truncate">
                      {submission.id}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyId()}
                      className="p-1 rounded-md text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                    >
                      {copiedId ? (
                        <Check size={14} className="text-emerald-500" weight="bold" />
                      ) : (
                        <Copy size={14} />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <span className="font-medium text-[#007b8b] dark:text-[#00c4de] shrink-0">
                    {t('survey.detail.type')}
                  </span>
                  <span className="font-semibold text-gray-800 dark:text-gray-200">
                    {isVideo ? t('survey.detail.type_video') : t('survey.detail.type_image')}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <span className="font-medium text-[#007b8b] dark:text-[#00c4de] shrink-0">
                    {t('survey.detail.captured_at')}
                  </span>
                  <span className="font-medium text-gray-800 dark:text-gray-200">
                    {formatDisplayDate(liveMeta?.capturedAt || liveMeta?.createdAt)}
                  </span>
                </div>

                <div className="space-y-1.5 pt-1">
                  <span className="font-medium text-[#007b8b] dark:text-[#00c4de] block">
                    {t('survey.detail.surveyor_note')}
                  </span>
                  <div
                    className={`rounded-xl p-3 text-xs leading-relaxed break-words ${
                      isDark ? 'bg-white/[0.04] text-gray-300' : 'bg-gray-100/80 text-gray-700'
                    }`}
                  >
                    <div>{noteText}</div>
                    {coordSuffix && (
                      <div className="font-mono text-[11px] text-gray-500 dark:text-gray-400 mt-1">
                        {coordSuffix}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* 5. Detected Traffic Signs Card */}
            <div className={`${cardClass} space-y-3`}>
              <h3 className="text-sm font-extrabold text-gray-900 dark:text-white">
                {t('survey.detail.detected_signs_title', { count: displayCandidates.length })}
              </h3>

              {displayCandidates.length === 0 ? (
                <p className="text-xs text-gray-500 dark:text-gray-400 py-3 text-center">
                  {t('survey.candidates_empty')}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {displayCandidates.map((cand) => {
                    const confPct =
                      cand.confidence <= 1
                        ? (cand.confidence * 100).toFixed(2)
                        : cand.confidence.toFixed(2)

                    return (
                      <div
                        key={cand.id}
                        onClick={() => setSelectedCandidate(cand)}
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
                            if (cand.cropImageUrl) setZoomedImageUrl(cand.cropImageUrl)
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
          </div>
        </div>
      </Modal>

      {/* Lightbox for zooming photo / sign crop */}
      <Modal
        isOpen={Boolean(zoomedImageUrl)}
        onClose={() => setZoomedImageUrl(null)}
        maxWidth="max-w-3xl"
      >
        <div className="relative rounded-2xl overflow-hidden bg-black border border-white/15 shadow-2xl">
          <button
            type="button"
            onClick={() => setZoomedImageUrl(null)}
            className="absolute top-3 right-3 z-10 p-2 rounded-full bg-black/70 text-white hover:bg-black transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
          {zoomedImageUrl && (
            <img
              src={zoomedImageUrl}
              alt={noteText}
              className="w-full max-h-[82vh] object-contain mx-auto"
            />
          )}
        </div>
      </Modal>
    </>
  )
}
