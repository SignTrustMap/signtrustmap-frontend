import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useToast } from '@/context/ToastContext'
import { extractApiErrorMessage } from '@/api/client'
import {
  UserIdentityButton,
  UserProfileDetailModal,
  useResolvedUserProfile,
} from '@/components/common/UserProfileDetailModal'
import { SignMiniMap } from '@/features/catalog/components/SignMiniMap'
import { resolveImageUrl } from '@/features/map/utils/signUrlHelpers'
import type { UserProfileSummary } from '@/api/services/user.service'
import { normalizeRecaptureRequestSummary } from '@/api/services/catalog.service'
import {
  CircleNotch,
  Copy,
  Clock,
  User,
  ShieldCheck,
  Camera,
  Check,
  ArrowSquareOut,
  MapPin,
  Image as ImageIcon,
  CalendarBlank,
  ChatText,
  Hash,
  Tag,
} from '@phosphor-icons/react'
import {
  escalationService,
  type ModerationCaseItem,
  type BanTargetRole,
} from '@/api/services/escalation.service'
import { CatalogProposalStepView } from './components'
import { TaskHistoryTimelineModal } from '@/features/audit/components/TaskHistoryTimelineModal'
import {
  formatDate,
  extractCoordinatesFromAny,
  getDecisionConfig,
  getCaseType,
  getStatus,
} from './escalationHelpers'

export const ESCALATIONS_RETURN_STORAGE_KEY = 'stm_ops_escalations_return'

function getSavedReturnUrl(stateBackTo?: string): string {
  if (stateBackTo && stateBackTo.startsWith('/escalations')) return stateBackTo
  try {
    const saved = sessionStorage.getItem(ESCALATIONS_RETURN_STORAGE_KEY)
    if (saved && saved.startsWith('/escalations')) return saved
  } catch {
    // Ignore storage errors
  }
  return '/escalations'
}

export default function AdminEscalationDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const { i18n } = useTranslation('ops')
  const { success, warning, error } = useToast()
  const isEn = i18n.language?.startsWith('en')

  const stateObj = location.state as { item?: ModerationCaseItem; backTo?: string } | null
  const backUrl = getSavedReturnUrl(stateObj?.backTo)

  const [selectedCase, setSelectedCase] = useState<ModerationCaseItem | null>(stateObj?.item ?? null)
  const [detailedCase, setDetailedCase] = useState<ModerationCaseItem | null>(stateObj?.item ?? null)
  const [targetData, setTargetData] = useState<any | null>(null)
  const [isLoadingDetail, setIsLoadingDetail] = useState<boolean>(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [copiedTargetId, setCopiedTargetId] = useState(false)
  const [copiedCaseId, setCopiedCaseId] = useState(false)
  const [activeImageTab, setActiveImageTab] = useState<'crop' | 'frame'>('crop')
  const [imgLoadError, setImgLoadError] = useState(false)

  // Verdict Form
  const [actionType, setActionType] = useState<string>('RESOLVE')
  const [banTarget, setBanTarget] = useState<BanTargetRole>('REVIEWER')
  const [decisionNotes, setDecisionNotes] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [modalStep, setModalStep] = useState<'DETAIL' | 'CATALOG_PROPOSAL'>('DETAIL')
  const [inspectingUser, setInspectingUser] = useState<{
    id: string
    summary?: UserProfileSummary | null
  } | null>(null)
  const [timelineTaskId, setTimelineTaskId] = useState<string | null>(null)

  const handleOpenUserProfile = useCallback(
    (userId: string, summary?: UserProfileSummary | null) => {
      setInspectingUser({ id: userId, summary })
    },
    []
  )

  const loadDetail = useCallback(async () => {
    if (!id) {
      setLoadError(isEn ? 'Case ID not found' : 'Không tìm thấy mã ca')
      setIsLoadingDetail(false)
      return
    }

    setIsLoadingDetail(true)
    setLoadError(null)
    setTargetData(null)
    setDecisionNotes('')
    setActionType('RESOLVE')
    setBanTarget('REVIEWER')
    setCopiedTargetId(false)
    setCopiedCaseId(false)
    setActiveImageTab('crop')
    setImgLoadError(false)
    setModalStep('DETAIL')

    try {
      const detailRes = await escalationService.getCaseById(id)
      const activeDetail = detailRes || stateObj?.item || null
      if (!activeDetail) {
        throw new Error(isEn ? 'Escalation case not found' : 'Không tìm thấy ca chuyển tiếp')
      }

      setSelectedCase(activeDetail)
      setDetailedCase(activeDetail)

      const tType = activeDetail.targetEntityType || activeDetail.target_entity_type
      const tId = activeDetail.targetEntityId || activeDetail.target_entity_id
      const cType = activeDetail.caseType || activeDetail.case_type

      if (tId) {
        try {
          const loadedTarget = await escalationService.getTargetEntity(tType, tId, cType)
          if (loadedTarget) {
            setTargetData(loadedTarget)
          }
        } catch (targetErr) {
          console.warn('Error loading target entity:', targetErr)
        }
      }
    } catch (err: any) {
      if (!stateObj?.item) {
        setLoadError(
          err?.message || (isEn ? 'Could not load escalation case' : 'Không thể tải hồ sơ ca chuyển tiếp')
        )
      }
    } finally {
      setIsLoadingDetail(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isEn])

  useEffect(() => {
    loadDetail()
  }, [loadDetail])

  // Target entity visual & contextual extraction
  const targetTypeStr = (selectedCase?.targetEntityType || selectedCase?.target_entity_type || '').toLowerCase()
  const caseTypeStr = (selectedCase?.caseType || selectedCase?.case_type || '').toUpperCase()
  const isCandidate = targetTypeStr === 'candidate'
  const isRevalidation = targetTypeStr.includes('reval')
  const isMissingReport =
    targetTypeStr.includes('report') ||
    targetTypeStr.includes('missing') ||
    caseTypeStr === 'CATALOG_PROPOSAL'
  const rawReport = targetData?.data || targetData
  const reportRawStatus = isMissingReport
    ? String(rawReport?.rawStatus || rawReport?.status || '').toUpperCase()
    : ''
  const reportMergedSignTypeId: number | undefined =
    rawReport?.mergedIntoSignTypeId ?? undefined
  const isReportAlreadyFinalized =
    isMissingReport && ['APPROVED', 'MERGED', 'REJECTED'].includes(reportRawStatus)
  const isReportIncomplete = isMissingReport && reportRawStatus === 'INCOMPLETE'

  let cropUrl: string | null = null
  let frameUrl: string | null = null
  let signName: string | null = null
  let lat: number | null = null
  let lng: number | null = null
  let description: string | null = null
  let reporterId: string | null = null
  let reporterSummary: UserProfileSummary | null = null
  let reviewedBy: string | null = null
  let reviewerSummary: UserProfileSummary | null = null
  let targetEntityId: string | null = selectedCase?.targetEntityId || selectedCase?.target_entity_id || null

  const isCaseResolved = selectedCase?.status === 'RESOLVED' || selectedCase?.status === 'DISMISSED'

  const activeCase = detailedCase && detailedCase.id === selectedCase?.id ? detailedCase : selectedCase
  const caseActions = activeCase?.actions || selectedCase?.actions || []

  const escalateAction = caseActions.find((a) => {
    const act = (a.actionType || (a as any).action_type || '').toUpperCase()
    return act.includes('ESCALAT')
  })

  const resolutionAction = [...caseActions].reverse().find((a) => {
    const act = (a.actionType || (a as any).action_type || '').toUpperCase()
    return !act.includes('ESCALAT') && act !== 'CREATE'
  })

  const latestAction = resolutionAction || (caseActions.length > 0 ? caseActions[caseActions.length - 1] : null)
  const decisionActionType = latestAction?.actionType || (selectedCase?.status === 'DISMISSED' ? 'DISMISS' : 'RESOLVE')
  const decisionConfig = getDecisionConfig(decisionActionType, selectedCase?.status)
  const DecisionIcon = decisionConfig.icon

  const adminResolutionNote =
    resolutionAction?.note || latestAction?.note || selectedCase?.resolutionNote || selectedCase?.resolution_note || null

  let rawStaffNote: string | null = null

  if (targetData) {
    const raw = targetData.data || targetData

    if (isMissingReport) {
      const cand = raw.candidate || raw
      if (cand) {
        cropUrl = resolveImageUrl(cand.signCropUrl || raw.sampleImageUrl)
        frameUrl = resolveImageUrl(cand.bestFrameUrl || raw.bestFrameUrl)
      }
      signName = raw.proposedName || raw.tempLabel || cand?.predictedSignType?.nameVi || cand?.predictedSignType?.nameEn
      description =
        raw.description ||
        raw.reporterNote ||
        raw.reporter_note ||
        raw.note ||
        raw.regulationNotes ||
        raw.fieldNotes ||
        raw.submission?.note ||
        cand?.submission?.note ||
        null
      rawStaffNote = raw.staffNotes || null
      const rawRep = raw.reporterId || raw.reporter_id || raw.reportedBy || raw.reported_by || null
      reporterId = typeof rawRep === 'string' ? rawRep : (rawRep?.id ? String(rawRep.id) : null)
      reporterSummary = (typeof raw.reporter === 'object' && raw.reporter)
        ? raw.reporter
        : (typeof rawRep === 'object' && rawRep ? rawRep : null)
      const rawRev = raw.reviewedBy || raw.reviewed_by || selectedCase?.assignedStaffId || selectedCase?.assigned_staff_id || null
      reviewedBy = typeof rawRev === 'string' ? rawRev : (rawRev?.id ? String(rawRev.id) : null)
      reviewerSummary = (typeof raw.reviewer === 'object' && raw.reviewer)
        ? raw.reviewer
        : (typeof rawRev === 'object' && rawRev ? rawRev : null)
      if (raw.id) targetEntityId = raw.id
    } else if (isCandidate) {
      const cand = raw.candidate || raw
      cropUrl = resolveImageUrl(cand.signCropUrl)
      frameUrl = resolveImageUrl(cand.bestFrameUrl)
      reporterId =
        raw.submission?.surveyor_id ||
        raw.submission?.surveyorId ||
        cand?.submission?.surveyor_id ||
        cand?.submission?.surveyorId ||
        cand?.surveyorId ||
        cand?.surveyor_id ||
        null
      const candSurv = raw.submission?.surveyor || cand?.surveyor
      if (candSurv) {
        reporterSummary = candSurv
      } else if (cand?.surveyorName || cand?.surveyor_name || raw.submission?.surveyor_name) {
        reporterSummary = {
          id: reporterId || undefined,
          fullName: cand?.surveyorName || cand?.surveyor_name || raw.submission?.surveyor_name,
          email: cand?.surveyorEmail || raw.submission?.surveyor_email || null,
        }
      }
      if (cand.predictedSignType) {
        signName = isEn
          ? cand.predictedSignType.nameEn || cand.predictedSignType.name_en || cand.predictedSignType.nameVi || cand.predictedSignType.name_vi
          : cand.predictedSignType.nameVi || cand.predictedSignType.name_vi || cand.predictedSignType.nameEn || cand.predictedSignType.name_en
      }
      description =
        raw.description ||
        raw.reporterNote ||
        raw.reporter_note ||
        raw.note ||
        raw.regulationNotes ||
        raw.fieldNotes ||
        raw.submission?.note ||
        cand?.submission?.note ||
        null
    } else if (isRevalidation) {
      const ev = raw.evidences?.[0]
      cropUrl = resolveImageUrl(ev?.media_url || ev?.mediaUrl)
      reporterId = ev?.userId || ev?.user_id || ev?.surveyorId || ev?.surveyor_id || raw.surveyorId || null
      const revSurv = ev?.surveyor || raw.surveyor
      if (revSurv) {
        reporterSummary = revSurv
      } else if (ev?.surveyorName || ev?.surveyor_name || raw.surveyorName) {
        reporterSummary = {
          id: reporterId || undefined,
          fullName: ev?.surveyorName || ev?.surveyor_name || raw.surveyorName,
          email: ev?.surveyorEmail || null,
        }
      }
      if (raw.name_en || raw.name_vi) {
        signName = isEn
          ? raw.name_en || raw.name_vi
          : raw.name_vi || raw.name_en
      }
    }
  }

  const rawTargetObj = targetData?.data || targetData || {}
  const candTargetObj = rawTargetObj?.candidate

  const resolvedCoords =
    extractCoordinatesFromAny(candTargetObj) ||
    extractCoordinatesFromAny(rawTargetObj) ||
    extractCoordinatesFromAny(rawTargetObj?.locationContext) ||
    extractCoordinatesFromAny(candTargetObj?.locationContext) ||
    extractCoordinatesFromAny(rawTargetObj?.submission) ||
    extractCoordinatesFromAny(candTargetObj?.submission) ||
    extractCoordinatesFromAny(rawTargetObj?.evidences?.[0]) ||
    extractCoordinatesFromAny(detailedCase) ||
    extractCoordinatesFromAny(selectedCase)

  if (resolvedCoords) {
    lat = resolvedCoords.lat
    lng = resolvedCoords.lng
  }

  const historyTaskId: string | null =
    isCandidate || isRevalidation
      ? targetEntityId
      : rawTargetObj?.candidateId || rawTargetObj?.candidate?.id || null

  let effectiveStaffNotes: string | null = null
  if (escalateAction?.note) {
    effectiveStaffNotes = escalateAction.note
  } else if (rawStaffNote) {
    if (isCaseResolved && adminResolutionNote && rawStaffNote.trim() === adminResolutionNote.trim()) {
      effectiveStaffNotes = null
    } else {
      effectiveStaffNotes = rawStaffNote
    }
  } else if (!isCaseResolved) {
    effectiveStaffNotes = selectedCase?.resolutionNote || selectedCase?.resolution_note || null
  }

  const staffReviewerId =
    escalateAction?.performedBy ||
    selectedCase?.assignedStaffId ||
    selectedCase?.assigned_staff_id ||
    (!isCaseResolved ? reviewedBy : null)

  const staffReviewedAt =
    escalateAction?.performedAt ||
    selectedCase?.createdAt ||
    selectedCase?.created_at ||
    targetData?.updatedAt

  const staffSummary: UserProfileSummary | null =
    (reviewerSummary && (!staffReviewerId || reviewerSummary.id === staffReviewerId)
      ? reviewerSummary
      : null) ||
    (activeCase?.assignedStaff && (!staffReviewerId || activeCase.assignedStaff.id === staffReviewerId)
      ? activeCase.assignedStaff
      : null)

  const recaptureRequest = normalizeRecaptureRequestSummary(
    rawReport?.recaptureRequest || activeCase?.recaptureRequest || null
  )

  const surveyorUserId = (typeof recaptureRequest?.surveyorId === 'string' ? recaptureRequest.surveyorId : (recaptureRequest?.surveyorId as any)?.id) || (activeCase as any)?.involvedUsers?.surveyor?.id || (targetData as any)?.candidate?.submission?.surveyorId || null
  const reviewerUserId = (typeof reporterId === 'string' ? reporterId : (reporterId as any)?.id) || (activeCase as any)?.involvedUsers?.reviewer?.id || null
  const staffUserId = (typeof reviewedBy === 'string' ? reviewedBy : (reviewedBy as any)?.id) || (typeof staffReviewerId === 'string' ? staffReviewerId : (staffReviewerId as any)?.id) || (activeCase as any)?.involvedUsers?.staff?.id || null

  const surveyorInitial = recaptureRequest?.assignedSurveyor || (activeCase as any)?.involvedUsers?.surveyor || null
  const reviewerInitial = reporterSummary || (activeCase as any)?.involvedUsers?.reviewer || null
  const staffInitial = staffSummary || (activeCase as any)?.involvedUsers?.staff || null

  const { profile: surveyorProfile, displayName: resolvedSurveyorName } = useResolvedUserProfile(
    surveyorUserId,
    surveyorInitial
  )
  const { profile: reviewerProfile, displayName: resolvedReporterName } = useResolvedUserProfile(
    reviewerUserId,
    reviewerInitial
  )
  const { profile: staffProfile, displayName: resolvedStaffName } = useResolvedUserProfile(
    staffUserId,
    staffInitial
  )

  useEffect(() => {
    if (actionType === 'BAN_USER') {
      const availableKeys: BanTargetRole[] = []
      if (surveyorUserId) availableKeys.push('SURVEYOR')
      if (reviewerUserId) availableKeys.push('REVIEWER')
      if (staffUserId) availableKeys.push('STAFF')
      if (availableKeys.length > 0 && !availableKeys.includes(banTarget)) {
        setBanTarget(availableKeys[0])
      }
    }
  }, [actionType, surveyorUserId, reviewerUserId, staffUserId, banTarget])

  const handleResolveSubmit = async () => {
    if (!selectedCase) return

    const cType = (selectedCase.caseType || selectedCase.case_type || '').toUpperCase()
    const tType = (selectedCase.targetEntityType || selectedCase.target_entity_type || '').toLowerCase()
    const isCatProposal = cType === 'CATALOG_PROPOSAL' || tType.includes('report') || tType.includes('missing')
    const reportId = targetEntityId || selectedCase.targetEntityId || selectedCase.target_entity_id || (targetData && targetData.id)

    if (isCatProposal && isReportAlreadyFinalized) {
      const syncNote =
        decisionNotes.trim() ||
        rawStaffNote ||
        (isEn
          ? `Synced escalation case with finalized report (${reportRawStatus}).`
          : `Đồng bộ đóng ca theo báo cáo đã xử lý (${reportRawStatus}).`)
      setIsSubmitting(true)
      try {
        await escalationService.resolveCase(selectedCase.id, {
          resolutionNote: syncNote,
          actionType:
            reportRawStatus === 'MERGED'
              ? 'MERGED'
              : reportRawStatus === 'REJECTED'
                ? 'DISMISS'
                : 'APPROVED',
          targetSignTypeId: reportMergedSignTypeId,
          reportId: reportId || undefined,
        })
        success(
          isEn
            ? `Case #${selectedCase.id.slice(0, 8)} synced and closed!`
            : `Đã đồng bộ và đóng ca #${selectedCase.id.slice(0, 8)}!`
        )
        window.dispatchEvent(new CustomEvent('stm:refresh-badges'))
        navigate(backUrl)
      } catch (err: any) {
        const msg = extractApiErrorMessage(err)
        console.error('Failed to sync escalation case:', msg || err)
        error(msg || (isEn ? 'Failed to sync escalation case' : 'Không thể đồng bộ đóng ca trên máy chủ'))
      } finally {
        setIsSubmitting(false)
      }
      return
    }

    if (isCatProposal && isReportIncomplete) {
      warning(
        isEn
          ? 'This report is awaiting field recapture and cannot be adjudicated yet.'
          : 'Báo cáo này đang chờ Surveyor chụp lại ảnh (INCOMPLETE), chưa thể xử lý.'
      )
      return
    }

    if (!decisionNotes.trim()) {
      warning(isEn ? 'Please provide notes!' : 'Vui lòng nhập ghi chú xử lý!')
      return
    }

    if (actionType === 'RESOLVE' && isCatProposal) {
      setModalStep('CATALOG_PROPOSAL')
      return
    }

    setIsSubmitting(true)
    try {
      if (isCatProposal && reportId) {
        let mappedAction: 'REJECT' | 'REQUEST_RECAPTURE' | 'BAN_USER'
        if (actionType === 'DISMISS') mappedAction = 'REJECT'
        else if (actionType === 'REQUEST_RECAPTURE') mappedAction = 'REQUEST_RECAPTURE'
        else if (actionType === 'BAN_USER') mappedAction = 'BAN_USER'
        else mappedAction = 'REJECT'

        if (mappedAction === 'BAN_USER' && !banTarget) {
          warning(isEn ? 'Please choose which user to ban!' : 'Vui lòng chọn đối tượng cần khóa tài khoản!')
          setIsSubmitting(false)
          return
        }

        const res: any = await escalationService.applyAdminMissingReportAction(reportId, {
          actionType: mappedAction,
          reason: decisionNotes.trim(),
          banTarget: mappedAction === 'BAN_USER' ? banTarget : undefined,
        })

        const rec = normalizeRecaptureRequestSummary(res?.recaptureRequest || res)
        const assignedSurveyor = res?.assignedSurveyor || rec?.assignedSurveyor
        const surveyorName =
          assignedSurveyor?.fullName ||
          (rec?.surveyorId ? `#${rec.surveyorId.slice(0, 8)}` : null)

        const actionSuccessMsg = {
          REJECT: isEn ? `Report #${reportId.slice(0, 8)} rejected successfully!` : `Đã từ chối báo cáo #${reportId.slice(0, 8)}!`,
          REQUEST_RECAPTURE: surveyorName
            ? (isEn ? `Recapture task assigned to Surveyor ${surveyorName}!` : `Đã phân công cho Surveyor ${surveyorName} chụp lại thực địa!`)
            : (isEn ? 'Field recapture task assigned to a random surveyor!' : 'Đã giao nhiệm vụ chụp lại thực địa cho một surveyor ngẫu nhiên!'),
          BAN_USER: isEn
            ? `User ${banTarget === 'SURVEYOR' ? 'Surveyor' : banTarget === 'REVIEWER' ? 'Reviewer' : 'Staff'} has been banned successfully!`
            : `Đã khóa tài khoản ${banTarget === 'SURVEYOR' ? 'Surveyor' : banTarget === 'REVIEWER' ? 'Reviewer' : 'Staff'}!`,
        }[mappedAction]

        success(actionSuccessMsg)
        window.dispatchEvent(new CustomEvent('stm:refresh-badges'))
        navigate(backUrl)
        return
      }

      const res: any = await escalationService.resolveCase(selectedCase.id, {
        resolutionNote: decisionNotes.trim(),
        actionType,
      })
      if (actionType === 'REQUEST_RECAPTURE') {
        const rec = normalizeRecaptureRequestSummary(res?.recaptureRequest || res)
        const assignedSurveyor = res?.assignedSurveyor || rec?.assignedSurveyor
        const surveyorName =
          assignedSurveyor?.fullName ||
          (res?.surveyorId ? `#${res.surveyorId.slice(0, 8)}` : null)
        success(
          surveyorName
            ? (isEn ? `Recapture task assigned to Surveyor ${surveyorName}!` : `Đã phân công cho Surveyor ${surveyorName} chụp lại thực địa!`)
            : (isEn ? `Case #${selectedCase.id.slice(0, 8)} resolved with recapture request!` : `Đã yêu cầu chụp lại cho ca #${selectedCase.id.slice(0, 8)}!`)
        )
      } else {
        success(
          isEn
            ? `Case #${selectedCase.id.slice(0, 8)} resolved successfully!`
            : `Đã xử lý ca #${selectedCase.id.slice(0, 8)} thành công!`
        )
      }
      window.dispatchEvent(new CustomEvent('stm:refresh-badges'))
      navigate(backUrl)
    } catch (err: any) {
      const msg = extractApiErrorMessage(err)
      console.error('Failed to resolve moderation case:', msg || err)
      error(msg || (isEn ? 'Failed to resolve case' : 'Không thể giải quyết vụ việc trên máy chủ'))
    } finally {
      setIsSubmitting(false)
    }
  }

  const hasContextFrame = Boolean(frameUrl)
  const activeImageUrl = activeImageTab === 'frame' && frameUrl ? frameUrl : cropUrl
  const hasValidMapLocation = Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto w-full text-left space-y-6">
      <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl shadow-xs overflow-hidden text-xs text-gray-800 dark:text-gray-200">
        {/* Header Bar */}
        <div className="px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 dark:border-white/10">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (modalStep === 'CATALOG_PROPOSAL') {
                  setModalStep('DETAIL')
                } else {
                  navigate(backUrl)
                }
              }}
              className="px-2.5 py-1 rounded-lg border border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 text-xs font-bold text-gray-700 dark:text-gray-300 transition-colors cursor-pointer"
            >
              ← {isEn ? 'Back' : 'Quay lại'}
            </button>

            {modalStep === 'CATALOG_PROPOSAL' ? (
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <h1 className="text-base sm:text-lg font-extrabold text-gray-900 dark:text-white truncate">
                  {isEn ? 'Create Traffic Sign' : 'Tạo biển báo mới'}
                </h1>
                {targetEntityId && (
                  <>
                    <span className="text-gray-300 dark:text-gray-600">•</span>
                    <span className="text-xs text-gray-500 dark:text-gray-400 font-mono">
                      {isEn ? 'Target' : 'Đối tượng'} #{targetEntityId.slice(0, 8)}
                    </span>
                  </>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <h1 className="text-base sm:text-lg font-extrabold text-gray-900 dark:text-white truncate">
                  {selectedCase
                    ? isEn
                      ? getCaseType(selectedCase.caseType || selectedCase.case_type).en
                      : getCaseType(selectedCase.caseType || selectedCase.case_type).vi
                    : isEn
                      ? 'Escalation Details'
                      : 'Chi tiết ca chuyển tiếp'}
                </h1>
                {selectedCase && (
                  <>
                    <span className="text-gray-300 dark:text-gray-600">•</span>
                    <span
                      className={`text-xs font-semibold ${
                        decisionActionType === 'DISMISS'
                          ? 'text-red-600 dark:text-red-400'
                          : getStatus(selectedCase.status).textColor
                      }`}
                    >
                      {decisionActionType === 'DISMISS'
                        ? isEn
                          ? 'Dismissed'
                          : 'Đã bác bỏ'
                        : isEn
                          ? getStatus(selectedCase.status).en
                          : getStatus(selectedCase.status).vi}
                    </span>
                  </>
                )}
              </div>
            )}
          </div>

          {modalStep === 'DETAIL' && historyTaskId && (
            <button
              type="button"
              onClick={() => setTimelineTaskId(historyTaskId)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 hover:bg-gray-50 dark:hover:bg-white/10 text-[#007b8b] dark:text-[#00c4de] text-xs font-semibold transition-colors cursor-pointer shrink-0"
            >
              <Clock size={14} weight="bold" />
              <span>{isEn ? 'View history' : 'Xem lịch sử'}</span>
            </button>
          )}
        </div>

        {/* Body */}
        {loadError && !selectedCase ? (
          <div className="py-12 px-6 text-center space-y-3">
            <h3 className="text-base font-extrabold text-gray-900 dark:text-white">
              {isEn ? 'Unable to load escalation case' : 'Không thể tải hồ sơ ca chuyển tiếp'}
            </h3>
            <p className="text-xs text-gray-600 dark:text-gray-400 max-w-md mx-auto">
              {loadError}
            </p>
            <div className="flex items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => navigate(backUrl)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-white/10 border border-gray-200 dark:border-white/15 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-white/15 cursor-pointer"
              >
                {isEn ? 'Back to escalations' : 'Quay lại danh sách'}
              </button>
              <button
                type="button"
                onClick={loadDetail}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-[#007b8b] hover:bg-[#00606d] text-white cursor-pointer"
              >
                {isEn ? 'Retry' : 'Thử lại'}
              </button>
            </div>
          </div>
        ) : !selectedCase ? (
          <div className="py-16 flex flex-col items-center justify-center gap-3 text-gray-400">
            <CircleNotch size={24} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
            <span className="text-xs font-medium">
              {isEn ? 'Loading escalation dossier...' : 'Đang tải hồ sơ vụ việc...'}
            </span>
          </div>
        ) : modalStep === 'CATALOG_PROPOSAL' ? (
          <CatalogProposalStepView
            caseId={selectedCase.id}
            reportId={targetEntityId || selectedCase.targetEntityId || selectedCase.target_entity_id || ''}
            targetData={targetData}
            initialNotes={decisionNotes}
            candidateCropUrl={cropUrl}
            candidateFrameUrl={frameUrl}
            isEn={isEn}
            onBack={() => setModalStep('DETAIL')}
            onSuccess={() => {
              window.dispatchEvent(new CustomEvent('stm:refresh-badges'))
              navigate(backUrl)
            }}
          />
        ) : (
          <>
            <div className="p-5 sm:p-6 text-xs sm:text-sm">
              {isLoadingDetail && !targetData ? (
                <div className="py-16 flex flex-col items-center justify-center gap-3 text-gray-400">
                  <CircleNotch size={24} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
                  <span className="text-xs font-medium">
                    {isEn ? 'Loading dossier & target evidence from server...' : 'Đang tải hồ sơ vụ việc & đối tượng từ máy chủ...'}
                  </span>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                  {/* Left Column: Evidence Photo + Mini Map (5 cols) */}
                  <div className="md:col-span-5 flex flex-col gap-3">
                    <div className="relative aspect-4/3 rounded-xl overflow-hidden border border-gray-200 dark:border-white/10 bg-gray-900 group shadow-2xs flex items-center justify-center shrink-0">
                      {!imgLoadError && activeImageUrl ? (
                        <img
                          src={activeImageUrl}
                          alt={signName || 'Bằng chứng thực địa'}
                          onError={() => setImgLoadError(true)}
                          className="w-full h-full object-contain sm:object-cover transition-transform duration-200 group-hover:scale-102"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-gray-400 space-y-1">
                          <ImageIcon size={32} weight="light" className="opacity-50" />
                          <p className="text-xs text-gray-400">{isEn ? 'No image attached' : 'Không có ảnh đính kèm'}</p>
                        </div>
                      )}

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
                            {isEn ? 'Crop' : 'Ảnh cắt'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveImageTab('frame')
                              setImgLoadError(false)
                            }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${activeImageTab === 'frame'
                              ? 'bg-[#007b8b] text-white dark:bg-[#00c4de] dark:text-black shadow-xs'
                              : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100 dark:text-gray-300 dark:hover:text-white dark:hover:bg-white/10'
                              }`}
                          >
                            {isEn ? 'Context' : 'Toàn cảnh'}
                          </button>
                        </div>
                      )}

                      {activeImageUrl && !imgLoadError && (
                        <a
                          href={activeImageUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-black/75 hover:bg-black/90 backdrop-blur-xs text-white text-[10px] font-mono transition-colors"
                          title={isEn ? 'Open original image in new tab' : 'Xem ảnh gốc trong tab mới'}
                        >
                          <ArrowSquareOut size={12} />
                          <span>{isEn ? 'Original' : 'Ảnh gốc'}</span>
                        </a>
                      )}
                    </div>

                    {hasValidMapLocation ? (
                      <SignMiniMap
                        lat={lat!}
                        lng={lng!}
                        title={signName || (isEn ? 'Field location' : 'Vị trí thực địa')}
                        direction={selectedCase?.trafficDirection}
                        cardinalDirection={selectedCase?.cardinalDirection}
                        heightClassName="w-full h-[180px] sm:h-[200px]"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center p-3 rounded-xl border border-dashed border-gray-200 dark:border-white/10 text-center text-gray-400 text-xs min-h-[140px]">
                        <MapPin size={16} className="mx-auto mb-1 opacity-50" />
                        <span>{isEn ? 'No GPS coordinates available' : 'Không có toạ độ định vị GPS'}</span>
                      </div>
                    )}
                  </div>

                  {/* Right Column: Specs & Verdict Form (7 cols) */}
                  <div className="md:col-span-7 flex flex-col gap-3.5">
                    <h3 className="text-base font-bold text-gray-900 dark:text-white leading-tight">
                      {signName || (isEn ? 'Catalog Proposal' : 'Đề xuất biển mới')}
                    </h3>

                    <div className="rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02] divide-y divide-gray-200/60 dark:divide-white/5 text-xs">
                      <div className="flex items-center justify-between py-2 px-3 text-gray-500 dark:text-gray-400 text-[11px] font-mono">
                        <span className="flex items-center gap-1.5 text-gray-500 dark:text-gray-400 shrink-0">
                          <Hash size={12} className="text-[#007b8b] dark:text-[#00c4de] shrink-0" />
                          <span>{isEn ? 'Case ID:' : 'Mã ca:'}</span>
                        </span>
                        <div className="flex items-center gap-1.5 min-w-0 font-mono">
                          <span className="font-semibold text-[#007b8b] dark:text-[#00c4de] select-all truncate">
                            #{selectedCase.id}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(selectedCase.id)
                              setCopiedCaseId(true)
                              setTimeout(() => setCopiedCaseId(false), 2000)
                            }}
                            className="p-0.5 rounded text-gray-400 hover:text-[#007b8b] dark:hover:text-[#00c4de] cursor-pointer shrink-0 transition-colors"
                            title={isEn ? 'Copy full case UUID' : 'Sao chép UUID ca'}
                          >
                            {copiedCaseId ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                          </button>
                        </div>
                      </div>

                      {targetEntityId && (
                        <div className="flex items-center justify-between py-2 px-3 text-gray-500 dark:text-gray-400 text-[11px] font-mono">
                          <span className="flex items-center gap-1.5 text-gray-500 dark:text-gray-400 shrink-0">
                            <Tag size={12} className="text-gray-400 shrink-0" />
                            <span>{isEn ? 'Target ID:' : 'Mã đối tượng:'}</span>
                          </span>
                          <div className="flex items-center gap-1.5 min-w-0 font-mono">
                            <span className="text-gray-700 dark:text-gray-300 select-all truncate">
                              #{targetEntityId}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(targetEntityId!)
                                setCopiedTargetId(true)
                                setTimeout(() => setCopiedTargetId(false), 2000)
                              }}
                              className="p-0.5 rounded text-gray-400 hover:text-gray-700 dark:hover:text-white cursor-pointer shrink-0 transition-colors"
                              title={isEn ? 'Copy full target UUID' : 'Sao chép UUID đối tượng'}
                            >
                              {copiedTargetId ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="flex items-center justify-between py-2 px-3 text-gray-500 dark:text-gray-400 text-[11px] font-mono">
                        <span className="flex items-center gap-1.5 text-gray-500 dark:text-gray-400 shrink-0">
                          <MapPin size={12} className="text-gray-400 shrink-0" />
                          <span>{isEn ? 'Location:' : 'Vị trí:'}</span>
                        </span>
                        <span className="text-gray-700 dark:text-gray-300 select-all truncate">
                          {hasValidMapLocation
                            ? `${lat!.toFixed(5)}, ${lng!.toFixed(5)}`
                            : '—'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between py-2 px-3 text-gray-500 dark:text-gray-400 text-[11px] font-mono">
                        <div className="flex items-center gap-1 min-w-0">
                          <User size={12} className="text-gray-400 shrink-0" />
                          {reporterId ? (
                            <UserIdentityButton
                              userId={reporterId}
                              initialUser={reporterSummary}
                              prefix={isEn ? 'Reporter' : 'Người báo cáo'}
                              isEn={isEn}
                              onOpenProfile={handleOpenUserProfile}
                            />
                          ) : (
                            <span className="truncate">
                              <span>{isEn ? 'Reporter:' : 'Người báo cáo:'}</span>{' '}
                              <span className="text-gray-700 dark:text-gray-200">
                                {isEn ? 'Anonymous' : 'Hệ thống'}
                              </span>
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0 ml-2">
                          <CalendarBlank size={12} />
                          <span>{formatDate(targetData?.createdAt || selectedCase.createdAt || selectedCase.created_at)}</span>
                        </div>
                      </div>

                      {staffReviewerId && (
                        <div className="flex items-center justify-between py-2 px-3 text-gray-500 dark:text-gray-400 text-[11px] font-mono">
                          <div className="flex items-center gap-1 min-w-0">
                            <User size={12} className="text-[#007b8b] dark:text-[#00c4de] shrink-0" />
                            <UserIdentityButton
                              userId={staffReviewerId}
                              initialUser={staffSummary}
                              prefix="Staff"
                              isEn={isEn}
                              onOpenProfile={handleOpenUserProfile}
                            />
                          </div>
                          <div className="flex items-center gap-1 shrink-0 ml-2">
                            <Clock size={12} />
                            <span>{formatDate(staffReviewedAt)}</span>
                          </div>
                        </div>
                      )}

                      {(recaptureRequest || (isReportIncomplete && isLoadingDetail)) && (
                        <div className="flex items-center justify-between py-2 px-3 text-gray-500 dark:text-gray-400 text-[11px] font-mono">
                          <div className="flex items-center gap-1 min-w-0">
                            <Camera size={12} className="text-amber-600 dark:text-amber-400 shrink-0" />
                            {(recaptureRequest?.surveyorId || recaptureRequest?.assignedSurveyor?.id || (activeCase as any)?.involvedUsers?.surveyor?.id) ? (
                              <UserIdentityButton
                                userId={recaptureRequest?.surveyorId || recaptureRequest?.assignedSurveyor?.id || (activeCase as any)?.involvedUsers?.surveyor?.id}
                                initialUser={recaptureRequest?.assignedSurveyor || (activeCase as any)?.involvedUsers?.surveyor}
                                prefix="Surveyor"
                                isEn={isEn}
                                onOpenProfile={handleOpenUserProfile}
                              />
                            ) : (
                              <span className="truncate">
                                <span>Surveyor:</span>{' '}
                                <span className="text-amber-700 dark:text-amber-400">
                                  {isEn ? 'Assigning' : 'Đang phân công'}
                                </span>
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0 ml-2">
                            <span
                              className={`text-[10px] font-semibold ${recaptureRequest?.completedAt
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-amber-600 dark:text-amber-400'
                                }`}
                            >
                              {recaptureRequest?.completedAt
                                ? isEn
                                  ? 'Done'
                                  : 'Đã chụp'
                                : isEn
                                  ? 'Pending'
                                  : 'Chờ chụp'}
                            </span>
                            {recaptureRequest?.completedAt && (
                              <>
                                <span>•</span>
                                <span>{formatDate(recaptureRequest.completedAt)}</span>
                              </>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {(description || effectiveStaffNotes) && (
                      <div className="space-y-2.5">
                        {description && (
                          <div>
                            <span className="text-[10px] font-semibold text-gray-500 dark:text-gray-400 flex items-center gap-1 mb-1">
                              <ChatText size={12} className="text-gray-400 shrink-0" />
                              <span>{isEn ? 'Reporter Description:' : 'Mô tả từ người gửi:'}</span>
                            </span>
                            <div className="px-3 py-2 rounded-lg border border-gray-200/80 dark:border-white/10 bg-gray-50/70 dark:bg-white/[0.02] text-gray-800 dark:text-gray-200 text-xs leading-relaxed">
                              {description}
                            </div>
                          </div>
                        )}

                        {effectiveStaffNotes && (
                          <div>
                            <span className="text-[10px] font-semibold text-gray-500 dark:text-gray-400 flex items-center gap-1 mb-1">
                              <ChatText size={12} className="text-gray-400 shrink-0" />
                              <span>{isEn ? 'Staff Note:' : 'Ghi chú của Staff:'}</span>
                            </span>
                            <div className="px-3 py-2 rounded-lg border border-gray-200/80 dark:border-white/10 bg-gray-50/70 dark:bg-white/[0.02] text-gray-800 dark:text-gray-200 text-xs leading-relaxed">
                              {effectiveStaffNotes}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {isCaseResolved && (
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <DecisionIcon size={13} weight="fill" className={`${decisionConfig.iconClass} shrink-0`} />
                            <span className="text-[10px] font-semibold text-gray-500 dark:text-gray-400">
                              {isEn ? 'Resolution Result:' : 'Kết quả xử lý:'}
                            </span>
                            <span className={`text-[10px] font-bold ${decisionConfig.badgeClass}`}>
                              {isEn ? decisionConfig.labelEn : decisionConfig.labelVi}
                            </span>
                          </div>
                          {(resolutionAction?.performedAt || latestAction?.performedAt || selectedCase.resolvedAt || selectedCase.resolved_at) && (
                            <span className="font-mono text-[10px] text-gray-500 dark:text-gray-400 shrink-0">
                              {formatDate(resolutionAction?.performedAt || latestAction?.performedAt || selectedCase.resolvedAt || selectedCase.resolved_at || undefined)}
                            </span>
                          )}
                        </div>
                        <div className="px-3 py-2 rounded-lg border border-gray-200/80 dark:border-white/10 bg-gray-50/70 dark:bg-white/[0.02] text-gray-800 dark:text-gray-200 text-xs leading-relaxed">
                          {String(
                            adminResolutionNote ||
                              (decisionActionType === 'REQUEST_RECAPTURE' ? recaptureRequest?.note : '') ||
                              ''
                          )
                            .replace(/\s*\[ASSIGNED_SURVEYORS:[^\]]*\]/g, '')
                            .trim() ||
                            (isEn ? 'Case resolved under Administrator authority.' : 'Ca đã được giải quyết theo thẩm quyền Quản trị viên.')}
                        </div>
                      </div>
                    )}

                    {(selectedCase.status === 'PENDING' ||
                      selectedCase.status === 'IN_REVIEW' ||
                      selectedCase.status === 'ESCALATED_ADMIN') && (
                        isReportAlreadyFinalized ? (
                          <div className="p-3.5 rounded-xl border border-amber-300/70 dark:border-amber-700/50 bg-amber-50/70 dark:bg-amber-950/20 space-y-2.5">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300">
                              <ShieldCheck size={15} weight="bold" className="shrink-0" />
                              <span>
                                {isEn ? 'Report Already Finalized' : 'Báo cáo đã được xử lý trước đó'}
                              </span>
                            </div>
                            <p className="text-xs text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
                              {isEn
                                ? `Linked report status is ${reportRawStatus}${reportMergedSignTypeId ? ` (Sign type #${reportMergedSignTypeId})` : ''}, but this escalation case remained open. Sync to close the case without recreating the sign.`
                                : `Báo cáo nguồn đang ở trạng thái ${reportRawStatus === 'APPROVED' ? 'Đã phê duyệt' : reportRawStatus === 'MERGED' ? 'Đã gộp' : 'Đã từ chối'}${reportMergedSignTypeId ? ` (Loại biển #${reportMergedSignTypeId})` : ''}, nhưng ca chuyển tiếp chưa được đóng. Bấm "Đồng bộ & Đóng ca" để hoàn tất ca này.`}
                            </p>
                            <div className="space-y-1">
                              <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 block">
                                {isEn ? 'Closing note optional:' : 'Ghi chú đóng ca:'}
                              </label>
                              <textarea
                                rows={2}
                                value={decisionNotes}
                                onChange={(e) => setDecisionNotes(e.target.value)}
                                placeholder={isEn ? 'Optional closing note...' : 'Nhập ghi chú đóng ca hoặc để trống để dùng mặc định...'}
                                className="w-full p-2.5 rounded-lg border border-gray-300 dark:border-white/15 bg-white dark:bg-black/50 text-gray-900 dark:text-white placeholder:text-gray-400 outline-none focus:border-[#007b8b] dark:focus:border-[#00c4de] focus:ring-1 focus:ring-[#007b8b]/20 text-xs resize-none"
                              />
                            </div>
                          </div>
                        ) : isReportIncomplete ? (
                          <div className="p-3.5 rounded-xl border border-amber-300/70 dark:border-amber-700/50 bg-amber-50/70 dark:bg-amber-950/20 space-y-1.5">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300">
                              <Clock size={15} weight="bold" className="shrink-0" />
                              <span>
                                {isEn ? 'Awaiting Field Recapture' : 'Đang chờ chụp lại ảnh thực địa'}
                              </span>
                            </div>
                            <p className="text-xs text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
                              {isEn
                                ? 'This report is currently INCOMPLETE while waiting for a Surveyor to submit recapture evidence. Actions are disabled until recapture completes.'
                                : 'Báo cáo đang ở trạng thái INCOMPLETE - chờ Surveyor chụp lại ảnh thực địa. Vui lòng đợi hoàn tất chụp lại trước khi tạo biển mới.'}
                            </p>
                          </div>
                        ) : (
                          <div className="p-3 sm:p-3.5 rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02] space-y-2.5">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-gray-900 dark:text-white">
                              <ShieldCheck size={15} weight="bold" className="text-[#007b8b] dark:text-[#00c4de]" />
                              <span>{isEn ? 'Action Decision' : 'Quyết định xử lý'}</span>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                              <button
                                type="button"
                                onClick={() => setActionType('RESOLVE')}
                                className={`py-2 px-2 rounded-lg border text-[11px] sm:text-xs font-bold transition-all cursor-pointer text-center whitespace-nowrap ${actionType === 'RESOLVE'
                                  ? 'bg-[#007b8b] text-white border-[#007b8b] dark:bg-[#00c4de] dark:text-black dark:border-[#00c4de] shadow-xs'
                                  : 'bg-white dark:bg-black/30 border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5'
                                  }`}
                              >
                                {isEn ? 'Approve' : 'Phê chuẩn'}
                              </button>

                              <button
                                type="button"
                                onClick={() => setActionType('DISMISS')}
                                className={`py-2 px-2 rounded-lg border text-[11px] sm:text-xs font-bold transition-all cursor-pointer text-center whitespace-nowrap ${actionType === 'DISMISS'
                                  ? 'bg-gray-800 text-white border-gray-800 dark:bg-white dark:text-black dark:border-white shadow-xs'
                                  : 'bg-white dark:bg-black/30 border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5'
                                  }`}
                              >
                                {isEn ? 'Dismiss' : 'Bác bỏ'}
                              </button>

                              <button
                                type="button"
                                onClick={() => setActionType('REQUEST_RECAPTURE')}
                                className={`py-2 px-2 rounded-lg border text-[11px] sm:text-xs font-bold transition-all cursor-pointer text-center whitespace-nowrap ${actionType === 'REQUEST_RECAPTURE'
                                  ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                                  : 'bg-white dark:bg-black/30 border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5'
                                  }`}
                              >
                                {isEn ? 'Recapture' : 'Yêu cầu chụp lại'}
                              </button>

                              <button
                                type="button"
                                onClick={() => setActionType('BAN_USER')}
                                className={`py-2 px-2 rounded-lg border text-[11px] sm:text-xs font-bold transition-all cursor-pointer text-center whitespace-nowrap ${actionType === 'BAN_USER'
                                  ? 'bg-red-600 text-white border-red-600 shadow-xs'
                                  : 'bg-white dark:bg-black/30 border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5'
                                  }`}
                              >
                                {isEn ? 'Ban user' : 'Khóa tài khoản'}
                              </button>
                            </div>

                            {actionType === 'BAN_USER' && (
                              <div className="p-3 rounded-xl border border-gray-200/90 dark:border-white/10 bg-gray-50/60 dark:bg-white/[0.02] space-y-2">
                                <div className="text-[11px] font-bold text-gray-800 dark:text-gray-200">
                                  <span>{isEn ? 'Select User to Ban' : 'Chọn đối tượng cần khóa tài khoản'} <span className="text-red-500">*</span></span>
                                </div>

                                <div className="flex flex-col gap-2">
                                  {(() => {
                                    const candidates = [
                                      ...(surveyorUserId
                                        ? [
                                          {
                                            key: 'SURVEYOR' as const,
                                            roleTitleVi: 'Surveyor',
                                            roleTitleEn: 'Surveyor',
                                            userId: surveyorUserId,
                                            userName: (resolvedSurveyorName && resolvedSurveyorName !== '[object Object]')
                                              ? resolvedSurveyorName
                                              : `#${String(surveyorUserId).slice(0, 8)}`,
                                            profile: surveyorProfile,
                                            summary: surveyorInitial,
                                          },
                                        ]
                                        : []),
                                      ...(reviewerUserId
                                        ? [
                                          {
                                            key: 'REVIEWER' as const,
                                            roleTitleVi: 'Reviewer',
                                            roleTitleEn: 'Reviewer',
                                            userId: reviewerUserId,
                                            userName: (resolvedReporterName && resolvedReporterName !== '[object Object]')
                                              ? resolvedReporterName
                                              : `#${String(reviewerUserId).slice(0, 8)}`,
                                            profile: reviewerProfile,
                                            summary: reviewerInitial,
                                          },
                                        ]
                                        : []),
                                      ...(staffUserId
                                        ? [
                                          {
                                            key: 'STAFF' as const,
                                            roleTitleVi: 'Staff',
                                            roleTitleEn: 'Staff',
                                            userId: staffUserId,
                                            userName: (resolvedStaffName && resolvedStaffName !== '[object Object]')
                                              ? resolvedStaffName
                                              : `#${String(staffUserId).slice(0, 8)}`,
                                            profile: staffProfile,
                                            summary: staffInitial,
                                          },
                                        ]
                                        : []),
                                    ]

                                    if (candidates.length === 0) {
                                      return (
                                        <div className="p-3 text-center text-xs text-gray-500">
                                          {isEn ? 'No users found to ban' : 'Không tìm thấy người dùng phù hợp để khóa tài khoản'}
                                        </div>
                                      )
                                    }

                                    return candidates.map((item) => {
                                      const selected = banTarget === item.key
                                      return (
                                        <div
                                          key={item.key}
                                          onClick={() => setBanTarget(item.key)}
                                          className={`px-3.5 py-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${selected
                                            ? 'bg-white dark:bg-white/5 border-rose-500 dark:border-rose-500 shadow-xs ring-1 ring-rose-500/20'
                                            : 'bg-white dark:bg-white/[0.02] border-gray-200 dark:border-white/10 hover:border-gray-300 dark:hover:border-white/20'
                                            }`}
                                        >
                                          <div className="flex items-center gap-2.5 shrink-0">
                                            <div
                                              className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${selected
                                                ? 'border-rose-500 bg-rose-500 text-white'
                                                : 'border-gray-300 dark:border-white/30 bg-transparent'
                                                }`}
                                            >
                                              {selected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                                            </div>

                                            <span className="text-xs font-bold text-gray-900 dark:text-white">
                                              {isEn ? item.roleTitleEn : item.roleTitleVi}
                                            </span>
                                          </div>

                                          {item.userId && (
                                            <button
                                              type="button"
                                              onClick={(e) => {
                                                e.stopPropagation()
                                                handleOpenUserProfile(item.userId!, item.profile || item.summary)
                                              }}
                                              className="text-xs font-mono text-gray-600 dark:text-gray-300 hover:text-[#007b8b] dark:hover:text-[#00c4de] hover:underline cursor-pointer truncate max-w-[220px] text-right transition-colors"
                                              title={
                                                isEn
                                                  ? `UUID: ${item.userId} - Click to view details`
                                                  : `UUID: ${item.userId} - Bấm để xem thông tin người dùng`
                                              }
                                            >
                                              {item.userName}
                                            </button>
                                          )}
                                        </div>
                                      )
                                    })
                                  })()}
                                </div>
                              </div>
                            )}

                            <div className="space-y-1">
                              <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 block">
                                {isEn ? 'Notes: ' : 'Ghi chú: '}
                                <span className="text-red-500">*</span>
                              </label>
                              <textarea
                                rows={2}
                                maxLength={500}
                                value={decisionNotes}
                                onChange={(e) => setDecisionNotes(e.target.value)}
                                placeholder={isEn ? 'Enter notes...' : 'Nhập ghi chú...'}
                                className="w-full p-2.5 rounded-lg border border-gray-300 dark:border-white/15 bg-white dark:bg-black/50 text-gray-900 dark:text-white placeholder:text-gray-400 outline-none focus:border-[#007b8b] dark:focus:border-[#00c4de] focus:ring-1 focus:ring-[#007b8b]/20 text-xs resize-none"
                              />
                            </div>
                          </div>
                        )
                      )}
                  </div>
                </div>
              )}
            </div>

            {(selectedCase.status === 'PENDING' ||
              selectedCase.status === 'IN_REVIEW' ||
              selectedCase.status === 'ESCALATED_ADMIN') &&
              !isReportIncomplete && (
                <div className="px-5 sm:px-6 py-3.5 border-t border-gray-200 dark:border-white/10 bg-gray-50/80 dark:bg-white/[0.02] flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={handleResolveSubmit}
                    disabled={isSubmitting || (!isReportAlreadyFinalized && !decisionNotes.trim())}
                    className={`inline-flex items-center justify-center px-6 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-xs active:scale-98 ${(isReportAlreadyFinalized || decisionNotes.trim()) && !isSubmitting
                      ? 'bg-[#007b8b] hover:bg-[#006471] dark:bg-[#00c4de] dark:hover:bg-[#00b2c9] text-white dark:text-black shadow-[#007b8b]/20'
                      : 'bg-gray-200 dark:bg-white/10 text-gray-400 cursor-not-allowed'
                      }`}
                  >
                    {isSubmitting ? (
                      <span className="inline-flex items-center gap-1.5">
                        <CircleNotch size={14} className="animate-spin" />
                        <span>{isEn ? 'Updating...' : 'Đang cập nhật...'}</span>
                      </span>
                    ) : isReportAlreadyFinalized ? (
                      <span>{isEn ? 'Sync & Close Case' : 'Đồng bộ & Đóng ca'}</span>
                    ) : (
                      <span>{isEn ? 'Update' : 'Cập nhật'}</span>
                    )}
                  </button>
                </div>
              )}
          </>
        )}
      </div>

      <UserProfileDetailModal
        userId={inspectingUser?.id || null}
        initialSummary={inspectingUser?.summary}
        isEn={isEn}
        onClose={() => setInspectingUser(null)}
      />

      <TaskHistoryTimelineModal
        taskId={timelineTaskId}
        isEn={isEn}
        onClose={() => setTimelineTaskId(null)}
      />
    </div>
  )
}
