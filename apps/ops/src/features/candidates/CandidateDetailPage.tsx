import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  ArrowsClockwise,
  ArrowSquareOut,
  CalendarBlank,
  Check,
  CheckCircle,
  CircleNotch,
  Clock,
  Copy,
  Hash,
  MapPin,
  ShieldCheck,
  Sparkle,
  Tag,
  User,
  X,
} from '@phosphor-icons/react'
import { useToast } from '@/context/ToastContext'
import CustomSelect from '@/components/common/CustomSelect'
import { ModalPortal } from '@/components/common/ModalPortal'
import {
  UserIdentityButton,
  UserProfileDetailModal,
} from '@/components/common/UserProfileDetailModal'
import { TaskHistoryTimelineModal } from '@/features/audit/components/TaskHistoryTimelineModal'
import { TrafficSignGraphic } from '@/features/catalog/components/TrafficSignGraphic'
import { SignMiniMap } from '@/features/catalog/components/SignMiniMap'
import { candidatesService, type CandidateDetailResponse } from '@/api/services/candidates.service'
import type { UserProfileSummary } from '@/api/services/user.service'
import { resolveImageUrl } from '@/features/map/utils/signUrlHelpers'

export const CANDIDATES_RETURN_STORAGE_KEY = 'stm_ops_candidates_return'

const RECAPTURE_REASONS = [
  { value: 'BLURRY', label: 'Ảnh mờ hoặc rung tay' },
  { value: 'POOR_LIGHTING', label: 'Ngược sáng hoặc thiếu sáng' },
  { value: 'WRONG_ANGLE', label: 'Góc chụp quá nghiêng' },
  { value: 'OCCLUDED', label: 'Bị vật cản che khuất' },
  { value: 'OTHER', label: 'Lý do khác' },
]

function getSavedReturnUrl(stateBackTo?: string, isBountyBoard?: boolean): string {
  if (stateBackTo && (stateBackTo.startsWith('/candidates') || stateBackTo.startsWith('/bounty-board'))) {
    return stateBackTo
  }
  if (isBountyBoard) {
    try {
      const saved = sessionStorage.getItem('stm_ops_bounty_board_return')
      if (saved && saved.startsWith('/bounty-board')) return saved
    } catch {
      // Ignore storage errors
    }
    return '/bounty-board'
  }
  try {
    const saved = sessionStorage.getItem(CANDIDATES_RETURN_STORAGE_KEY)
    if (saved && saved.startsWith('/candidates')) return saved
  } catch {
    // Ignore storage errors
  }
  return '/candidates'
}

function getStatusConfig(status?: string) {
  switch (status) {
    case 'VERIFIED':
    case 'RESOLVED':
      return {
        label: 'Đã duyệt',
        textClass: 'text-emerald-700 dark:text-emerald-400',
      }
    case 'WAITING_FOR_GPS':
      return {
        label: 'Chờ GPS',
        textClass: 'text-violet-700 dark:text-violet-400',
      }
    case 'IN_CONSENSUS':
      return {
        label: 'Đang xem xét',
        textClass: 'text-[#007b8b] dark:text-[#00c4de]',
      }
    case 'REJECTED':
      return {
        label: 'Từ chối',
        textClass: 'text-red-700 dark:text-red-400',
      }
    case 'RECAPTURE_REQUESTED':
      return {
        label: 'Chụp lại',
        textClass: 'text-amber-700 dark:text-amber-400',
      }
    case 'PENDING_REVIEW':
    default:
      return {
        label: 'Chờ duyệt',
        textClass: 'text-amber-700 dark:text-amber-400',
      }
  }
}

function formatDate(dateStr?: string | Date): string {
  if (!dateStr) return '—'
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return String(dateStr)
  const hours = String(d.getHours()).padStart(2, '0')
  const minutes = String(d.getMinutes()).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const year = d.getFullYear()
  return `${hours}:${minutes} • ${day}/${month}/${year}`
}

export default function CandidateDetailPage() {
  const { id: routeId, targetId } = useParams<{ id?: string; targetId?: string }>()
  const id = routeId || targetId
  const navigate = useNavigate()
  const location = useLocation()
  const { i18n } = useTranslation('ops')
  const isEn = i18n.language?.startsWith('en')
  const { success, error } = useToast()

  const stateObj = location.state as { backTo?: string } | null
  const backUrl = getSavedReturnUrl(stateObj?.backTo, location.pathname.startsWith('/bounty-board'))

  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [data, setData] = useState<CandidateDetailResponse | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [copiedId, setCopiedId] = useState<boolean>(false)
  const [activeImageTab, setActiveImageTab] = useState<'crop' | 'bestFrame'>('crop')
  const [imgLoadError, setImgLoadError] = useState<boolean>(false)
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)

  const [actionType, setActionType] = useState<'RECAPTURE' | 'ESCALATE'>('RECAPTURE')
  const [recaptureReason, setRecaptureReason] = useState<string>('BLURRY')
  const [recaptureNote, setRecaptureNote] = useState<string>('')
  const [escalateNote, setEscalateNote] = useState<string>('')
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false)

  const [timelineTaskId, setTimelineTaskId] = useState<string | null>(null)
  const [inspectingUser, setInspectingUser] = useState<{
    id: string
    summary?: UserProfileSummary | null
  } | null>(null)

  const fetchCandidateDetail = useCallback(async () => {
    if (!id) {
      setLoadError('Không tìm thấy mã ứng viên')
      setIsLoading(false)
      return
    }
    setIsLoading(true)
    setLoadError(null)
    try {
      const res = await candidatesService.getCandidateDetail(id.replace(/^#/, ''))
      setData(res)
    } catch (err: any) {
      setLoadError(err?.response?.data?.message || err?.message || 'Không thể tải thông tin ứng viên')
      setData(null)
    } finally {
      setIsLoading(false)
    }
  }, [id])

  useEffect(() => {
    fetchCandidateDetail()
  }, [fetchCandidateDetail])

  useEffect(() => {
    if (!lightboxUrl) return
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setLightboxUrl(null)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [lightboxUrl])

  const handleConfirmDecision = async () => {
    if (!id) return
    const cleanId = id.replace(/^#/, '')
    setIsSubmitting(true)
    try {
      if (actionType === 'RECAPTURE') {
        await candidatesService.requestRecapture(cleanId, {
          reason: recaptureReason,
          note: recaptureNote.trim() || undefined,
        })
        success('Đã gửi yêu cầu chụp lại ảnh')
      } else {
        if (!escalateNote.trim()) return
        await candidatesService.reportOrEscalate(cleanId, {
          reason: escalateNote.trim(),
        })
        success('Đã chuyển Admin kiểm tra')
      }
      window.dispatchEvent(new CustomEvent('stm:refresh-badges'))
      navigate(backUrl)
    } catch (err: any) {
      error(err?.response?.data?.message || err?.message || 'Không thể xử lý yêu cầu')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isLoading) {
    return (
      <div className="p-6 sm:p-8 max-w-7xl mx-auto w-full flex items-center justify-center min-h-[360px]">
        <div className="inline-flex items-center gap-2 text-sm text-neutral-500">
          <CircleNotch size={18} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
          <span>{isEn ? 'Loading details...' : 'Đang tải chi tiết...'}</span>
        </div>
      </div>
    )
  }

  const candidate = data?.candidate
  const submission = data?.submission
  const locationContext = data?.locationContext
  const possibleSigns = data?.possibleSigns || data?.top5 || []

  if (loadError || !candidate) {
    return (
      <div className="p-6 sm:p-8 max-w-7xl mx-auto w-full space-y-4">
        <button
          type="button"
          onClick={() => navigate(backUrl)}
          className="px-2.5 py-1 rounded-lg border border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 text-xs font-bold text-gray-700 dark:text-gray-300 transition-colors cursor-pointer"
        >
          ← Quay lại
        </button>
        <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl p-8 text-center text-sm text-neutral-600 dark:text-neutral-400">
          {loadError || 'Không tìm thấy thông tin ứng viên'}
        </div>
      </div>
    )
  }

  const cropUrl = candidate.signCropUrl ? resolveImageUrl(candidate.signCropUrl) : ''
  const bestFrameUrl = candidate.bestFrameUrl ? resolveImageUrl(candidate.bestFrameUrl) : ''
  const activeImageUrl = activeImageTab === 'crop' ? cropUrl : bestFrameUrl || cropUrl
  const hasBothImages = Boolean(cropUrl && bestFrameUrl)

  const signType = candidate.selectedSignType || candidate.predictedSignType
  const signCode = signType?.signCode || '—'
  const signName = signType?.nameVi || signType?.nameEn || (signCode !== '—' ? signCode : '—')
  const signGraphicEntry = signCode !== '—' ? { code: signCode, nameVi: signName } : null

  const isWaitingForGps = candidate.status === 'WAITING_FOR_GPS'
  const gpsVotesCount = candidate.votesCount ?? data?.voteCount ?? 0
  const requiredGpsCount = data?.requiredGpsVerifications ?? candidate.requiredGpsVerifications ?? 3

  const rawScore = candidate.confidenceScore
  const confidencePercent =
    typeof rawScore === 'number' && Number.isFinite(rawScore)
      ? Math.round((rawScore <= 1 ? rawScore * 100 : rawScore) * 10) / 10
      : null

  const lat = locationContext?.coordinates?.latitude ?? submission?.latitude
  const lng = locationContext?.coordinates?.longitude ?? submission?.longitude
  const hasValidLocation =
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    (lat !== 0 || lng !== 0)
  const fullLocationText = hasValidLocation
    ? `${lat!.toFixed(5)}, ${lng!.toFixed(5)}`
    : locationContext?.nearbyRoad || locationContext?.displayLocation || '—'

  const surveyorId =
    candidate.surveyor?.id || submission?.surveyor_id || (submission as any)?.surveyorId
  const surveyorName =
    candidate.surveyorName ||
    candidate.surveyor?.fullName ||
    submission?.surveyorName ||
    submission?.surveyor_name ||
    (surveyorId ? `#${String(surveyorId).slice(0, 8)}` : '—')

  const statusConfig = getStatusConfig(candidate.status)
  const isClosed =
    candidate.status === 'VERIFIED' ||
    candidate.status === 'RESOLVED' ||
    candidate.status === 'REJECTED'

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto w-full text-left animate-in fade-in duration-200">
      <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl shadow-xs overflow-hidden">
        {/* Header */}
        <div className="px-5 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 dark:border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => navigate(backUrl)}
              className="px-2.5 py-1 rounded-lg border border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 text-xs font-bold text-gray-700 dark:text-gray-300 transition-colors cursor-pointer"
            >
              ← Quay lại
            </button>
            <span className="text-base sm:text-lg font-extrabold text-gray-900 dark:text-white">
              {isEn ? 'Sign Moderation Task Details' : 'Chi tiết nhiệm vụ kiểm duyệt biển báo'}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isLoading}
              onClick={fetchCandidateDetail}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 hover:bg-gray-50 dark:hover:bg-white/10 text-gray-700 dark:text-gray-200 text-xs font-semibold transition-colors cursor-pointer shrink-0 disabled:opacity-50"
              title="Làm mới"
            >
              <ArrowsClockwise size={14} weight="bold" className={isLoading ? 'animate-spin' : ''} />
              <span>Làm mới</span>
            </button>

            <button
              type="button"
              onClick={() => setTimelineTaskId(candidate.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 hover:bg-gray-50 dark:hover:bg-white/10 text-[#007b8b] dark:text-[#00c4de] text-xs font-semibold transition-colors cursor-pointer shrink-0"
            >
              <Clock size={14} weight="bold" />
              <span>Xem lịch sử</span>
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-6">
          {/* Main 2-column body */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Photo & Map */}
            <div className="lg:col-span-5 space-y-4">
              <div className="relative aspect-4/3 rounded-xl overflow-hidden border border-gray-200 dark:border-white/10 bg-gray-900 flex items-center justify-center">
                {!imgLoadError && activeImageUrl ? (
                  <img
                    src={activeImageUrl}
                    alt={signName}
                    onError={() => setImgLoadError(true)}
                    onClick={() => setLightboxUrl(activeImageUrl)}
                    className="w-full h-full object-contain cursor-zoom-in"
                  />
                ) : (
                  <span className="text-xs text-gray-400">Chưa có ảnh</span>
                )}

                {hasBothImages && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute top-2.5 left-2.5 p-1 rounded-xl backdrop-blur-md border shadow-lg flex items-center gap-1 z-10 bg-white/95 dark:bg-[#071317]/90 border-gray-200 dark:border-white/20"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveImageTab('crop')
                        setImgLoadError(false)
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        activeImageTab === 'crop'
                          ? 'bg-[#007b8b] text-white dark:bg-[#00c4de] dark:text-black shadow-xs'
                          : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100 dark:text-gray-300 dark:hover:text-white dark:hover:bg-white/10'
                      }`}
                    >
                      Ảnh cắt
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveImageTab('bestFrame')
                        setImgLoadError(false)
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        activeImageTab === 'bestFrame'
                          ? 'bg-[#007b8b] text-white dark:bg-[#00c4de] dark:text-black shadow-xs'
                          : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100 dark:text-gray-300 dark:hover:text-white dark:hover:bg-white/10'
                      }`}
                    >
                      Toàn cảnh
                    </button>
                  </div>
                )}

                {activeImageUrl && !imgLoadError && (
                  <a
                    href={activeImageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-black/75 hover:bg-black/90 text-white text-[10px] font-mono transition-colors"
                  >
                    <ArrowSquareOut size={12} />
                    <span>Ảnh gốc</span>
                  </a>
                )}
              </div>

              {hasValidLocation ? (
                <SignMiniMap
                  lat={lat!}
                  lng={lng!}
                  title={signName}
                  heightClassName="h-[220px]"
                  hideGoogleMapsLink
                />
              ) : (
                <div className="h-[180px] flex flex-col items-center justify-center p-4 rounded-xl border border-dashed border-gray-200 dark:border-white/10 text-center text-gray-400 text-xs">
                  <MapPin size={18} className="mb-1 opacity-50" />
                  <span>Chưa có tọa độ vị trí</span>
                </div>
              )}
            </div>

            {/* Right Column: Info, Top 5 AI, Reviews */}
            <div className="lg:col-span-7 space-y-4">
              <div className="space-y-2">
                <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                  {isEn ? 'Task information' : 'Thông tin nhiệm vụ'}
                </h2>

                {/* Info Card (Aligned with AdminEscalationDetailPage) */}
              <div className="rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02] divide-y divide-gray-200/60 dark:divide-white/5 text-[11px] font-mono">
                <div className="flex items-center justify-between gap-4 py-2 px-3 text-gray-500 dark:text-gray-400">
                  <span className="flex items-center gap-1.5 shrink-0">
                    <Tag size={12} className="text-gray-400 shrink-0" />
                    <span>Biển báo:</span>
                  </span>
                  <div className="flex items-center gap-2 min-w-0 font-sans text-xs">
                    {signGraphicEntry && (
                      <div className="w-5 h-5 shrink-0">
                        <TrafficSignGraphic
                          sign={signGraphicEntry}
                          className="w-full h-full object-contain"
                        />
                      </div>
                    )}
                    <span className="font-semibold text-gray-900 dark:text-white truncate">
                      {signCode !== '—' && (
                        <span className="font-mono font-bold text-[#007b8b] dark:text-[#00c4de] mr-1.5">
                          {signCode}
                        </span>
                      )}
                      {signName}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 py-2 px-3 text-gray-500 dark:text-gray-400">
                  <span className="flex items-center gap-1.5 shrink-0">
                    <Hash size={12} className="text-[#007b8b] dark:text-[#00c4de] shrink-0" />
                    <span>Mã ứng viên:</span>
                  </span>
                  <div className="flex items-center gap-1.5 min-w-0 font-mono">
                    <span className="font-bold text-[#007b8b] dark:text-[#00c4de] select-all truncate">
                      #{candidate.id}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(candidate.id)
                        setCopiedId(true)
                        setTimeout(() => setCopiedId(false), 2000)
                      }}
                      className="p-0.5 rounded text-gray-400 hover:text-[#007b8b] dark:hover:text-[#00c4de] cursor-pointer shrink-0 transition-colors"
                      title="Sao chép UUID"
                    >
                      {copiedId ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 py-2 px-3 text-gray-500 dark:text-gray-400">
                  <span className="flex items-center gap-1.5 shrink-0">
                    <MapPin size={12} className="text-gray-400 shrink-0" />
                    <span>Vị trí:</span>
                  </span>
                  <span className="text-gray-700 dark:text-gray-300 select-all truncate">
                    {fullLocationText}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4 py-2 px-3 text-gray-500 dark:text-gray-400">
                  <span className="flex items-center gap-1.5 shrink-0">
                    <ShieldCheck size={12} className="text-gray-400 shrink-0" />
                    <span>Trạng thái:</span>
                  </span>
                  <span className={`font-sans text-xs font-semibold ${statusConfig.textClass}`}>
                    {statusConfig.label}
                  </span>
                </div>

                {confidencePercent !== null && (
                  <div className="flex items-center justify-between gap-4 py-2 px-3 text-gray-500 dark:text-gray-400">
                    <span className="flex items-center gap-1.5 shrink-0">
                      <Sparkle size={12} className="text-gray-400 shrink-0" />
                      <span>Độ tin cậy AI:</span>
                    </span>
                    <span className="font-semibold text-gray-800 dark:text-gray-200">
                      {confidencePercent}%
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between gap-4 py-2 px-3 text-gray-500 dark:text-gray-400">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <User size={12} className="text-gray-400 shrink-0" />
                    {surveyorId ? (
                      <UserIdentityButton
                        userId={String(surveyorId)}
                        prefix="Người gửi"
                        initialUser={
                          candidate.surveyor
                            ? {
                                id: String(surveyorId),
                                fullName: candidate.surveyor.fullName,
                                email: candidate.surveyor.email ?? undefined,
                              }
                            : { id: String(surveyorId), fullName: surveyorName }
                        }
                        onOpenProfile={(uid, summary) => setInspectingUser({ id: uid, summary })}
                      />
                    ) : (
                      <span className="truncate">
                        Người gửi:{' '}
                        <span className="text-gray-700 dark:text-gray-200 font-semibold">
                          {surveyorName}
                        </span>
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 text-gray-400 shrink-0">
                    <CalendarBlank size={12} />
                    <span>{formatDate(candidate.createdAt || submission?.captured_at)}</span>
                  </div>
                </div>

                {(isWaitingForGps || data?.voteCount != null) && (
                  <div className="flex items-center justify-between gap-4 py-2 px-3 text-gray-500 dark:text-gray-400">
                    <span className="flex items-center gap-1.5 shrink-0">
                      <CheckCircle size={12} className="text-gray-400 shrink-0" />
                      <span>{isWaitingForGps ? 'Xác thực GPS:' : 'Biểu quyết:'}</span>
                    </span>
                    <span className="font-semibold text-gray-800 dark:text-gray-200">
                      {isWaitingForGps
                        ? `${gpsVotesCount} / ${requiredGpsCount} lượt`
                        : `${data?.voteCount ?? 0} phiếu`}
                    </span>
                  </div>
                )}
              </div>
              </div>

              {/* AI Top 5 */}
              {possibleSigns.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 flex items-center gap-1.5">
                    <Sparkle size={12} className="text-gray-400 shrink-0" />
                    <span>{isEn ? 'AI Suggestions:' : 'Gợi ý từ AI:'}</span>
                  </span>
                  <div className="rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02] divide-y divide-gray-200/60 dark:divide-white/5 overflow-hidden text-[11px] font-mono">
                    {possibleSigns.slice(0, 1).map((p: any, idx: number) => {
                      const pCode = p.standardCode || p.signCode || '—'
                      const pName = p.nameVi || p.nameEn || pCode
                      const pConf = Math.round(Number(p.confidence || 0) * 100)
                      return (
                        <div
                          key={idx}
                          className="flex items-center justify-between gap-3 py-2 px-3"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-gray-400 w-4 shrink-0">{idx + 1}.</span>
                            <span className="font-bold text-[#007b8b] dark:text-[#00c4de] shrink-0">
                              {pCode}
                            </span>
                            <span className="font-sans text-xs font-medium text-gray-900 dark:text-white truncate">
                              {pName}
                            </span>
                          </div>
                          <span className="font-semibold text-gray-800 dark:text-gray-200 shrink-0">
                            {pConf}%
                          </span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Reviewer Votes */}
              {Array.isArray(candidate.reviews) && candidate.reviews.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 flex items-center gap-1.5">
                    <CheckCircle size={12} className="text-gray-400 shrink-0" />
                    <span>{isEn ? 'Reviewer Votes:' : 'Đánh giá từ Reviewer:'}</span>
                  </span>
                  <div className="rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02] divide-y divide-gray-200/60 dark:divide-white/5 overflow-hidden text-[11px] font-mono">
                    {candidate.reviews.map((rev: any) => {
                      const revId = rev.reviewer?.id || rev.reviewerId
                      const revName = rev.reviewer?.fullName || rev.reviewerName || 'Reviewer'
                      const revTime = rev.reviewedAt || rev.reviewed_at || rev.createdAt || rev.created_at
                      return (
                        <div
                          key={rev.id}
                          className="flex items-center justify-between gap-3 py-2 px-3"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <User size={12} className="text-gray-400 shrink-0" />
                            {revId ? (
                              <UserIdentityButton
                                userId={String(revId)}
                                initialUser={{
                                  id: String(revId),
                                  fullName: revName,
                                  email: rev.reviewer?.email,
                                }}
                                onOpenProfile={(uid, summary) =>
                                  setInspectingUser({ id: uid, summary })
                                }
                              />
                            ) : (
                              <span className="font-semibold text-gray-900 dark:text-white truncate">
                                {revName}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            {revTime && (
                              <div className="flex items-center gap-1 text-gray-400 dark:text-gray-500 tabular-nums">
                                <CalendarBlank size={12} />
                                <span>{formatDate(revTime)}</span>
                              </div>
                            )}
                            <span
                              className={`font-sans text-xs font-semibold text-right min-w-[54px] ${
                                rev.vote === 1
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : rev.vote === -1
                                    ? 'text-red-700 dark:text-red-400'
                                    : 'text-gray-500'
                              }`}
                            >
                              {rev.vote === 1 ? 'Đồng ý' : rev.vote === -1 ? 'Từ chối' : 'Bỏ qua'}
                            </span>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Past Recaptures */}
              {Array.isArray(candidate.recaptures) && candidate.recaptures.length > 0 && (
                <div className="space-y-2">
                  <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                    Yêu cầu chụp lại
                  </h2>
                  <div className="rounded-xl border border-gray-200/80 dark:border-white/10 divide-y divide-gray-100 dark:divide-white/5 overflow-hidden text-xs">
                    {candidate.recaptures.slice(0, 3).map((rec: any) => (
                      <div
                        key={rec.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-2 px-3.5 bg-gray-50/50 dark:bg-white/[0.02]"
                      >
                        <div className="min-w-0">
                          <span className="font-semibold text-gray-900 dark:text-white mr-2">
                            {rec.reviewer?.fullName || rec.reviewerName || 'Staff'}
                          </span>
                          {rec.note && (
                            <span className="text-gray-600 dark:text-gray-300">{rec.note}</span>
                          )}
                        </div>
                        <span className="font-mono text-gray-500 dark:text-gray-400 shrink-0">
                          {rec.completedAt ? 'Đã chụp' : 'Đang chờ'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Decision Box */}
          {!isClosed && (
            <section className="rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50/40 dark:bg-white/[0.01] p-4 sm:p-5 space-y-4">
              <h2 className="text-sm font-bold text-gray-900 dark:text-white">
                Quyết định xử lý
              </h2>

              <div className="grid grid-cols-2 gap-2.5 max-w-md">
                <button
                  type="button"
                  onClick={() => setActionType('RECAPTURE')}
                  className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                    actionType === 'RECAPTURE'
                      ? 'bg-amber-600 border-amber-600 text-white shadow-xs'
                      : 'bg-white dark:bg-white/5 border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/10'
                  }`}
                >
                  Yêu cầu chụp lại
                </button>
                <button
                  type="button"
                  onClick={() => setActionType('ESCALATE')}
                  className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                    actionType === 'ESCALATE'
                      ? 'bg-[#007b8b] border-[#007b8b] text-white shadow-xs'
                      : 'bg-white dark:bg-white/5 border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/10'
                  }`}
                >
                  Chuyển Admin
                </button>
              </div>

              {actionType === 'RECAPTURE' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-gray-600 dark:text-gray-300">
                      Lý do chụp lại
                    </label>
                    <CustomSelect
                      value={recaptureReason}
                      onChange={setRecaptureReason}
                      className="w-full"
                      buttonClassName="w-full"
                      options={RECAPTURE_REASONS}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-gray-600 dark:text-gray-300">
                      Ghi chú
                    </label>
                    <input
                      type="text"
                      value={recaptureNote}
                      onChange={(e) => setRecaptureNote(e.target.value)}
                      placeholder="Nhập ghi chú nếu có..."
                      className="w-full px-3.5 py-2 bg-white dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl text-xs text-gray-900 dark:text-white focus:outline-none focus:border-[#007b8b]"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-gray-600 dark:text-gray-300">
                    Lý do chuyển Admin
                  </label>
                  <input
                    type="text"
                    value={escalateNote}
                    onChange={(e) => setEscalateNote(e.target.value)}
                    placeholder="Nhập lý do chuyển Admin..."
                    className="w-full px-3.5 py-2 bg-white dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl text-xs text-gray-900 dark:text-white focus:outline-none focus:border-[#007b8b]"
                  />
                </div>
              )}

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  disabled={isSubmitting || (actionType === 'ESCALATE' && !escalateNote.trim())}
                  onClick={handleConfirmDecision}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer disabled:opacity-50 ${
                    actionType === 'RECAPTURE'
                      ? 'bg-amber-600 hover:bg-amber-700 text-white'
                      : 'bg-[#007b8b] hover:bg-[#00606d] text-white'
                  }`}
                >
                  {isSubmitting && <CircleNotch size={14} className="animate-spin" />}
                  <span>
                    {isSubmitting
                      ? 'Đang xử lý...'
                      : actionType === 'RECAPTURE'
                        ? 'Gửi yêu cầu chụp lại'
                        : 'Xác nhận chuyển Admin'}
                  </span>
                </button>
              </div>
            </section>
          )}
        </div>
      </div>

      <UserProfileDetailModal
        userId={inspectingUser?.id || null}
        initialSummary={inspectingUser?.summary}
        onClose={() => setInspectingUser(null)}
      />

      <TaskHistoryTimelineModal
        taskId={timelineTaskId}
        onClose={() => setTimelineTaskId(null)}
      />

      {lightboxUrl && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/85 backdrop-blur-xs animate-in fade-in"
            onClick={() => setLightboxUrl(null)}
          >
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              className="absolute top-4 right-4 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            >
              <X size={20} />
            </button>
            <img
              src={lightboxUrl}
              alt="Full preview"
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-[90vh] object-contain rounded-xl shadow-2xl"
            />
          </div>
        </ModalPortal>
      )}
    </div>
  )
}
