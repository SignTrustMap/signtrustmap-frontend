import { useState, useEffect } from 'react'
import {
  CheckCircle,
  XCircle,
  Flag,
  ArrowUUpLeft,
  Eye,
  MagnifyingGlassPlus,
  MapPin,
  X,
  ArrowBendUpRight,
  Keyboard,
  CircleNotch,
} from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import type { CandidateToReview } from '@/data'
import { Modal } from '@/components/common/Modal'
import { ReviewerMiniMap } from './ReviewerMiniMap'
import { reviewsService } from '@/api/services/reviews.service'

export interface CandidateExtraMeta {
  capturedAt?: string
  votesCount?: number
  note?: string
  cardinalDirection?: string
}

export interface CandidateWorkspaceCardProps {
  candidate: CandidateToReview
  extraMeta?: CandidateExtraMeta
  currentIndex: number
  totalCandidates: number
  activeView: 'crop' | 'context'
  isDark: boolean
  onViewChange: (view: 'crop' | 'context') => void
  onDecision: (action: 'approve' | 'reject') => void
  onOpenDecline: () => void
  onSkip?: () => void
  onOpenCatalog?: () => void
  onOpenFlag?: () => void
  onUndo?: () => void
  canUndo?: boolean
  onQuickCorrect?: (signCode: string) => void
  onPrev?: () => void
  onNext?: () => void
  canPrev?: boolean
  canNext?: boolean
  onOpenGuide?: () => void
  isSubmitting?: boolean
  submittingAction?: 'approve' | 'reject' | 'skip' | 'flag' | null
  onGpsBlockedChange?: (blocked: boolean) => void
}

export function CandidateWorkspaceCard({
  candidate,
  extraMeta,
  activeView,
  isDark,
  onViewChange,
  onDecision,
  onOpenDecline,
  onSkip,
  onOpenFlag,
  onUndo,
  canUndo = false,
  onOpenGuide,
  isSubmitting = false,
  submittingAction = null,
  onGpsBlockedChange,
}: CandidateWorkspaceCardProps) {
  const { t } = useTranslation('common')
  const [isZoomed, setIsZoomed] = useState(false)
  const [checkInState, setCheckInState] = useState<{
    status: 'idle' | 'checking' | 'nearby' | 'far' | 'error'
    distanceMeters?: number
    message?: string
  }>({ status: 'idle' })

  const runLocationCheck = () => {
    if (!navigator.geolocation) {
      setCheckInState({
        status: 'error',
        message: t('reviewer.checkin_unsupported'),
      })
      return
    }
    setCheckInState({ status: 'checking' })
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await reviewsService.checkInCandidate(candidate.id, {
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
            accuracyMeters: pos.coords.accuracy,
          })
          const isNearby = Boolean(res?.eligible ?? res?.isNearby)
          setCheckInState({
            status: isNearby ? 'nearby' : 'far',
            distanceMeters: res?.distanceMeters,
            message: res?.message,
          })
        } catch (err: any) {
          setCheckInState({
            status: 'error',
            message: err?.message || t('reviewer.checkin_error'),
          })
        }
      },
      () => {
        setCheckInState({
          status: 'error',
          message: t('reviewer.checkin_denied'),
        })
      },
      { enableHighAccuracy: true, timeout: 8000 }
    )
  }

  useEffect(() => {
    runLocationCheck()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [candidate.id])

  const isFarGps =
    checkInState.status === 'far' ||
    (checkInState.distanceMeters != null && checkInState.distanceMeters > 50)

  useEffect(() => {
    onGpsBlockedChange?.(isFarGps)
  }, [isFarGps, onGpsBlockedChange])

  const hasCrop = Boolean(candidate.cropImageUrl?.trim())
  const hasContext = Boolean(candidate.contextImageUrl?.trim())
  const hasAnyImage = hasCrop || hasContext

  const imageUrl =
    activeView === 'crop'
      ? (candidate.cropImageUrl || candidate.contextImageUrl || '')
      : (candidate.contextImageUrl || candidate.cropImageUrl || '')

  const badgeLabel =
    activeView === 'crop'
      ? t('reviewer.badge_crop')
      : t('reviewer.badge_context')

  const handleDeclineClick = () => {
    if (onOpenDecline) {
      onOpenDecline()
    } else {
      onDecision('reject')
    }
  }

  return (
    <>
      <div
        className={`rounded-2xl border shadow-xs overflow-hidden transition-colors ${
          isDark ? 'bg-[#071317] border-white/10' : 'bg-white border-gray-200'
        }`}
      >
        {/* Candidate Top Meta Bar */}
        <div
          className={`px-5 sm:px-6 py-3 border-b flex items-center justify-between flex-wrap gap-2 ${
            isDark ? 'border-white/10 bg-white/[0.02]' : 'border-gray-100 bg-gray-50/70'
          }`}
        >
          <div className="flex items-center gap-2 text-xs sm:text-sm text-gray-600 dark:text-gray-400 font-medium">
            <span>{t('reviewer.trip_ref')}:</span>
            <strong className="text-gray-900 dark:text-white font-bold font-mono">
              {candidate.sourceTripId}
            </strong>
          </div>

          <div className="flex items-center gap-2">
            {onOpenGuide && (
              <button
                type="button"
                onClick={onOpenGuide}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  isDark
                    ? 'border-white/10 hover:bg-white/10 text-gray-300'
                    : 'border-gray-200 hover:bg-gray-100 text-gray-700 shadow-xs'
                }`}
                title={t('reviewer.guide_tooltip')}
              >
                <Keyboard size={14} weight="bold" />
                <span>{t('reviewer.btn_guide')}</span>
              </button>
            )}

            {canUndo && onUndo && (
              <button
                type="button"
                onClick={onUndo}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  isDark
                    ? 'border-white/10 hover:bg-white/10 text-gray-300'
                    : 'border-gray-200 hover:bg-gray-100 text-gray-700 shadow-xs'
                }`}
                title={t('reviewer.btn_undo')}
              >
                <ArrowUUpLeft size={14} weight="bold" />
                <span>{t('reviewer.btn_undo')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Candidate Content 2-Column Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-5 sm:p-7 items-start">
          {/* Left: Media & Compact Map */}
          <div className="lg:col-span-7 space-y-4">
            {hasAnyImage && imageUrl && (
              <div
                onClick={() => setIsZoomed(true)}
                className={`relative h-[290px] sm:h-[320px] rounded-2xl overflow-hidden border flex items-center justify-center cursor-zoom-in group ${
                  isDark ? 'bg-black/60 border-white/10' : 'bg-gray-100 border-gray-200'
                }`}
              >
                <img
                  src={imageUrl}
                  alt={candidate.suggestedName}
                  className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-105"
                />

                {/* Floating View Switcher Inside Image Container */}
                {hasCrop && hasContext ? (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className={`absolute top-3 left-3 p-1 rounded-xl backdrop-blur-md border shadow-lg flex items-center gap-1 z-10 transition-colors ${
                      isDark
                        ? 'bg-[#071317]/90 border-white/20'
                        : 'bg-white/95 border-gray-200 shadow-gray-900/10'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onViewChange('crop')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        activeView === 'crop'
                          ? isDark
                            ? 'bg-[#00c4de] text-black shadow-xs'
                            : 'bg-[#007b8b] text-white shadow-xs'
                          : isDark
                            ? 'text-gray-300 hover:text-white hover:bg-white/10'
                            : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                      }`}
                    >
                      {t('reviewer.btn_view_crop')}
                    </button>
                    <button
                      type="button"
                      onClick={() => onViewChange('context')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        activeView === 'context'
                          ? isDark
                            ? 'bg-[#00c4de] text-black shadow-xs'
                            : 'bg-[#007b8b] text-white shadow-xs'
                          : isDark
                            ? 'text-gray-300 hover:text-white hover:bg-white/10'
                            : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                      }`}
                    >
                      {t('reviewer.btn_view_context')}
                    </button>
                  </div>
                ) : (
                  <div
                    className={`absolute top-3 left-3 px-3 py-1.5 rounded-xl backdrop-blur-md text-xs font-mono flex items-center gap-2 border shadow-md transition-colors ${
                      isDark
                        ? 'bg-[#071317]/90 text-white border-white/20'
                        : 'bg-white/95 text-gray-800 border-gray-200'
                    }`}
                  >
                    <Eye size={14} className={isDark ? 'text-[#00c4de]' : 'text-[#007b8b]'} />
                    <span>{badgeLabel}</span>
                  </div>
                )}

                <div
                  className={`absolute bottom-3 right-3 px-2.5 py-1.5 rounded-xl backdrop-blur-md text-xs font-mono flex items-center gap-1.5 border opacity-0 group-hover:opacity-100 transition-all shadow-md ${
                    isDark
                      ? 'bg-[#071317]/90 text-white border-white/20'
                      : 'bg-white/95 text-gray-800 border-gray-200'
                  }`}
                >
                  <MagnifyingGlassPlus size={15} />
                  <span>{t('reviewer.zoom_in')}</span>
                </div>
              </div>
            )}

            {/* Compact Map */}
            <div className="rounded-2xl overflow-hidden border border-gray-200 dark:border-white/10">
              <ReviewerMiniMap
                lat={candidate.lat}
                lng={candidate.lng}
                signCode={candidate.code}
                signName={candidate.suggestedName}
                heightClassName="h-[210px] sm:h-[230px]"
              />
            </div>
          </div>

          {/* Right: AI Prediction & Decision Controls */}
          <div className="lg:col-span-5 flex flex-col justify-between space-y-4">
            {/* Sign Info Card */}
            <div
              className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${
                isDark ? 'bg-white/[0.02] border-white/10' : 'bg-gray-50/70 border-gray-200'
              }`}
            >
              {/* Inline Sign Code + Name */}
              <div className="flex items-center gap-2.5 flex-wrap pb-3 border-b border-gray-200/60 dark:border-white/10">
                <span className="px-2.5 py-0.5 rounded-lg text-sm font-mono font-black bg-gray-900 text-white dark:bg-white dark:text-gray-950 shadow-2xs shrink-0">
                  {candidate.code}
                </span>
                <h3 className="text-base sm:text-lg font-black text-gray-900 dark:text-white leading-snug">
                  {candidate.suggestedName}
                </h3>
              </div>

              {/* Real API Metadata (no duplicate GPS) */}
              <div className="p-3.5 rounded-xl bg-white dark:bg-white/[0.03] border border-gray-200/70 dark:border-white/10 space-y-2 text-xs">
                {candidate.roadName &&
                  !candidate.roadName.includes(candidate.lat.toFixed(4)) &&
                  candidate.roadName !== 'Đường khảo sát (Camera GPS)' && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-gray-500 dark:text-gray-400 shrink-0">
                        {t('reviewer.lbl_road')}
                      </span>
                      <span className="font-bold text-gray-900 dark:text-gray-100 truncate text-right">
                        {candidate.roadName}
                      </span>
                    </div>
                  )}

                <div className="flex items-center justify-between gap-2">
                  <span className="text-gray-500 dark:text-gray-400">
                    {t('reviewer.lbl_coords')}
                  </span>
                  <span className="font-mono font-semibold text-gray-700 dark:text-gray-300">
                    {candidate.lat.toFixed(5)}, {candidate.lng.toFixed(5)}
                  </span>
                </div>

                {extraMeta?.capturedAt && (
                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-gray-100 dark:border-white/5">
                    <span className="text-gray-500 dark:text-gray-400">
                      {t('reviewer.lbl_captured_at')}
                    </span>
                    <span className="font-medium text-gray-700 dark:text-gray-300">
                      {new Date(extraMeta.capturedAt).toLocaleString('vi-VN')}
                    </span>
                  </div>
                )}

                {extraMeta?.cardinalDirection && (
                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-gray-100 dark:border-white/5">
                    <span className="text-gray-500 dark:text-gray-400">
                      {t('reviewer.lbl_direction')}
                    </span>
                    <span className="font-semibold text-gray-700 dark:text-gray-300">
                      {extraMeta.cardinalDirection}
                    </span>
                  </div>
                )}
              </div>

              {/* Proximity Check-in (auto-checked on load) */}
              <div className="p-3 rounded-xl bg-white dark:bg-white/[0.03] border border-gray-200/70 dark:border-white/10 flex items-center gap-2 text-xs">
                <MapPin size={15} className="shrink-0 text-[#007b8b] dark:text-[#00c4de]" />
                <span className="truncate font-semibold text-gray-700 dark:text-gray-300">
                  {checkInState.status === 'checking' &&
                    t('reviewer.checkin_checking')}
                  {checkInState.status === 'nearby' &&
                    t('reviewer.checkin_nearby')}
                  {checkInState.status === 'far' &&
                    (checkInState.distanceMeters != null
                      ? t('reviewer.checkin_far_distance', {
                          distance: Math.round(checkInState.distanceMeters),
                        })
                      : t('reviewer.checkin_far'))}
                  {checkInState.status === 'error' && checkInState.message}
                  {checkInState.status === 'idle' &&
                    t('reviewer.checkin_checking')}
                </span>
              </div>
            </div>

            {/* Core Action Buttons */}
            <div className="space-y-2.5">
              {/* Primary Actions: Approve & Decline */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={isSubmitting || isFarGps}
                  onClick={() => onDecision('approve')}
                  className={`py-3.5 px-4 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] shadow-xs ${
                    isSubmitting || isFarGps ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                  } ${
                    isDark
                      ? 'bg-[#00c4de] hover:bg-[#00b2ca] text-gray-950 font-extrabold'
                      : 'bg-[#007b8b] hover:bg-[#006876] text-white'
                  }`}
                >
                  {isSubmitting && submittingAction === 'approve' ? (
                    <CircleNotch size={18} className="animate-spin" />
                  ) : (
                    <CheckCircle size={18} weight="bold" />
                  )}
                  <span>
                    {isSubmitting && submittingAction === 'approve'
                      ? t('reviewer.btn_approving')
                      : t('reviewer.btn_approve')}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={isSubmitting || isFarGps}
                  onClick={handleDeclineClick}
                  className={`py-3.5 px-4 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all border active:scale-[0.98] shadow-xs ${
                    isSubmitting || isFarGps ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                  } ${
                    isDark
                      ? 'bg-red-500/10 hover:bg-red-500/20 border-red-500/30 text-red-300'
                      : 'bg-red-50 hover:bg-red-100 border-red-200 text-red-700'
                  }`}
                >
                  {isSubmitting && submittingAction === 'reject' ? (
                    <CircleNotch size={18} className="animate-spin" />
                  ) : (
                    <XCircle size={18} weight="bold" />
                  )}
                  <span>
                    {isSubmitting && submittingAction === 'reject'
                      ? t('reviewer.btn_declining')
                      : t('reviewer.btn_reject')}
                  </span>
                </button>
              </div>

              {/* Secondary Actions: Skip & Report */}
              <div className="grid grid-cols-2 gap-2.5">
                {onSkip && (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={onSkip}
                    className={`py-2.5 px-3 rounded-xl border font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs active:scale-[0.98] ${
                      isSubmitting ? 'opacity-80 cursor-not-allowed' : ''
                    } ${
                      isDark
                        ? 'bg-white/5 hover:bg-white/10 border-white/10 text-gray-300'
                        : 'bg-white hover:bg-gray-100 border-gray-200 text-gray-700'
                    }`}
                  >
                    {isSubmitting && submittingAction === 'skip' ? (
                      <CircleNotch size={15} className="animate-spin" />
                    ) : (
                      <ArrowBendUpRight size={15} weight="bold" />
                    )}
                    <span>{t('reviewer.btn_skip')}</span>
                  </button>
                )}

                {onOpenFlag && (
                  <button
                    type="button"
                    disabled={isSubmitting || isFarGps}
                    onClick={onOpenFlag}
                    className={`py-2.5 px-3 rounded-xl border font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow-xs active:scale-[0.98] ${
                      isSubmitting || isFarGps ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                    } ${
                      isDark
                        ? 'bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/30 text-amber-300'
                        : 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-900'
                    }`}
                  >
                    {isSubmitting && submittingAction === 'flag' ? (
                      <CircleNotch size={15} className="animate-spin" />
                    ) : (
                      <Flag size={15} weight="bold" />
                    )}
                    <span>
                      {isSubmitting && submittingAction === 'flag'
                        ? t('reviewer.btn_flagging')
                        : t('reviewer.btn_flag')}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Image Zoom Modal */}
      <Modal isOpen={isZoomed && Boolean(imageUrl)} onClose={() => setIsZoomed(false)} maxWidth="max-w-4xl" topSpacing="py-6 sm:py-8">
        <div className={`p-4 sm:p-5 rounded-2xl border shadow-2xl ${isDark ? 'bg-[#071317] border-white/15' : 'bg-white border-gray-200'}`}>
          <div className="flex items-center justify-between pb-3 border-b border-gray-200 dark:border-white/10 mb-3">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-lg text-xs font-mono font-bold bg-red-100 dark:bg-red-500/20 text-red-950 dark:text-red-300 border border-red-300 dark:border-red-500/30">
                {candidate.code}
              </span>
              <h4 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white">
                {candidate.suggestedName}
              </h4>
            </div>
            <button
              type="button"
              onClick={() => setIsZoomed(false)}
              className={`p-2 rounded-xl border transition-colors cursor-pointer ${isDark
                  ? 'border-white/10 hover:bg-white/10 text-gray-300 hover:text-white'
                  : 'border-gray-200 hover:bg-gray-100 text-gray-600 hover:text-gray-900'
                }`}
              title={t('reviewer.close_esc')}
            >
              <X size={18} weight="bold" />
            </button>
          </div>
          <div className="max-h-[75vh] overflow-hidden flex items-center justify-center rounded-xl bg-black/5 dark:bg-black/40">
            <img src={imageUrl} alt={candidate.suggestedName} className="max-h-[75vh] w-auto object-contain rounded-lg" />
          </div>
        </div>
      </Modal>
    </>
  )
}
