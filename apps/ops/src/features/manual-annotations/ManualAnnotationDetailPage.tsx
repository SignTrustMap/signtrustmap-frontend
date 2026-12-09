import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useToast } from '@/context/ToastContext'
import {
  ArrowsClockwise,
  ArrowSquareOut,
  CalendarBlank,
  ChatText,
  Check,
  CheckCircle,
  CircleNotch,
  Clock,
  Copy,
  FileText,
  Hash,
  Image as ImageIcon,
  ShieldCheck,
  Tag,
  User,
  WarningCircle,
  XCircle,
} from '@phosphor-icons/react'
import { ModalPortal } from '@/components/common/ModalPortal'
import {
  UserIdentityButton,
  UserProfileDetailModal,
} from '@/components/common/UserProfileDetailModal'
import type { UserProfileSummary } from '@/api/services/user.service'
import { resolveImageUrl } from '@/features/map/utils/signUrlHelpers'
import {
  manualAnnotationService,
  type ManualAnnotationCaseDetail,
  type ManualBoundingBox,
} from '@/api/services/manual-annotation.service'
import { formatDate, getStatus } from '../escalations/escalationHelpers'
import { TrafficSignGraphic } from '@/features/catalog/components/TrafficSignGraphic'
import { MANUAL_ANNOTATIONS_RETURN_STORAGE_KEY } from './ManualAnnotationsPage'

interface BoxPercentRect {
  left: number
  top: number
  width: number
  height: number
}

function clamp(val: number, min: number, max: number): number {
  if (max < min) return min
  return Math.min(Math.max(val, min), max)
}

function computeBoxPercentRect(
  bbox: ManualBoundingBox | null | undefined,
  imgSize: { width: number; height: number } | null
): BoxPercentRect | null {
  if (!bbox) return null

  let left: number | undefined
  let top: number | undefined
  let width: number | undefined
  let height: number | undefined

  const xMin = bbox.xmin ?? bbox.xMin ?? bbox.x1
  const yMin = bbox.ymin ?? bbox.yMin ?? bbox.y1
  const xMax = bbox.xmax ?? bbox.xMax ?? bbox.x2
  const yMax = bbox.ymax ?? bbox.yMax ?? bbox.y2

  if (
    typeof bbox.x === 'number' &&
    typeof bbox.y === 'number' &&
    typeof bbox.width === 'number' &&
    typeof bbox.height === 'number'
  ) {
    left = bbox.x
    top = bbox.y
    width = bbox.width
    height = bbox.height
  } else if (
    typeof xMin === 'number' &&
    typeof yMin === 'number' &&
    typeof xMax === 'number' &&
    typeof yMax === 'number'
  ) {
    left = xMin
    top = yMin
    width = xMax - xMin
    height = yMax - yMin
  }

  if (left == null || top == null || width == null || height == null || width <= 0 || height <= 0) {
    return null
  }

  const isNormalized =
    bbox.normalized === true || (left <= 1 && top <= 1 && width <= 1 && height <= 1)

  if (isNormalized) {
    const l = clamp(left * 100, 0, 100)
    const t = clamp(top * 100, 0, 100)
    return {
      left: l,
      top: t,
      width: clamp(width * 100, 0, 100 - l),
      height: clamp(height * 100, 0, 100 - t),
    }
  }

  if (!imgSize || imgSize.width <= 0 || imgSize.height <= 0) {
    return null
  }

  const l = clamp((left / imgSize.width) * 100, 0, 100)
  const t = clamp((top / imgSize.height) * 100, 0, 100)
  return {
    left: l,
    top: t,
    width: clamp((width / imgSize.width) * 100, 0, 100 - l),
    height: clamp((height / imgSize.height) * 100, 0, 100 - t),
  }
}

interface CalloutLayout {
  x: number
  y: number
  w: number
  from: { x: number; y: number }
  to: { x: number; y: number }
}

function computeCalloutLayout(
  boxRect: BoxPercentRect,
  containerSize: { width: number; height: number },
  calloutHeight: number
): CalloutLayout | null {
  const W = containerSize.width
  const H = containerSize.height
  if (W <= 0 || H <= 0) return null

  const pad = 10
  const gap = 14
  const boxH = Math.max(48, Math.min(calloutHeight || 68, H - pad * 2))
  const targetW = Math.min(220, Math.max(110, W - pad * 2))

  const bx = (boxRect.left / 100) * W
  const by = (boxRect.top / 100) * H
  const bw = (boxRect.width / 100) * W
  const bh = (boxRect.height / 100) * H
  const bx2 = bx + bw
  const by2 = by + bh

  const candidates: Array<{ score: number; layout: CalloutLayout }> = []

  const overlapsTopLeftPill = (x: number, y: number, w: number, h: number) =>
    x < 185 && y < 56 && x + w > 10 && y + h > 10

  // 1. Right of bounding box
  const availRight = W - pad - (bx2 + gap)
  if (availRight >= 110) {
    const w = Math.min(targetW, availRight)
    const x = bx2 + gap
    const y = clamp(by + bh / 2 - boxH / 2, pad, H - pad - boxH)
    const penalty = overlapsTopLeftPill(x, y, w, boxH) ? 0.5 : 1
    candidates.push({
      score: availRight * 1.15 * penalty,
      layout: {
        x,
        y,
        w,
        from: { x: bx2, y: clamp(y + boxH / 2, by, by2) },
        to: { x, y: y + boxH / 2 },
      },
    })
  }

  // 2. Left of bounding box
  const availLeft = bx - gap - pad
  if (availLeft >= 110) {
    const w = Math.min(targetW, availLeft)
    const x = bx - gap - w
    const y = clamp(by + bh / 2 - boxH / 2, pad, H - pad - boxH)
    const penalty = overlapsTopLeftPill(x, y, w, boxH) ? 0.5 : 1
    candidates.push({
      score: availLeft * 1.1 * penalty,
      layout: {
        x,
        y,
        w,
        from: { x: bx, y: clamp(y + boxH / 2, by, by2) },
        to: { x: x + w, y: y + boxH / 2 },
      },
    })
  }

  // 3. Above bounding box
  const availTop = by - gap - pad
  if (availTop >= boxH) {
    const w = Math.min(targetW, W - pad * 2)
    const x = clamp(bx + bw / 2 - w / 2, pad, W - pad - w)
    const y = by - gap - boxH
    const penalty = overlapsTopLeftPill(x, y, w, boxH) ? 0.5 : 1
    candidates.push({
      score: availTop * penalty,
      layout: {
        x,
        y,
        w,
        from: { x: clamp(x + w / 2, bx, bx2), y: by },
        to: { x: x + w / 2, y: y + boxH },
      },
    })
  }

  // 4. Below bounding box
  const availBottom = H - pad - (by2 + gap)
  if (availBottom >= boxH) {
    const w = Math.min(targetW, W - pad * 2)
    const x = clamp(bx + bw / 2 - w / 2, pad, W - pad - w)
    const y = by2 + gap
    const penalty = overlapsTopLeftPill(x, y, w, boxH) ? 0.5 : 1
    candidates.push({
      score: availBottom * penalty,
      layout: {
        x,
        y,
        w,
        from: { x: clamp(x + w / 2, bx, bx2), y: by2 },
        to: { x: x + w / 2, y },
      },
    })
  }

  if (candidates.length > 0) {
    candidates.sort((a, b) => b.score - a.score)
    return candidates[0].layout
  }

  // Fallback for very large bounding boxes: pick side with largest margin
  const strips = [
    { side: 'right' as const, space: Math.max(0, W - pad - (bx2 + 6)) },
    { side: 'left' as const, space: Math.max(0, bx - 6 - pad) },
    { side: 'top' as const, space: Math.max(0, by - 6 - pad) },
    { side: 'bottom' as const, space: Math.max(0, H - pad - (by2 + 6)) },
  ].sort((a, b) => b.space - a.space)

  const best = strips[0]
  if (best.side === 'right') {
    const w = Math.max(80, Math.min(targetW, best.space))
    const x = W - pad - w
    const y = clamp(by + bh / 2 - boxH / 2, pad, H - pad - boxH)
    return { x, y, w, from: { x: bx2, y: clamp(y + boxH / 2, by, by2) }, to: { x, y: y + boxH / 2 } }
  }
  if (best.side === 'left') {
    const w = Math.max(80, Math.min(targetW, best.space))
    const x = pad
    const y = clamp(by + bh / 2 - boxH / 2, pad, H - pad - boxH)
    return { x, y, w, from: { x: bx, y: clamp(y + boxH / 2, by, by2) }, to: { x: x + w, y: y + boxH / 2 } }
  }
  if (best.side === 'top') {
    const w = Math.min(targetW, W - pad * 2)
    const x = clamp(bx + bw / 2 - w / 2, pad, W - pad - w)
    const y = pad
    return { x, y, w, from: { x: clamp(x + w / 2, bx, bx2), y: by }, to: { x: x + w / 2, y: y + Math.min(boxH, best.space) } }
  }
  const w = Math.min(targetW, W - pad * 2)
  const x = clamp(bx + bw / 2 - w / 2, pad, W - pad - w)
  const y = Math.max(pad, H - pad - boxH)
  return { x, y, w, from: { x: clamp(x + w / 2, bx, bx2), y: by2 }, to: { x: x + w / 2, y } }
}

export default function ManualAnnotationDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const { t, i18n } = useTranslation()
  const toast = useToast()

  const [detail, setDetail] = useState<ManualAnnotationCaseDetail | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [activeImageTab, setActiveImageTab] = useState<'crop' | 'frame'>('frame')
  const [imgLoadError, setImgLoadError] = useState(false)
  const [imgSize, setImgSize] = useState<{ width: number; height: number } | null>(null)
  const [containerSize, setContainerSize] = useState<{ width: number; height: number } | null>(null)
  const [calloutHeight, setCalloutHeight] = useState<number>(68)
  const [isBoxInfoOpen, setIsBoxInfoOpen] = useState(false)
  const imageContainerRef = useRef<HTMLDivElement | null>(null)
  const calloutRef = useRef<HTMLDivElement | null>(null)
  const [copiedCaseId, setCopiedCaseId] = useState(false)
  const [copiedCandidateId, setCopiedCandidateId] = useState(false)
  const [copiedSubmissionId, setCopiedSubmissionId] = useState(false)
  const [inspectingUser, setInspectingUser] = useState<{
    id: string
    summary?: UserProfileSummary | null
  } | null>(null)

  const handleOpenUserProfile = useCallback(
    (userId: string, summary?: UserProfileSummary | null) => {
      setInspectingUser({ id: userId, summary })
    },
    []
  )

  const [actionType, setActionType] = useState<'APPROVE' | 'REJECT'>('APPROVE')
  const [resolutionNote, setResolutionNote] = useState('')
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const backTarget = (() => {
    const state = location.state as { backTo?: string } | null
    if (state?.backTo) return state.backTo
    try {
      return sessionStorage.getItem(MANUAL_ANNOTATIONS_RETURN_STORAGE_KEY) || '/manual-annotations'
    } catch {
      return '/manual-annotations'
    }
  })()

  const fetchDetail = useCallback(async () => {
    if (!id) return
    setIsLoading(true)
    setErrorMsg(null)
    setImgLoadError(false)
    try {
      const data = await manualAnnotationService.getCaseDetail(id)
      setDetail(data)
      if (!data?.candidate?.bestFrameUrl && data?.candidate?.signCropUrl) {
        setActiveImageTab('crop')
      } else {
        setActiveImageTab('frame')
      }
    } catch (err: any) {
      console.error('Failed to load manual annotation detail:', err)
      setErrorMsg(
        err?.response?.data?.message ||
          err?.message ||
          t('ops:manual_annotations.detail_fetch_error')
      )
    } finally {
      setIsLoading(false)
    }
  }, [id, t])

  useEffect(() => {
    fetchDetail()
  }, [fetchDetail])

  const handleConfirmResolve = async () => {
    if (!id || !resolutionNote.trim() || isSubmitting) return
    setIsSubmitting(true)
    try {
      await manualAnnotationService.resolveCase(id, {
        actionType,
        resolutionNote: resolutionNote.trim(),
      })
      toast.success(
        actionType === 'APPROVE'
          ? t('ops:manual_annotations.approve_success')
          : t('ops:manual_annotations.reject_success')
      )
      setIsConfirmOpen(false)
      setResolutionNote('')
      await fetchDetail()
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message ||
          err?.message ||
          t('ops:manual_annotations.resolve_error')
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const candidate = detail?.candidate
  const cropUrl = resolveImageUrl(candidate?.signCropUrl)
  const frameUrl = resolveImageUrl(candidate?.bestFrameUrl)
  const hasCrop = Boolean(cropUrl)
  const hasFrame = Boolean(frameUrl)
  const activeImageUrl = activeImageTab === 'frame' && frameUrl ? frameUrl : cropUrl || frameUrl

  const statusInfo = detail ? getStatus(detail.status) : null
  const isResolved = detail?.status?.toUpperCase() === 'RESOLVED'
  const latestAction = detail?.actions?.[0]
  const isRejectedResolution = latestAction?.actionType?.toUpperCase() === 'REJECT'
  const boxRect = useMemo(
    () => (activeImageTab === 'frame' ? computeBoxPercentRect(candidate?.manualBoundingBox, imgSize) : null),
    [activeImageTab, candidate?.manualBoundingBox, imgSize]
  )
  const boxStyle: React.CSSProperties | null = boxRect
    ? {
        left: `${boxRect.left}%`,
        top: `${boxRect.top}%`,
        width: `${boxRect.width}%`,
        height: `${boxRect.height}%`,
      }
    : null

  const signName =
    candidate?.predictedSignType?.nameVi ||
    candidate?.predictedSignType?.nameEn ||
    t('ops:manual_annotations.unknown_sign')
  const signCode = candidate?.predictedSignType?.signCode
  const signGraphicEntry = signCode ? { code: signCode, nameVi: signName } : null
  const signHeading = signCode ? `${signCode} - ${signName}` : signName
  const surveyorLabel =
    detail?.surveyor?.fullName ||
    detail?.surveyor?.email ||
    t('ops:manual_annotations.unknown_surveyor')

  useEffect(() => {
    setIsBoxInfoOpen(false)
  }, [id, activeImageTab])

  useEffect(() => {
    const el = imageContainerRef.current
    if (!el) return
    const updateSize = () => {
      setContainerSize({ width: el.clientWidth, height: el.clientHeight })
    }
    updateSize()
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateSize)
      ro.observe(el)
      return () => ro.disconnect()
    }
    window.addEventListener('resize', updateSize)
    return () => window.removeEventListener('resize', updateSize)
  }, [activeImageUrl, imgSize])

  useEffect(() => {
    if (!isBoxInfoOpen || !calloutRef.current) return
    const h = calloutRef.current.offsetHeight
    if (h > 0 && Math.abs(h - calloutHeight) > 2) {
      setCalloutHeight(h)
    }
  }, [isBoxInfoOpen, containerSize, signCode, signName, candidate?.manualAnnotationNotes, calloutHeight])

  const calloutLayout = useMemo(() => {
    if (!isBoxInfoOpen || !boxRect || !containerSize) return null
    return computeCalloutLayout(boxRect, containerSize, calloutHeight)
  }, [isBoxInfoOpen, boxRect, containerSize, calloutHeight])

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto w-full text-left space-y-6">
      <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl shadow-xs overflow-hidden text-xs text-gray-800 dark:text-gray-200">
        {/* Header Bar */}
        <div className="px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 dark:border-white/10">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => navigate(backTarget)}
              className="px-2.5 py-1 rounded-lg border border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 text-xs font-bold text-gray-700 dark:text-gray-300 transition-colors cursor-pointer"
            >
              ← {t('ops:escalations_i18n.back')}
            </button>

            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold text-gray-900 dark:text-white truncate">
                {t('ops:manual_annotations.detail_title')}
              </h1>
              {statusInfo && (
                <>
                  <span className="text-gray-300 dark:text-gray-600">•</span>
                  <span className={`text-xs font-semibold ${statusInfo.textColor}`}>
                    {statusInfo.label}
                  </span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={isLoading}
            onClick={fetchDetail}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 hover:bg-gray-50 dark:hover:bg-white/10 text-gray-700 dark:text-gray-300 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 shrink-0"
          >
            <ArrowsClockwise size={14} className={isLoading ? 'animate-spin' : ''} />
            <span>{t('ops:manual_annotations.refresh')}</span>
          </button>
        </div>

        {/* Body */}
        {isLoading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3 text-gray-400">
            <CircleNotch size={24} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
            <span className="text-xs font-medium">{t('ops:manual_annotations.loading')}</span>
          </div>
        ) : errorMsg || !detail ? (
          <div className="m-6 py-12 px-6 text-center space-y-3 rounded-2xl border bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/30 text-gray-900 dark:text-white">
            <div className="w-14 h-14 rounded-full bg-red-100 dark:bg-red-500/20 flex items-center justify-center mx-auto text-red-600 dark:text-red-400">
              <WarningCircle size={32} weight="bold" />
            </div>
            <h3 className="text-base font-extrabold">
              {t('ops:manual_annotations.detail_load_error_title')}
            </h3>
            <p className="text-xs text-gray-600 dark:text-gray-400 max-w-md mx-auto leading-relaxed">
              {errorMsg || t('ops:manual_annotations.detail_fetch_error')}
            </p>
            <button
              type="button"
              onClick={fetchDetail}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold bg-[#007b8b] text-white dark:bg-[#00c4de] dark:text-black hover:opacity-90 transition-opacity cursor-pointer shadow-md mt-2"
            >
              <ArrowsClockwise size={15} weight="bold" />
              <span>{t('ops:manual_annotations.retry')}</span>
            </button>
          </div>
        ) : (
          <>
          <div className="p-5 sm:p-6 text-xs sm:text-sm">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              {/* Left Column: Image Viewer with Crop/Frame Switcher + Bounding Box (5 cols) */}
              <div className="md:col-span-5 flex flex-col gap-3">
                <div className="relative w-full rounded-xl overflow-hidden border border-gray-200 dark:border-white/10 bg-gray-900 shadow-2xs flex items-center justify-center shrink-0">
                  {!imgLoadError && activeImageUrl ? (
                    <div ref={imageContainerRef} className="relative w-full">
                      <img
                        src={activeImageUrl}
                        alt={signHeading}
                        onLoad={(e) => {
                          const target = e.currentTarget
                          setImgSize({
                            width: target.naturalWidth,
                            height: target.naturalHeight,
                          })
                          if (imageContainerRef.current) {
                            setContainerSize({
                              width: imageContainerRef.current.clientWidth,
                              height: imageContainerRef.current.clientHeight,
                            })
                          }
                        }}
                        onError={() => setImgLoadError(true)}
                        className="block w-full h-auto"
                      />
                      {boxStyle && (
                        <button
                          type="button"
                          aria-label={signHeading}
                          aria-expanded={isBoxInfoOpen}
                          onClick={(e) => {
                            e.stopPropagation()
                            setIsBoxInfoOpen((prev) => !prev)
                          }}
                          style={boxStyle}
                          className={`absolute border-2 border-[#00c4de] rounded-xs shadow-[0_0_0_1px_rgba(0,0,0,0.4)] cursor-pointer pointer-events-auto transition-colors ${
                            isBoxInfoOpen
                              ? 'bg-[#00c4de]/25 ring-2 ring-[#00c4de]/45'
                              : 'bg-[#00c4de]/15 hover:bg-[#00c4de]/25'
                          }`}
                        />
                      )}
                      {isBoxInfoOpen && calloutLayout && (
                        <>
                          <svg className="absolute inset-0 w-full h-full pointer-events-none z-15">
                            <line
                              x1={calloutLayout.from.x}
                              y1={calloutLayout.from.y}
                              x2={calloutLayout.to.x}
                              y2={calloutLayout.to.y}
                              stroke="#00c4de"
                              strokeWidth="2"
                            />
                            <circle
                              cx={calloutLayout.from.x}
                              cy={calloutLayout.from.y}
                              r="3.5"
                              fill="#00c4de"
                              stroke="#071317"
                              strokeWidth="1.5"
                            />
                          </svg>
                          <div
                            ref={calloutRef}
                            onClick={(e) => e.stopPropagation()}
                            style={{
                              left: `${calloutLayout.x}px`,
                              top: `${calloutLayout.y}px`,
                              width: `${calloutLayout.w}px`,
                            }}
                            className="absolute z-20 rounded-xl border border-[#00c4de]/70 bg-white/95 dark:bg-[#071317]/95 backdrop-blur-md shadow-lg px-2.5 py-2 text-left pointer-events-auto"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              {signGraphicEntry && (
                                <div className="w-6 h-6 shrink-0">
                                  <TrafficSignGraphic
                                    sign={signGraphicEntry}
                                    className="w-full h-full object-contain"
                                  />
                                </div>
                              )}
                              <div className="min-w-0 flex-1">
                                {signCode && (
                                  <div className="font-mono font-bold text-[11px] text-[#007b8b] dark:text-[#00c4de] leading-tight">
                                    {signCode}
                                  </div>
                                )}
                                <div className="font-sans text-[11px] font-semibold text-gray-900 dark:text-white leading-snug line-clamp-2">
                                  {signName}
                                </div>
                              </div>
                            </div>
                            {candidate?.manualAnnotationNotes && (
                              <p className="mt-1.5 pt-1 border-t border-gray-200/70 dark:border-white/10 text-[10px] text-gray-600 dark:text-gray-300 leading-snug line-clamp-2">
                                {candidate.manualAnnotationNotes}
                              </p>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  ) : (
                    <div className="w-full min-h-[260px] flex flex-col items-center justify-center p-4 text-center text-gray-400 space-y-1">
                      <ImageIcon size={32} weight="light" className="opacity-50" />
                      <p className="text-xs text-gray-400">{t('ops:manual_annotations.no_image')}</p>
                    </div>
                  )}

                  {hasCrop && hasFrame && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute top-3 left-3 p-1 rounded-xl backdrop-blur-md border shadow-lg flex items-center gap-1 z-10 transition-colors bg-white/95 dark:bg-[#071317]/90 border-gray-200 dark:border-white/20 shadow-gray-900/10"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveImageTab('crop')
                          setImgLoadError(false)
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          activeImageTab === 'crop'
                            ? 'bg-[#007b8b] text-white dark:bg-[#00c4de] dark:text-black shadow-xs'
                            : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100 dark:text-gray-300 dark:hover:text-white dark:hover:bg-white/10'
                        }`}
                      >
                        {t('ops:escalations_i18n.image_tab_crop')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveImageTab('frame')
                          setImgLoadError(false)
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          activeImageTab === 'frame'
                            ? 'bg-[#007b8b] text-white dark:bg-[#00c4de] dark:text-black shadow-xs'
                            : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100 dark:text-gray-300 dark:hover:text-white dark:hover:bg-white/10'
                        }`}
                      >
                        {t('ops:escalations_i18n.image_tab_context')}
                      </button>
                    </div>
                  )}

                  {activeImageUrl && !imgLoadError && (
                    <a
                      href={activeImageUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-black/75 hover:bg-black/90 backdrop-blur-xs text-white text-[10px] font-mono transition-colors"
                      title={t('ops:escalations_i18n.open_original_image')}
                    >
                      <ArrowSquareOut size={12} />
                      <span>{t('ops:escalations_i18n.original_image')}</span>
                    </a>
                  )}
                </div>
              </div>

              {/* Right Column: Specs & Moderation Form (7 cols) */}
              <div className="md:col-span-7 flex flex-col gap-4">
                <div className="space-y-2">
                  <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                    {t('ops:mgmt_i18n.task_information')}
                  </h2>

                  <div className="rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02] divide-y divide-gray-200/60 dark:divide-white/5 text-[11px] font-mono">
                    <div className="flex items-center justify-between py-2 px-3 text-gray-500 dark:text-gray-400">
                      <span className="flex items-center gap-1.5 shrink-0">
                        <Hash size={12} className="text-[#007b8b] dark:text-[#00c4de] shrink-0" />
                        <span>{t('ops:manual_annotations.col_case_id')}:</span>
                      </span>
                      <div className="flex items-center gap-1.5 min-w-0 font-mono">
                        <span className="font-semibold text-[#007b8b] dark:text-[#00c4de] select-all truncate">
                          #{detail.id}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(detail.id)
                            setCopiedCaseId(true)
                            setTimeout(() => setCopiedCaseId(false), 2000)
                          }}
                          className="p-0.5 rounded text-gray-400 hover:text-[#007b8b] dark:hover:text-[#00c4de] cursor-pointer shrink-0 transition-colors"
                        >
                          {copiedCaseId ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                        </button>
                      </div>
                    </div>

                    {candidate?.id && (
                      <div className="flex items-center justify-between py-2 px-3 text-gray-500 dark:text-gray-400">
                        <span className="flex items-center gap-1.5 shrink-0">
                          <Tag size={12} className="text-gray-400 shrink-0" />
                          <span>{t('ops:manual_annotations.candidate_id_label')}:</span>
                        </span>
                        <div className="flex items-center gap-1.5 min-w-0 font-mono">
                          <span className="text-gray-700 dark:text-gray-300 select-all truncate">
                            #{candidate.id}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(candidate.id)
                              setCopiedCandidateId(true)
                              setTimeout(() => setCopiedCandidateId(false), 2000)
                            }}
                            className="p-0.5 rounded text-gray-400 hover:text-gray-700 dark:hover:text-white cursor-pointer shrink-0 transition-colors"
                          >
                            {copiedCandidateId ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                          </button>
                        </div>
                      </div>
                    )}

                    {candidate?.submissionId && (
                      <div className="flex items-center justify-between py-2 px-3 text-gray-500 dark:text-gray-400">
                        <span className="flex items-center gap-1.5 shrink-0">
                          <FileText size={12} className="text-gray-400 shrink-0" />
                          <span>{t('ops:manual_annotations.submission_id_label')}:</span>
                        </span>
                        <div className="flex items-center gap-1.5 min-w-0 font-mono">
                          <span className="text-gray-700 dark:text-gray-300 select-all truncate">
                            #{candidate.submissionId}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(candidate.submissionId!)
                              setCopiedSubmissionId(true)
                              setTimeout(() => setCopiedSubmissionId(false), 2000)
                            }}
                            className="p-0.5 rounded text-gray-400 hover:text-gray-700 dark:hover:text-white cursor-pointer shrink-0 transition-colors"
                          >
                            {copiedSubmissionId ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between py-2 px-3 text-gray-500 dark:text-gray-400">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <User size={12} className="text-gray-400 shrink-0" />
                        {detail.surveyor?.id ? (
                          <UserIdentityButton
                            userId={detail.surveyor.id}
                            initialUser={{
                              id: detail.surveyor.id,
                              fullName: detail.surveyor.fullName ?? undefined,
                              email: detail.surveyor.email ?? undefined,
                              avatarUrl: detail.surveyor.avatarUrl ?? undefined,
                            }}
                            prefix={t('ops:manual_annotations.surveyor_prefix')}
                            isEn={i18n.language?.startsWith('en')}
                            onOpenProfile={handleOpenUserProfile}
                          />
                        ) : (
                          <span className="truncate">
                            {t('ops:manual_annotations.surveyor_prefix')}:{' '}
                            <span className="text-gray-700 dark:text-gray-200 font-semibold">
                              {surveyorLabel}
                            </span>
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0 ml-2">
                        <CalendarBlank size={12} />
                        <span>{formatDate(detail.createdAt || detail.created_at)}</span>
                      </div>
                    </div>

                    {detail.assignedStaff?.id && (
                      <div className="flex items-center justify-between py-2 px-3 text-gray-500 dark:text-gray-400">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <User size={12} className="text-[#007b8b] dark:text-[#00c4de] shrink-0" />
                          <UserIdentityButton
                            userId={detail.assignedStaff.id}
                            initialUser={detail.assignedStaff}
                            prefix={t('ops:manual_annotations.handled_by')}
                            isEn={i18n.language?.startsWith('en')}
                            onOpenProfile={handleOpenUserProfile}
                          />
                        </div>
                      </div>
                    )}

                    {(detail.resolvedAt || detail.resolved_at) && (
                      <div className="flex items-center justify-between py-2 px-3 text-gray-500 dark:text-gray-400">
                        <span className="flex items-center gap-1.5 shrink-0">
                          <Clock size={12} className="text-gray-400 shrink-0" />
                          <span>{t('ops:manual_annotations.resolved_at_label')}:</span>
                        </span>
                        <span className="text-gray-700 dark:text-gray-300">
                          {formatDate((detail.resolvedAt || detail.resolved_at) ?? undefined)}
                        </span>
                      </div>
                    )}

                    {candidate?.manualAnnotationNotes && (
                      <div className="py-2.5 px-3 space-y-1 text-xs">
                        <div className="flex items-center gap-1.5 text-[11px] font-mono text-gray-500 dark:text-gray-400">
                          <ChatText size={12} className="text-gray-400 shrink-0" />
                          <span>{t('ops:manual_annotations.surveyor_note')}:</span>
                        </div>
                        <p className="font-sans text-gray-800 dark:text-gray-200 leading-relaxed">
                          {candidate.manualAnnotationNotes}
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Surveyor Sign Suggestion (before Decision Panel) */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 flex items-center gap-1.5">
                    <User size={12} className="text-gray-400 shrink-0" />
                    <span>{t('ops:manual_annotations.surveyor_suggestion')}:</span>
                  </span>
                  <div className="rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02] overflow-hidden text-[11px] font-mono">
                    <div className="flex items-center justify-between gap-3 py-2 px-3">
                      <div className="flex items-center gap-2 min-w-0">
                        {signGraphicEntry && (
                          <div className="w-5 h-5 shrink-0">
                            <TrafficSignGraphic
                              sign={signGraphicEntry}
                              className="w-full h-full object-contain"
                            />
                          </div>
                        )}
                        {signCode && (
                          <span className="font-bold text-[#007b8b] dark:text-[#00c4de] shrink-0">
                            {signCode}
                          </span>
                        )}
                        <span className="font-sans text-xs font-medium text-gray-900 dark:text-white truncate">
                          {signName}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {!isResolved ? (
                  <div className="p-3 sm:p-3.5 rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02] space-y-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-gray-900 dark:text-white">
                      <ShieldCheck size={15} weight="bold" className="text-[#007b8b] dark:text-[#00c4de]" />
                      <span>{t('ops:escalations_i18n.action_decision')}</span>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setActionType('APPROVE')}
                        className={`py-2 px-2 rounded-lg border text-[11px] sm:text-xs font-bold transition-all cursor-pointer text-center whitespace-nowrap ${
                          actionType === 'APPROVE'
                            ? 'bg-[#007b8b] text-white border-[#007b8b] dark:bg-[#00c4de] dark:text-black dark:border-[#00c4de] shadow-xs'
                            : 'bg-white dark:bg-black/30 border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5'
                        }`}
                      >
                        {t('ops:manual_annotations.btn_approve')}
                      </button>

                      <button
                        type="button"
                        onClick={() => setActionType('REJECT')}
                        className={`py-2 px-2 rounded-lg border text-[11px] sm:text-xs font-bold transition-all cursor-pointer text-center whitespace-nowrap ${
                          actionType === 'REJECT'
                            ? 'bg-red-600 text-white border-red-600 shadow-xs'
                            : 'bg-white dark:bg-black/30 border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5'
                        }`}
                      >
                        {t('ops:manual_annotations.btn_reject')}
                      </button>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 block">
                        {t('ops:manual_annotations.resolution_note_label')} <span className="text-red-500">*</span>
                      </label>
                      <textarea
                        rows={2}
                        maxLength={500}
                        value={resolutionNote}
                        onChange={(e) => setResolutionNote(e.target.value)}
                        placeholder={t('ops:manual_annotations.resolution_note_placeholder')}
                        className="w-full p-2.5 rounded-lg border border-gray-300 dark:border-white/15 bg-white dark:bg-black/50 text-gray-900 dark:text-white placeholder:text-gray-400 outline-none focus:border-[#007b8b] dark:focus:border-[#00c4de] focus:ring-1 focus:ring-[#007b8b]/20 text-xs resize-none"
                      />
                    </div>

                    <div className="flex justify-end pt-2 border-t border-gray-200/70 dark:border-white/10">
                      <button
                        type="button"
                        onClick={() => setIsConfirmOpen(true)}
                        disabled={isSubmitting || !resolutionNote.trim()}
                        className={`inline-flex items-center justify-center px-6 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-xs active:scale-98 ${
                          resolutionNote.trim() && !isSubmitting
                            ? 'bg-[#007b8b] hover:bg-[#006471] dark:bg-[#00c4de] dark:hover:bg-[#00b2c9] text-white dark:text-black shadow-[#007b8b]/20'
                            : 'bg-gray-200 dark:bg-white/10 text-gray-400 cursor-not-allowed'
                        }`}
                      >
                        {isSubmitting ? (
                          <span className="inline-flex items-center gap-1.5">
                            <CircleNotch size={14} className="animate-spin" />
                            <span>{t('ops:escalations_i18n.updating')}</span>
                          </span>
                        ) : (
                          <span>{t('ops:escalations_i18n.update')}</span>
                        )}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {isRejectedResolution ? (
                          <XCircle size={14} weight="fill" className="text-red-600 dark:text-red-400 shrink-0" />
                        ) : (
                          <CheckCircle size={14} weight="fill" className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                        )}
                        <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">
                          {t('ops:escalations_i18n.resolution_result_label')}
                        </span>
                        <span
                          className={`text-[11px] font-bold ${
                            isRejectedResolution
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {isRejectedResolution
                            ? t('ops:manual_annotations.result_rejected')
                            : t('ops:manual_annotations.result_approved')}
                        </span>
                      </div>
                      {(latestAction?.performedAt || detail.resolvedAt || detail.resolved_at) && (
                        <span className="font-mono text-[11px] text-gray-500 dark:text-gray-400 shrink-0">
                          {formatDate(
                            (latestAction?.performedAt || detail.resolvedAt || detail.resolved_at) ?? undefined
                          )}
                        </span>
                      )}
                    </div>
                    {detail.resolutionNote && (
                      <div className="px-3.5 py-2.5 rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/70 dark:bg-white/[0.02] text-gray-800 dark:text-gray-200 text-xs leading-relaxed">
                        {detail.resolutionNote}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
        )}
      </div>

      {isConfirmOpen && (
        <ModalPortal>
          <div className="fixed inset-0 z-[1500] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
            <div className="w-full max-w-md rounded-2xl border border-[#E8E4E3] dark:border-white/10 bg-white dark:bg-[#0A171C] p-6 shadow-2xl space-y-4">
              <h3 className="text-base font-extrabold text-gray-900 dark:text-white">
                {actionType === 'APPROVE'
                  ? t('ops:manual_annotations.confirm_approve_title')
                  : t('ops:manual_annotations.confirm_reject_title')}
              </h3>
              <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                {actionType === 'APPROVE'
                  ? t('ops:manual_annotations.confirm_approve_desc')
                  : t('ops:manual_annotations.confirm_reject_desc')}
              </p>
              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setIsConfirmOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/5 cursor-pointer"
                >
                  {t('ops:manual_annotations.cancel')}
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleConfirmResolve}
                  className={`px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer disabled:opacity-50 ${
                    actionType === 'APPROVE'
                      ? 'bg-[#007b8b] hover:bg-[#00606d] dark:bg-[#00c4de] dark:text-black'
                      : 'bg-rose-600 hover:bg-rose-700'
                  }`}
                >
                  {isSubmitting
                    ? t('ops:manual_annotations.submitting')
                    : t('ops:manual_annotations.confirm')}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
      <UserProfileDetailModal
        userId={inspectingUser?.id || null}
        initialSummary={inspectingUser?.summary}
        isEn={i18n.language?.startsWith('en')}
        onClose={() => setInspectingUser(null)}
      />
    </div>
  )
}
