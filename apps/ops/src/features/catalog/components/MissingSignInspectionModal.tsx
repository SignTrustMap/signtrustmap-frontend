import { useState, useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { ModalPortal } from '@/components/common/ModalPortal'
import {
  UserIdentityButton,
  UserProfileDetailModal,
} from '@/components/common/UserProfileDetailModal'
import {
  catalogService,
  normalizeRecaptureRequestSummary,
  type RecaptureRequestSummary,
} from '@/api/services/catalog.service'
import type { UserProfileSummary } from '@/api/services/user.service'
import {
  X,
  Copy,
  Check,
  ArrowSquareOut,
  Image as ImageIcon,
  CheckCircle,
  XCircle,
  Camera,
  Clock,
  User,
  CalendarBlank,
  MapPin,
  ShieldCheck,
  CircleNotch,
  ChatText,
  Tag,
} from '@phosphor-icons/react'
import { SignMiniMap } from './SignMiniMap'
import CustomSelect from '@/components/common/CustomSelect'
import { type MissingSignTypeReport, candidateRecaptureCache } from '@/data'
import type { RecaptureReasonCode, MissingRejectReasonKey } from './index'

interface MissingSignInspectionModalProps {
  report: MissingSignTypeReport
  isHidden?: boolean
  isPage?: boolean
  onClose: () => void
  onOpenMerge: (note?: string) => void
  onOpenEscalate?: () => void
  onOpenReject?: () => void
  onOpenIncomplete?: () => void
  onDirectEscalate?: (note?: string) => Promise<void> | void
  onDirectReject?: (reasonKey?: MissingRejectReasonKey) => Promise<void> | void
  onDirectRecapture?: (reason: RecaptureReasonCode, note: string) => Promise<void> | void
}

/** Format Date string cleanly to HH:mm • DD/MM/YYYY */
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



function getHeaderStatusConfig(status: MissingSignTypeReport['status'], t: TFunction<'ops'>) {
  switch (status) {
    case 'Approved':
      return {
        label: t('ops:catalog_comp.header_status_approved'),
        textColor: 'text-emerald-700 dark:text-emerald-400',
      }
    case 'Rejected':
      return {
        label: t('ops:catalog_comp.header_status_rejected'),
        textColor: 'text-red-600 dark:text-red-400',
      }
    case 'Merged':
      return {
        label: t('ops:catalog_comp.header_status_merged'),
        textColor: 'text-purple-700 dark:text-purple-400',
      }
    case 'Incomplete':
      return {
        label: t('ops:catalog_comp.header_status_incomplete'),
        textColor: 'text-amber-700 dark:text-amber-400',
      }
    case 'Escalated':
      return {
        label: t('ops:catalog_comp.header_status_escalated'),
        textColor: 'text-purple-700 dark:text-purple-400',
      }
    case 'Open':
    default:
      return {
        label: t('ops:catalog_comp.header_status_open'),
        textColor: 'text-amber-700 dark:text-amber-400',
      }
  }
}

interface DecisionConfig {
  label: string
  icon: typeof CheckCircle
  cardClass: string
  titleClass: string
  badgeClass: string
  iconClass: string
  defaultNote: string
}

function getDecisionConfig(
  status: MissingSignTypeReport['status'],
  t: TFunction<'ops'>,
  mergedIntoId?: number | null
): DecisionConfig {
  switch (status) {
    case 'Approved':
      return {
        label: t('ops:catalog_comp.decision_approved'),
        icon: CheckCircle,
        cardClass: 'border-emerald-500/25 bg-emerald-50/60 dark:bg-emerald-950/20',
        titleClass: 'text-emerald-700 dark:text-emerald-400',
        badgeClass: 'text-emerald-600 dark:text-emerald-400',
        iconClass: 'text-emerald-600 dark:text-emerald-400',
        defaultNote: t('ops:catalog_comp.decision_approved_note'),
      }
    case 'Rejected':
      return {
        label: t('ops:catalog_comp.decision_rejected'),
        icon: XCircle,
        cardClass: 'border-red-500/25 bg-red-50/50 dark:bg-red-950/20',
        titleClass: 'text-red-700 dark:text-red-400',
        badgeClass: 'text-red-600 dark:text-red-400',
        iconClass: 'text-red-600 dark:text-red-400',
        defaultNote: t('ops:catalog_comp.decision_rejected_note'),
      }
    case 'Merged':
      return {
        label: t('ops:catalog_comp.decision_merged'),
        icon: CheckCircle,
        cardClass: 'border-purple-500/25 bg-purple-50/60 dark:bg-purple-950/20',
        titleClass: 'text-purple-700 dark:text-purple-400',
        badgeClass: 'text-purple-600 dark:text-purple-400',
        iconClass: 'text-purple-600 dark:text-purple-400',
        defaultNote: mergedIntoId
          ? t('ops:catalog_comp.decision_merged_into_note', { id: mergedIntoId })
          : t('ops:catalog_comp.decision_merged_note'),
      }
    case 'Incomplete':
      return {
        label: t('ops:catalog_comp.decision_incomplete'),
        icon: Camera,
        cardClass: 'border-amber-500/25 bg-amber-50/50 dark:bg-amber-950/20',
        titleClass: 'text-amber-700 dark:text-amber-400',
        badgeClass: 'text-amber-600 dark:text-amber-400',
        iconClass: 'text-amber-600 dark:text-amber-400',
        defaultNote: t('ops:catalog_comp.decision_incomplete_note'),
      }
    default:
      return {
        label: t('ops:catalog_comp.decision_default'),
        icon: CheckCircle,
        cardClass: 'border-gray-200 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02]',
        titleClass: 'text-gray-700 dark:text-gray-300',
        badgeClass: 'text-gray-600 dark:text-gray-300',
        iconClass: 'text-gray-500',
        defaultNote: t('ops:catalog_comp.decision_default_note'),
      }
  }
}

type ActionType = 'MERGE' | 'ESCALATE' | 'RECAPTURE' | 'REJECT'

export function MissingSignInspectionModal({
  report,
  isHidden = false,
  isPage = false,
  onClose,
  onOpenMerge,
  onOpenEscalate,
  onOpenReject,
  onOpenIncomplete,
  onDirectEscalate,
  onDirectReject,
  onDirectRecapture,
}: MissingSignInspectionModalProps) {
  const { t, i18n } = useTranslation('ops')
  const rejectReasonOptions = useMemo(
    () => [
      { value: 'reason_not_sign', label: t('ops:catalog_comp.reject_reason_not_sign') },
      { value: 'reason_blurred', label: t('ops:catalog_comp.reject_reason_blurred') },
      { value: 'reason_duplicate', label: t('ops:catalog_comp.reject_reason_duplicate') },
    ],
    [t]
  )
  const [activeImageTab, setActiveImageTab] = useState<'crop' | 'context'>('crop')
  const [imgLoadError, setImgLoadError] = useState(false)
  const [copiedTargetId, setCopiedTargetId] = useState(false)

  // Action decision form state (Exactly like /escalations)
  const [actionType, setActionType] = useState<ActionType>(() => {
    if (report.status === 'Open') return 'ESCALATE'
    return 'MERGE'
  })

  const [escalateNotes, setEscalateNotes] = useState('')
  const [mergeNotes, setMergeNotes] = useState('')
  const [recaptureNote, setRecaptureNote] = useState('')
  const [rejectReason, setRejectReason] = useState<MissingRejectReasonKey>('reason_not_sign')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [inspectingUser, setInspectingUser] = useState<{
    id: string
    summary?: UserProfileSummary | null
  } | null>(null)

  const [recaptureDetails, setRecaptureDetails] = useState<RecaptureRequestSummary | null>(() => {
    if (report.recaptureRequest) {
      if (report.candidateId) candidateRecaptureCache.set(report.candidateId, report.recaptureRequest)
      return report.recaptureRequest
    }
    if (report.status === 'Incomplete' && report.candidateId && candidateRecaptureCache.has(report.candidateId)) {
      return candidateRecaptureCache.get(report.candidateId)!
    }
    return null
  })

  const [isLoadingRecapture, setIsLoadingRecapture] = useState<boolean>(() => {
    if (report.status !== 'Incomplete' || !report.candidateId) return false
    if (report.recaptureRequest || candidateRecaptureCache.has(report.candidateId)) return false
    return true
  })

  useEffect(() => {
    if (report.recaptureRequest) {
      if (report.candidateId) candidateRecaptureCache.set(report.candidateId, report.recaptureRequest)
      setRecaptureDetails(report.recaptureRequest)
      setIsLoadingRecapture(false)
      return
    }

    if (report.status !== 'Incomplete' || !report.candidateId) {
      setRecaptureDetails(null)
      setIsLoadingRecapture(false)
      return
    }

    const cached = candidateRecaptureCache.get(report.candidateId)
    if (cached) {
      setRecaptureDetails(cached)
      setIsLoadingRecapture(false)
      return
    }

    let active = true
    setIsLoadingRecapture(true)

    catalogService
      .getCandidateRecaptures(report.candidateId)
      .then((res) => {
        if (!active) return
        if (Array.isArray(res) && res.length > 0) {
          const data = normalizeRecaptureRequestSummary(res[0])
          if (data) {
            candidateRecaptureCache.set(report.candidateId!, data)
            setRecaptureDetails(data)
          }
        }
      })
      .catch((err) => {
        console.warn('Could not load candidate recaptures:', err)
      })
      .finally(() => {
        if (active) {
          setIsLoadingRecapture(false)
        }
      })

    return () => {
      active = false
    }
  }, [report.status, report.candidateId, report.recaptureRequest])

  const hasContextFrame = Boolean(report.bestFrameUrl)
  const activeImageUrl =
    activeImageTab === 'context' && report.bestFrameUrl
      ? report.bestFrameUrl
      : report.sampleImageUrl

  const hasValidLocation =
    Number.isFinite(report.lat) &&
    Number.isFinite(report.lng) &&
    (report.lat !== 0 || report.lng !== 0)

  const headerStatusConfig = getHeaderStatusConfig(report.status, t)

  const isResolvedOrClosed =
    report.status === 'Approved' ||
    report.status === 'Rejected' ||
    report.status === 'Merged' ||
    report.status === 'Incomplete'

  const decisionConfig = getDecisionConfig(report.status, t, report.mergedIntoSignTypeId)
  const DecisionIcon = decisionConfig.icon

  const handleConfirmAction = async () => {
    if (actionType === 'MERGE') {
      onOpenMerge(mergeNotes.trim())
      return
    }

    if (actionType === 'ESCALATE') {
      if (!escalateNotes.trim()) return
      setIsSubmitting(true)
      try {
        if (onDirectEscalate) {
          await onDirectEscalate(escalateNotes.trim())
        } else if (onOpenEscalate) {
          onOpenEscalate()
        }
      } finally {
        setIsSubmitting(false)
      }
      return
    }

    if (actionType === 'RECAPTURE') {
      if (!recaptureNote.trim()) return
      setIsSubmitting(true)
      try {
        if (onDirectRecapture) {
          await onDirectRecapture('BLURRY', recaptureNote.trim())
        } else if (onOpenIncomplete) {
          onOpenIncomplete()
        }
      } finally {
        setIsSubmitting(false)
      }
      return
    }

    if (actionType === 'REJECT') {
      setIsSubmitting(true)
      try {
        if (onDirectReject) {
          await onDirectReject(rejectReason)
        } else if (onOpenReject) {
          onOpenReject()
        }
      } finally {
        setIsSubmitting(false)
      }
      return
    }
  }

  let isSubmitDisabled = false
  if (actionType === 'ESCALATE' && !escalateNotes.trim()) isSubmitDisabled = true
  if (actionType === 'RECAPTURE' && !recaptureNote.trim()) isSubmitDisabled = true

  let actionButtonText = t('ops:catalog_comp.btn_confirm_action')
  if (actionType === 'MERGE') actionButtonText = t('ops:catalog_comp.btn_continue')
  else if (actionType === 'ESCALATE') actionButtonText = t('ops:catalog_comp.btn_confirm_escalate')
  else if (actionType === 'RECAPTURE') actionButtonText = t('ops:catalog_comp.btn_send_recapture')
  else if (actionType === 'REJECT') actionButtonText = t('ops:catalog_comp.btn_confirm_reject')

  const confirmActionButton = (
    <button
      type="button"
      onClick={handleConfirmAction}
      disabled={isSubmitting || isSubmitDisabled}
      className={`inline-flex items-center justify-center px-6 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-xs active:scale-98 ${
        isSubmitDisabled || isSubmitting
          ? 'bg-gray-200 dark:bg-white/10 text-gray-400 cursor-not-allowed'
          : actionType === 'REJECT'
            ? 'bg-red-600 hover:bg-red-700 text-white shadow-red-600/20'
            : actionType === 'RECAPTURE'
              ? 'bg-amber-600 hover:bg-amber-700 text-white shadow-amber-600/20'
              : 'bg-[#007b8b] hover:bg-[#006471] dark:bg-[#00c4de] dark:hover:bg-[#00b2c9] text-white dark:text-black shadow-[#007b8b]/20'
      }`}
    >
      {isSubmitting ? (
        <span className="inline-flex items-center gap-1.5">
          <CircleNotch size={14} className="animate-spin" />
          <span>{t('ops:catalog_comp.btn_processing')}</span>
        </span>
      ) : (
        <span>{actionButtonText}</span>
      )}
    </button>
  )

  const cardContent = (
    <div
      className={
        isPage
          ? 'bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl shadow-xs flex flex-col overflow-hidden text-xs text-gray-800 dark:text-gray-200'
          : 'bg-white dark:bg-[#0A171C] border border-gray-200 dark:border-white/15 rounded-2xl shadow-2xl max-w-[980px] w-full max-h-[92vh] flex flex-col overflow-hidden my-auto text-xs text-gray-800 dark:text-gray-200'
      }
      onClick={isPage ? undefined : (e) => e.stopPropagation()}
    >
      {/* Header */}
      <div
        className={
          isPage
            ? 'px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 dark:border-white/10'
            : 'flex items-center justify-between px-5 py-3 border-b border-gray-200 dark:border-white/10 bg-gray-50/60 dark:bg-white/[0.02] shrink-0'
        }
      >
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          {isPage && (
            <button
              type="button"
              onClick={onClose}
              className="px-2.5 py-1 rounded-lg border border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 text-xs font-bold text-gray-700 dark:text-gray-300 transition-colors cursor-pointer"
            >
              ← {t('ops:catalog_comp.btn_back')}
            </button>
          )}
          <span className={isPage ? 'text-base sm:text-lg font-extrabold text-gray-900 dark:text-white' : 'font-semibold text-gray-900 dark:text-white'}>
            {t('ops:catalog_comp.catalog_proposal_title')}
          </span>
          <span className="text-gray-300 dark:text-gray-600">•</span>
          <span className={`font-medium ${headerStatusConfig.textColor}`}>
            {headerStatusConfig.label}
          </span>
        </div>

        {!isPage && (
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0 ml-2"
            title={t('ops:catalog_comp.btn_close')}
          >
            <X size={18} weight="bold" />
          </button>
        )}
      </div>

          {/* ─── MODAL BODY ───────────────────────────────────────────── */}
          <div className="p-4 sm:p-6 overflow-y-auto text-xs sm:text-sm flex-1">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              {/* ─── LEFT COLUMN: EVIDENCE PHOTO + MINI MAP (5 cols) ───── */}
              <div className="md:col-span-5 flex flex-col gap-2.5 md:sticky md:top-0">
                {/* 1. Evidence Photo Container */}
                <div className="relative aspect-4/3 rounded-xl overflow-hidden border border-gray-200 dark:border-white/10 bg-gray-900 group shadow-2xs flex items-center justify-center shrink-0">
                  {!imgLoadError && activeImageUrl ? (
                    <img
                      src={activeImageUrl}
                      alt={report.tempLabel}
                      onError={() => setImgLoadError(true)}
                      className="w-full h-full object-contain sm:object-cover transition-transform duration-200 group-hover:scale-102"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-gray-400 space-y-1">
                      <ImageIcon size={32} weight="light" className="opacity-50" />
                      <p className="text-xs text-gray-400">{t('ops:catalog_comp.no_image_available')}</p>
                    </div>
                  )}

                  {/* Floating View Switcher Inside Image Container */}
                  {hasContextFrame && (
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
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${activeImageTab === 'crop'
                            ? 'bg-[#007b8b] text-white dark:bg-[#00c4de] dark:text-black shadow-xs'
                            : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100 dark:text-gray-300 dark:hover:text-white dark:hover:bg-white/10'
                          }`}
                      >
                        {t('ops:catalog_comp.tab_cropped_image')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveImageTab('context')
                          setImgLoadError(false)
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${activeImageTab === 'context'
                            ? 'bg-[#007b8b] text-white dark:bg-[#00c4de] dark:text-black shadow-xs'
                            : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100 dark:text-gray-300 dark:hover:text-white dark:hover:bg-white/10'
                          }`}
                      >
                        {t('ops:catalog_comp.tab_context_image')}
                      </button>
                    </div>
                  )}

                  {/* External link to full image */}
                  {activeImageUrl && !imgLoadError && (
                    <a
                      href={activeImageUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-black/75 hover:bg-black/90 backdrop-blur-xs text-white text-[10px] font-mono transition-colors"
                      title={t('ops:catalog_comp.open_original_image_title')}
                    >
                      <ArrowSquareOut size={12} />
                      <span>{t('ops:catalog_comp.original_image_label')}</span>
                    </a>
                  )}
                </div>

                {/* 2. Mini Map or Fallback */}
                {hasValidLocation ? (
                  <SignMiniMap
                    lat={report.lat}
                    lng={report.lng}
                    title={report.tempLabel}
                    heightClassName="h-[160px] sm:h-[180px]"
                  />
                ) : (
                  <div className="h-[130px] flex flex-col items-center justify-center p-3 rounded-xl border border-dashed border-gray-200 dark:border-white/10 text-center text-gray-400 text-xs">
                    <MapPin size={16} className="mx-auto mb-1 opacity-50" />
                    <span>{t('ops:catalog_comp.no_gps_coordinates')}</span>
                  </div>
                )}
              </div>

              {/* ─── RIGHT COLUMN: SPECS & DECISION (7 cols) ─────────────── */}
              <div className="md:col-span-7 flex flex-col gap-4">
                {/* Proposed Sign Title */}
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white leading-tight">
                    {report.tempLabel}
                  </h3>
                </div>

                {/* Key-Value Specs Card (Clean, neutral layout) */}
                <div className="rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02] divide-y divide-gray-200/60 dark:divide-white/5 text-xs">
                  {/* Target ID */}
                  {report.id && (
                    <div className="flex items-center justify-between py-2.5 px-3.5 text-gray-500 dark:text-gray-400 text-[11px] font-mono">
                      <span className="flex items-center gap-1.5 text-gray-500 dark:text-gray-400 shrink-0">
                        <Tag size={12} className="text-gray-400 shrink-0" />
                        <span>{t('ops:catalog_comp.target_id_label')}</span>
                      </span>
                      <div className="flex items-center gap-1.5 min-w-0 font-mono">
                        <span className="text-gray-700 dark:text-gray-300 select-all truncate">
                          #{report.id}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(report.id)
                            setCopiedTargetId(true)
                            setTimeout(() => setCopiedTargetId(false), 2000)
                          }}
                          className="p-0.5 rounded text-gray-400 hover:text-gray-700 dark:hover:text-white cursor-pointer shrink-0 transition-colors"
                          title={t('ops:catalog_comp.copy_target_uuid_title')}
                        >
                          {copiedTargetId ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* GPS Coordinates */}
                  <div className="flex items-center justify-between py-2.5 px-3.5 text-gray-500 dark:text-gray-400 text-[11px] font-mono">
                    <span className="flex items-center gap-1.5 text-gray-500 dark:text-gray-400 shrink-0">
                      <MapPin size={12} className="text-gray-400 shrink-0" />
                      <span>{t('ops:catalog_comp.location_label')}</span>
                    </span>
                    <span className="text-gray-700 dark:text-gray-300 select-all truncate">
                      {hasValidLocation
                        ? `${report.lat!.toFixed(5)}, ${report.lng!.toFixed(5)}`
                        : '—'}
                    </span>
                  </div>

                  {/* Reporter & Submitted Date */}
                  <div className="flex items-center justify-between py-2.5 px-3.5 text-gray-500 dark:text-gray-400 text-[11px] font-mono">
                    <div className="flex items-center gap-1 min-w-0">
                      <User size={12} className="text-gray-400 shrink-0" />
                      {report.reporterId ? (
                        <UserIdentityButton
                          userId={report.reporterId}
                          initialUser={report.reporter}
                          prefix={t('ops:catalog_comp.reporter_prefix')}
                          isEn={i18n.language?.startsWith('en')}
                          onOpenProfile={(id, summary) => setInspectingUser({ id, summary })}
                        />
                      ) : (
                        <span className="truncate">
                          <span>{t('ops:catalog_comp.reporter_colon_label')}</span>{' '}
                          <span className="text-gray-700 dark:text-gray-200">
                            {report.reportedBy || t('ops:catalog_comp.system_reporter')}
                          </span>
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0 ml-2">
                      <CalendarBlank size={12} />
                      <span>{formatDate(report.createdAt || report.reportedAt)}</span>
                    </div>
                  </div>

                  {/* Staff Reviewer */}
                  {report.reviewedBy && (
                    <div className="flex items-center justify-between py-2.5 px-3.5 text-gray-500 dark:text-gray-400 text-[11px] font-mono">
                      <div className="flex items-center gap-1 min-w-0">
                        <User size={12} className="text-[#007b8b] dark:text-[#00c4de] shrink-0" />
                        <UserIdentityButton
                          userId={report.reviewedBy}
                          initialUser={report.reviewer}
                          prefix={t('ops:catalog_comp.staff_prefix')}
                          isEn={i18n.language?.startsWith('en')}
                          onOpenProfile={(id, summary) => setInspectingUser({ id, summary })}
                        />
                      </div>
                      <div className="flex items-center gap-1 shrink-0 ml-2">
                        <Clock size={12} />
                        <span>{formatDate(report.updatedAt)}</span>
                      </div>
                    </div>
                  )}

                  {/* Assigned Surveyor / Recapture Request */}
                  {(recaptureDetails || (report.status === 'Incomplete' && isLoadingRecapture) || (report as any)?.assignedSurveyor) && (
                    <div className="flex items-center justify-between py-2.5 px-3.5 text-gray-500 dark:text-gray-400 text-[11px] font-mono">
                      <div className="flex items-center gap-1 min-w-0">
                        <Camera size={12} className="text-amber-600 dark:text-amber-400 shrink-0" />
                        {(recaptureDetails?.surveyorId || recaptureDetails?.assignedSurveyor?.id || (report as any)?.assignedSurveyor?.id) ? (
                          <UserIdentityButton
                            userId={recaptureDetails?.surveyorId || recaptureDetails?.assignedSurveyor?.id || (report as any)?.assignedSurveyor?.id}
                            initialUser={recaptureDetails?.assignedSurveyor || (report as any)?.assignedSurveyor}
                            prefix={t('ops:catalog_comp.surveyor_prefix')}
                            isEn={i18n.language?.startsWith('en')}
                            onOpenProfile={(id, summary) => setInspectingUser({ id, summary })}
                          />
                        ) : (
                          <span className="truncate">
                            <span>{t('ops:catalog_comp.surveyor_colon_label')}</span>{' '}
                            <span className="text-amber-700 dark:text-amber-400">
                              {t('ops:catalog_comp.surveyor_assigning')}
                            </span>
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0 ml-2">
                        <span
                          className={`text-[10px] font-semibold ${
                            recaptureDetails?.completedAt
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {recaptureDetails?.completedAt
                            ? t('ops:catalog_comp.recapture_done')
                            : t('ops:catalog_comp.recapture_pending')}
                        </span>
                        {recaptureDetails?.completedAt && (
                          <>
                            <span>•</span>
                            <span>{formatDate(recaptureDetails.completedAt)}</span>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Description & Staff Notes - Symmetrical, clean presentation */}
                {(report.reporterNote || (report.staffNotes && !isResolvedOrClosed)) && (
                  <div className="space-y-3.5">
                    {report.reporterNote && (
                      <div>
                        <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 flex items-center gap-1.5 mb-1.5">
                          <ChatText size={13} className="text-gray-400 shrink-0" />
                          <span>{t('ops:catalog_comp.reporter_note_label')}</span>
                        </span>
                        <div className="px-3.5 py-2.5 rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/70 dark:bg-white/[0.02] text-gray-800 dark:text-gray-200 text-xs leading-relaxed">
                          {report.reporterNote}
                        </div>
                      </div>
                    )}

                    {report.staffNotes && !isResolvedOrClosed && (
                      <div>
                        <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 flex items-center gap-1.5 mb-1.5">
                          <ChatText size={13} className="text-gray-400 shrink-0" />
                          <span>{t('ops:catalog_comp.staff_note_label')}</span>
                        </span>
                        <div className="px-3.5 py-2.5 rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/70 dark:bg-white/[0.02] text-gray-800 dark:text-gray-200 text-xs leading-relaxed">
                          {report.staffNotes}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Adjudication / Action Decision Form (Open reports handled by Staff) */}
                {report.status === 'Open' && (
                  <div className="p-3.5 sm:p-4 rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02] space-y-3">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-gray-900 dark:text-white">
                      <ShieldCheck size={15} weight="bold" className="text-[#007b8b] dark:text-[#00c4de]" />
                      <span>{t('ops:catalog_comp.decision_section_title')}</span>
                    </div>

                    {/* Action Choice Pills (Clean, simple, text-only, exactly like /escalations) */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setActionType('MERGE')}
                        className={`py-2 px-2 rounded-lg border text-[11px] sm:text-xs font-bold transition-all cursor-pointer text-center whitespace-nowrap ${actionType === 'MERGE'
                            ? 'bg-[#007b8b] text-white border-[#007b8b] dark:bg-[#00c4de] dark:text-black dark:border-[#00c4de] shadow-xs'
                            : 'bg-white dark:bg-black/30 border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5'
                          }`}
                      >
                        {t('ops:catalog_comp.action_merge_catalog')}
                      </button>

                      {report.status === 'Open' && (
                        <button
                          type="button"
                          onClick={() => setActionType('ESCALATE')}
                          className={`py-2 px-2 rounded-lg border text-[11px] sm:text-xs font-bold transition-all cursor-pointer text-center whitespace-nowrap ${actionType === 'ESCALATE'
                              ? 'bg-[#007b8b] text-white border-[#007b8b] dark:bg-[#00c4de] dark:text-black dark:border-[#00c4de] shadow-xs'
                              : 'bg-white dark:bg-black/30 border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5'
                            }`}
                        >
                          {t('ops:catalog_comp.action_escalate_admin')}
                        </button>
                      )}

                      {onOpenIncomplete && (
                        <button
                          type="button"
                          onClick={() => setActionType('RECAPTURE')}
                          className={`py-2 px-2 rounded-lg border text-[11px] sm:text-xs font-bold transition-all cursor-pointer text-center whitespace-nowrap ${actionType === 'RECAPTURE'
                              ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                              : 'bg-white dark:bg-black/30 border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5'
                            }`}
                        >
                          {t('ops:catalog_comp.action_request_recapture')}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setActionType('REJECT')}
                        className={`py-2 px-2 rounded-lg border text-[11px] sm:text-xs font-bold transition-all cursor-pointer text-center whitespace-nowrap ${actionType === 'REJECT'
                            ? 'bg-red-600 text-white border-red-600 shadow-xs'
                            : 'bg-white dark:bg-black/30 border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5'
                          }`}
                      >
                        {t('ops:catalog_comp.action_reject')}
                      </button>
                    </div>

                    {/* Contextual Notes / Action Form Inputs */}
                    {actionType === 'MERGE' && (
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 block">
                          {t('ops:catalog_comp.note_colon_label')}
                        </label>
                        <textarea
                          rows={2}
                          value={mergeNotes}
                          onChange={(e) => setMergeNotes(e.target.value)}
                          placeholder={t('ops:catalog_comp.merge_note_placeholder')}
                          className="w-full p-2 rounded-lg border border-gray-300 dark:border-white/15 bg-white dark:bg-black/50 text-gray-900 dark:text-white placeholder:text-gray-400 outline-none focus:border-[#007b8b] dark:focus:border-[#00c4de] focus:ring-1 focus:ring-[#007b8b]/20 text-xs resize-none"
                        />
                      </div>
                    )}

                    {actionType === 'ESCALATE' && (
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 block">
                          {t('ops:catalog_comp.escalate_note_colon_label')} <span className="text-red-500">*</span>
                        </label>
                        <textarea
                          rows={2}
                          value={escalateNotes}
                          onChange={(e) => setEscalateNotes(e.target.value)}
                          placeholder={t('ops:catalog_comp.escalate_inspection_placeholder')}
                          className="w-full p-2 rounded-lg border border-gray-300 dark:border-white/15 bg-white dark:bg-black/50 text-gray-900 dark:text-white placeholder:text-gray-400 outline-none focus:border-[#007b8b] dark:focus:border-[#00c4de] focus:ring-1 focus:ring-[#007b8b]/20 text-xs resize-none"
                        />
                      </div>
                    )}

                    {actionType === 'RECAPTURE' && (
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 block">
                          {t('ops:catalog_comp.note_colon_label')} <span className="text-red-500">*</span>
                        </label>
                        <textarea
                          rows={2}
                          value={recaptureNote}
                          onChange={(e) => setRecaptureNote(e.target.value)}
                          placeholder={t('ops:catalog_comp.note_placeholder')}
                          className="w-full p-2 rounded-lg border border-gray-300 dark:border-white/15 bg-white dark:bg-black/50 text-gray-900 dark:text-white placeholder:text-gray-400 outline-none focus:border-[#007b8b] dark:focus:border-[#00c4de] focus:ring-1 focus:ring-[#007b8b]/20 text-xs resize-none"
                        />
                      </div>
                    )}

                    {actionType === 'REJECT' && (
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 block">
                          {t('ops:catalog_comp.reject_reason_label')}
                        </label>
                        <CustomSelect
                          value={rejectReason}
                          onChange={(val) => setRejectReason(val as MissingRejectReasonKey)}
                          options={rejectReasonOptions}
                          size="sm"
                          direction="down"
                          portal={true}
                          className="w-full"
                          buttonClassName="w-full bg-white dark:bg-black/40 border-gray-300 dark:border-white/15 text-xs py-2"
                        />
                      </div>
                    )}

                    {isPage && (
                      <div className="flex justify-end pt-2 border-t border-gray-200/70 dark:border-white/10">
                        {confirmActionButton}
                      </div>
                    )}
                  </div>
                )}

                {/* Resolved / Closed State View */}
                {isResolvedOrClosed && (
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <DecisionIcon size={14} weight="fill" className={`${decisionConfig.iconClass} shrink-0`} />
                        <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">
                          {t('ops:catalog_comp.processing_result_label')}
                        </span>
                        <span className={`text-[11px] font-bold ${decisionConfig.badgeClass}`}>
                          {decisionConfig.label}
                        </span>
                      </div>
                      {(report.status === 'Incomplete'
                        ? recaptureDetails?.createdAt
                        : (report.resolvedAt || report.updatedAt)) && (
                          <span className="font-mono text-[11px] text-gray-500 dark:text-gray-400 shrink-0">
                            {formatDate(
                              report.status === 'Incomplete'
                                ? recaptureDetails?.createdAt
                                : (report.resolvedAt || report.updatedAt)
                            )}
                          </span>
                        )}
                    </div>

                    <div className="px-3.5 py-2.5 rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/70 dark:bg-white/[0.02] text-gray-800 dark:text-gray-200 text-xs leading-relaxed">
                      {report.status === 'Incomplete' && isLoadingRecapture ? (
                        <div className="py-0.5 animate-pulse">
                          <div className="h-3.5 bg-gray-200 dark:bg-white/10 rounded w-2/3" />
                        </div>
                      ) : (
                        <p className="leading-relaxed">
                          {(report.status === 'Incomplete' ? recaptureDetails?.note : null) ||
                            report.staffNotes ||
                            decisionConfig.defaultNote}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Footer */}
          {!isPage && (
            <div className="px-5 py-3 border-t border-gray-200 dark:border-white/10 bg-gray-50/80 dark:bg-white/[0.02] flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 text-xs font-bold rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-white/10 dark:hover:bg-white/15 text-gray-700 dark:text-gray-200 transition-colors cursor-pointer"
              >
                {t('ops:catalog_comp.btn_cancel')}
              </button>

              {report.status === 'Open' && confirmActionButton}
            </div>
          )}
        </div>
  )

  return (
    <>
      {isPage ? (
        cardContent
      ) : (
        <ModalPortal>
          <div
            className={`fixed inset-0 z-[100] ${isHidden ? 'hidden' : 'flex'} items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs overflow-y-auto`}
            onClick={onClose}
          >
            {cardContent}
          </div>
        </ModalPortal>
      )}

      <UserProfileDetailModal
        userId={inspectingUser?.id || null}
        initialSummary={inspectingUser?.summary}
        isEn={i18n.language?.startsWith('en')}
        onClose={() => setInspectingUser(null)}
      />
    </>
  )
}
export default MissingSignInspectionModal
