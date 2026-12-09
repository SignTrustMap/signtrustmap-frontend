import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageHeader } from '@shared/ui'
import { ArrowLeft, ClockCounterClockwise } from '@phosphor-icons/react'
import { useTheme } from '@/context/ThemeContext'
import { useToast } from '@/context/ToastContext'
import { useTranslation } from 'react-i18next'
import {
  type CandidateToReview,
  type FlagReasonCode,
  type ReviewHistoryItem,
} from '@/data'
import { reviewsService } from '@/api/services/reviews.service'
import { catalogService, type BackendCatalogSignType } from '@/api/services/catalog.service'
import { resolveMediaUrl } from './utils/resolveMediaUrl'
import { useReviewHotkeys } from './hooks/useReviewHotkeys'
import {
  CandidateWorkspaceCard,
  type CandidateExtraMeta,
  ReviewerCatalogModal,
  FlagCandidateModal,
  type MobileReportIssueType,
  DeclineCandidateModal,
  SubmissionSummaryView,
  ReviewGuideModal,
} from './components'
import { ProposeSignModal } from '@/features/catalog/components/ProposeSignModal'

/**
 * CandidateReviewPage orchestrates the Community Peer Review workflow for unverified traffic signs.
 * Implements exact mobile parity: 4 core actions (Approve, Decline modal with reasons, Skip, Report),
 * sleek progress indicator, Quick Suggest chips, Keyboard Hotkeys (1/A, 2/R, 4/S, F, Space, Ctrl+Z),
 * and an interactive Submission Summary at queue completion with batch reload and inline undo.
 */
export function CandidateReviewPage() {
  const { t } = useTranslation('common')
  const { isDark } = useTheme()
  const toast = useToast()
  const navigate = useNavigate()

  const [candidates, setCandidates] = useState<CandidateToReview[]>([])
  const [extraMetaById, setExtraMetaById] = useState<Record<string, CandidateExtraMeta>>({})
  const [currentIndex, setCurrentIndex] = useState(0)
  const [activeView, setActiveView] = useState<'crop' | 'context'>('crop')
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submittingAction, setSubmittingAction] = useState<'approve' | 'reject' | 'skip' | 'flag' | null>(null)
  const [isGpsBlocked, setIsGpsBlocked] = useState(false)

  // Session History for Submission Summary
  const [sessionHistory, setSessionHistory] = useState<ReviewHistoryItem[]>([])

  // Modals
  const [showCatalogModal, setShowCatalogModal] = useState(false)
  const [showProposeModal, setShowProposeModal] = useState(false)
  const [showFlagModal, setShowFlagModal] = useState(false)
  const [showDeclineModal, setShowDeclineModal] = useState(false)
  const [showGuideModal, setShowGuideModal] = useState(false)

  // Robust GPS coordinate extractor from any backend model schema or nested payload
  const extractCandidateCoordinates = (item: any): { lat: number; lng: number } | null => {
    if (!item) return null
    const payload = item?.data || item?.candidate || item
    const target = payload?.candidate || payload

    // 1. Direct latitude/longitude or lat/lng on target or payload
    const rawLat = target?.latitude ?? target?.lat ?? item?.latitude ?? item?.lat
    const rawLng = target?.longitude ?? target?.lng ?? item?.longitude ?? item?.lng

    if (rawLat !== undefined && rawLat !== null && rawLng !== undefined && rawLng !== null) {
      const lat = typeof rawLat === 'number' ? rawLat : parseFloat(String(rawLat))
      const lng = typeof rawLng === 'number' ? rawLng : parseFloat(String(rawLng))
      if (!Number.isNaN(lat) && !Number.isNaN(lng) && (lat !== 0 || lng !== 0) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
        return { lat, lng }
      }
    }

    // 2. locationContext.coordinates
    const loc = target?.locationContext || payload?.locationContext || item?.locationContext
    if (loc?.coordinates) {
      const c = loc.coordinates
      const lat = typeof c.latitude === 'number' ? c.latitude : parseFloat(String(c.latitude ?? c.lat))
      const lng = typeof c.longitude === 'number' ? c.longitude : parseFloat(String(c.longitude ?? c.lng))
      if (!Number.isNaN(lat) && !Number.isNaN(lng) && (lat !== 0 || lng !== 0)) {
        return { lat, lng }
      }
    }

    // 3. locationContext direct latitude/longitude
    if (loc?.latitude !== undefined && loc?.longitude !== undefined) {
      const lat = parseFloat(String(loc.latitude))
      const lng = parseFloat(String(loc.longitude))
      if (!Number.isNaN(lat) && !Number.isNaN(lng) && (lat !== 0 || lng !== 0)) {
        return { lat, lng }
      }
    }

    // 4. submission.latitude / submission.longitude
    const sub = target?.submission || payload?.submission || item?.submission
    if (sub?.latitude !== undefined && sub?.longitude !== undefined) {
      const lat = parseFloat(String(sub.latitude))
      const lng = parseFloat(String(sub.longitude))
      if (!Number.isNaN(lat) && !Number.isNaN(lng) && (lat !== 0 || lng !== 0)) {
        return { lat, lng }
      }
    }

    // 5. submission.note containing "GPS: lat, lon"
    const noteStr = sub?.note || target?.note || payload?.note || item?.note
    if (noteStr && typeof noteStr === 'string') {
      const match = noteStr.match(/GPS:\s*([+-]?\d+(?:\.\d+)?),\s*([+-]?\d+(?:\.\d+)?)/i)
      if (match) {
        const lat = parseFloat(match[1])
        const lng = parseFloat(match[2])
        if (!Number.isNaN(lat) && !Number.isNaN(lng) && (lat !== 0 || lng !== 0)) {
          return { lat, lng }
        }
      }
    }

    return null
  }

  // 1. Fetch review queue from backend API directly (includes own submissions for testing)
  useEffect(() => {
    let active = true
    setIsLoading(true)
    reviewsService
      .getReviewQueue({ page: 1, pageSize: 50, includeOwnSubmissions: true })
      .then((res) => {
        if (!active) return
        if (res?.items && res.items.length > 0) {
          // Identify survey baseline GPS from the first item with valid coordinates
          let surveyBaseCoords: { lat: number; lng: number } = { lat: 10.7769, lng: 106.7009 }
          for (const it of res.items) {
            const found = extractCandidateCoordinates(it)
            if (found) {
              surveyBaseCoords = found
              break
            }
          }

          const metaMap: Record<string, CandidateExtraMeta> = {}
          const mapped: CandidateToReview[] = res.items.map((item: any, index) => {
            const type = item.predictedSignType
            const crop = resolveMediaUrl(item.signCropUrl)
            const frame = resolveMediaUrl(item.bestFrameUrl)
            const parsedCoords = extractCandidateCoordinates(item)
            if (parsedCoords) {
              surveyBaseCoords = parsedCoords
            }
            const coords = parsedCoords || surveyBaseCoords
            const realRoadName =
              item.locationContext?.displayAddress ||
              item.locationContext?.roadName ||
              item.displayAddress ||
              item.roadName ||
              ''

            metaMap[item.id] = {
              capturedAt: item.capturedAt || item.submission?.capturedAt || item.createdAt,
              votesCount: typeof item.votesCount === 'number' ? item.votesCount : undefined,
              note: item.submission?.note || item.note || undefined,
              cardinalDirection: item.cardinalDirection || item.locationContext?.cardinalDirection || undefined,
            }

            return {
              id: item.id,
              sourceTripId: item.submissionId ? `TRIP-${item.submissionId.slice(0, 8)}` : 'TRIP-SURVEY',
              yoloTrackId: index + 1,
              code: type?.signCode || 'P.102',
              suggestedName: type?.nameVi || type?.nameEn || t('survey.recaptures.sign_fallback'),
              category: (type?.signCode?.charAt(0) || 'P') as any,
              confidence: item.confidenceScore ?? 0.88,
              lat: coords.lat,
              lng: coords.lng,
              roadName: realRoadName,
              directionHeading: 45,
              trafficFlowDirection: 'Northbound',
              estimatedDistanceMeters: 12.5,
              cropImageUrl: crop || '',
              contextImageUrl: frame || '',
              status: 'Pending',
            }
          })
          setExtraMetaById(metaMap)
          setCandidates(mapped)
        } else {
          setCandidates([])
        }
      })
      .catch((err) => {
        console.warn('[CandidateReviewPage] Failed to fetch queue from API:', err)
        if (active) setCandidates([])
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const currentCandidate = candidates[currentIndex] || null

  // 2. Fetch full spatial context & precise GPS coordinates for current candidate
  useEffect(() => {
    if (!currentCandidate?.id) return
    let active = true

    reviewsService
      .getCandidateDetail(currentCandidate.id)
      .then((detail: any) => {
        if (!active || !detail) return
        const parsedCoords = extractCandidateCoordinates(detail)
        const payload = detail?.data || detail?.candidate || detail
        const loc = payload?.locationContext || detail?.locationContext
        const road = loc?.displayLocation || loc?.nearbyRoad
        const direction = loc?.direction

        if (parsedCoords) {
          setCandidates((prev) =>
            prev.map((c) => {
              if (c.id !== currentCandidate.id) return c
              return {
                ...c,
                lat: parsedCoords.lat,
                lng: parsedCoords.lng,
                roadName: `${parsedCoords.lat.toFixed(5)}, ${parsedCoords.lng.toFixed(5)}`,
                directionHeading: typeof direction === 'number' ? direction : c.directionHeading,
              }
            })
          )
        } else if (road) {
          setCandidates((prev) =>
            prev.map((c) => (c.id === currentCandidate.id ? { ...c, roadName: road } : c))
          )
        }
      })
      .catch((err) => {
        console.warn('[CandidateReviewPage] Failed to fetch candidate detail:', err)
      })

    return () => {
      active = false
    }
  }, [currentCandidate?.id])

  const handleRefreshQueue = useCallback(() => {
    setIsLoading(true)
    reviewsService
      .getReviewQueue({ page: 1, pageSize: 50, includeOwnSubmissions: true })
      .then((res) => {
        if (res?.items && res.items.length > 0) {
          let surveyBaseCoords: { lat: number; lng: number } = { lat: 10.7769, lng: 106.7009 }
          for (const it of res.items) {
            const found = extractCandidateCoordinates(it)
            if (found) {
              surveyBaseCoords = found
              break
            }
          }

          const mapped: CandidateToReview[] = res.items.map((item, index) => {
            const type = item.predictedSignType
            const crop = resolveMediaUrl(item.signCropUrl)
            const frame = resolveMediaUrl(item.bestFrameUrl)
            const parsedCoords = extractCandidateCoordinates(item)
            if (parsedCoords) {
              surveyBaseCoords = parsedCoords
            }
            const coords = parsedCoords || surveyBaseCoords

            return {
              id: item.id,
              sourceTripId: item.submissionId ? `TRIP-${item.submissionId.slice(0, 8)}` : 'TRIP-SURVEY',
              yoloTrackId: index + 1,
              code: type?.signCode || 'P.102',
              suggestedName: type?.nameVi || type?.nameEn || t('survey.recaptures.sign_fallback'),
              category: (type?.signCode?.charAt(0) || 'P') as any,
              confidence: (item as any).confidenceScore ?? (item as any).confidence ?? 0.88,
              lat: coords.lat,
              lng: coords.lng,
              roadName: 'Đường khảo sát (Camera GPS)',
              directionHeading: 45,
              trafficFlowDirection: 'Northbound',
              estimatedDistanceMeters: 12.5,
              cropImageUrl: crop || '',
              contextImageUrl: frame || '',
              status: 'Pending',
            }
          })
          setCandidates(mapped)
          setCurrentIndex(0)
        } else {
          setCandidates([])
        }
      })
      .catch((err) => {
        console.warn('[CandidateReviewPage] Failed to fetch queue:', err)
        setCandidates([])
      })
      .finally(() => {
        setIsLoading(false)
      })
  }, [])


  // 1. Approve Handler (uses testReview with fallback to castVote)
  const handleApprove = useCallback(async () => {
    if (!currentCandidate || isSubmitting) return
    const candidateId = currentCandidate.id
    setIsSubmitting(true)
    setSubmittingAction('approve')

    try {
      await reviewsService.testReview({
        candidateId,
        vote: 1,
      })
      toast.success(`${t('reviewer.toast_approved')} ${currentCandidate.code}`)
    } catch (err) {
      console.warn('[CandidateReviewPage] testReview failed, trying fallback vote:', err)
      try {
        await reviewsService.castVote(candidateId, { vote: 1 })
        toast.success(`${t('reviewer.toast_approved')} ${currentCandidate.code}`)
      } catch (err2) {
        console.warn('[CandidateReviewPage] API vote failed:', err2)
      }
    } finally {
      setIsSubmitting(false)
      setSubmittingAction(null)
    }

    setSessionHistory((prev) => [
      {
        id: candidateId,
        candidateId,
        signCode: currentCandidate.code,
        signName: currentCandidate.suggestedName,
        action: 'Approved',
        timestamp: new Date().toLocaleTimeString('vi-VN'),
        mode: 'candidate',
      },
      ...prev,
    ])

    setCandidates((prev) =>
      prev.map((c) => (c.id === candidateId ? { ...c, status: 'Approved' } : c))
    )

    setCurrentIndex((i) => i + 1)
  }, [currentCandidate, isSubmitting, t, toast])

  // 2. Decline Handler (uses testReview with fallback to castVote)
  const handleConfirmDecline = useCallback(
    async (reason: string, detail?: string) => {
      if (!currentCandidate || isSubmitting) return
      const candidateId = currentCandidate.id
      setIsSubmitting(true)
      setSubmittingAction('reject')

      try {
        await reviewsService.testReview({
          candidateId,
          vote: -1,
          declineReason: reason,
          declineNote: detail,
        })
        toast.error(`${t('reviewer.toast_rejected')} ${candidateId.slice(0, 8)}`)
      } catch (err) {
        console.warn('[CandidateReviewPage] testReview decline failed, trying fallback:', err)
        try {
          await reviewsService.castVote(candidateId, {
            vote: -1,
            declineReason: reason,
            declineNote: detail,
          })
          toast.error(`${t('reviewer.toast_rejected')} ${candidateId.slice(0, 8)}`)
        } catch (err2) {
          console.warn('[CandidateReviewPage] API decline failed:', err2)
        }
      } finally {
        setIsSubmitting(false)
        setSubmittingAction(null)
        setShowDeclineModal(false)
      }

      setSessionHistory((prev) => [
        {
          id: candidateId,
          candidateId,
          signCode: currentCandidate.code,
          signName: currentCandidate.suggestedName,
          action: 'Rejected',
          timestamp: new Date().toLocaleTimeString('vi-VN'),
          details: detail ? `${reason}: ${detail}` : reason,
          mode: 'candidate',
        },
        ...prev,
      ])

      setCandidates((prev) =>
        prev.map((c) => (c.id === candidateId ? { ...c, status: 'Rejected' } : c))
      )

      setCurrentIndex((i) => i + 1)
    },
    [currentCandidate, isSubmitting, t, toast]
  )

  // 3. Skip Handler (Skip current sign)
  const handleSkip = useCallback(async () => {
    if (!currentCandidate || isSubmitting) return
    const candidateId = currentCandidate.id
    setIsSubmitting(true)
    setSubmittingAction('skip')

    try {
      await reviewsService.skipCandidate(candidateId)
      toast.info(t('reviewer.toast_skipped'))
    } catch (err) {
      console.warn('[CandidateReviewPage] API skip failed:', err)
    } finally {
      setIsSubmitting(false)
      setSubmittingAction(null)
    }

    setSessionHistory((prev) => [
      {
        id: candidateId,
        candidateId,
        signCode: currentCandidate.code,
        signName: currentCandidate.suggestedName,
        action: 'Skipped',
        timestamp: new Date().toLocaleTimeString('vi-VN'),
        mode: 'candidate',
      },
      ...prev,
    ])

    setCurrentIndex((i) => i + 1)
  }, [currentCandidate, isSubmitting, t, toast])

  // 4. Suggest Corrected Sign from Catalog Picker or Quick Chips
  const handleSelectCorrectedSign = useCallback(
    async (signCode: string, signTypeId?: number, signObj?: BackendCatalogSignType) => {
      if (!currentCandidate || isSubmitting) return
      setShowCatalogModal(false)
      setIsSubmitting(true)
      setSubmittingAction('approve')

      const resolvedSignTypeId = signTypeId ?? (signObj?.id || 102)
      const resolvedName = signObj?.nameVi || currentCandidate.suggestedName

      try {
        await reviewsService.testReview({
          candidateId: currentCandidate.id,
          vote: -1,
          suggestedSignTypeId: resolvedSignTypeId,
          declineReason: 'Incorrect Sign Type',
          declineNote: `Corrected to ${signCode} (${resolvedName})`,
        })
        toast.success(`${t('reviewer.toast_corrected')} ${signCode}`)
      } catch (err) {
        console.warn('[CandidateReviewPage] testReview suggest failed, trying fallback:', err)
        try {
          await reviewsService.castVote(currentCandidate.id, {
            vote: -1,
            suggestedSignTypeId: resolvedSignTypeId,
            declineReason: 'Incorrect Sign Type',
            declineNote: `Corrected to ${signCode} (${resolvedName})`,
          })
          toast.success(`${t('reviewer.toast_corrected')} ${signCode}`)
        } catch (err2) {
          console.warn('[CandidateReviewPage] API suggest vote failed:', err2)
        }
      } finally {
        setIsSubmitting(false)
        setSubmittingAction(null)
      }

      setSessionHistory((prev) => [
        {
          id: currentCandidate.id,
          candidateId: currentCandidate.id,
          signCode,
          signName: resolvedName,
          action: 'Corrected',
          timestamp: new Date().toLocaleTimeString('vi-VN'),
          details: `Corrected to ${signCode}`,
          mode: 'candidate',
        },
        ...prev,
      ])

      setCandidates((prev) =>
        prev.map((c) =>
          c.id === currentCandidate.id
            ? { ...c, status: 'Approved', code: signCode, suggestedName: resolvedName }
            : c
        )
      )

      setCurrentIndex((i) => i + 1)
    },
    [currentCandidate, isSubmitting, t, toast]
  )

  // 5. Flag / Report Submission
  const buildAutoMissingSignReportPayload = (params: {
    candidateId: string
    address?: string | null
    latitude?: number | null
    longitude?: number | null
    aiTitle?: string | null
    customNote?: string | null
  }) => {
    const shortId = params.candidateId.slice(0, 6).toUpperCase()
    const note = params.customNote?.trim() || ''
    const cleanAddress = params.address?.trim() || ''
    const hasCoords =
      params.latitude != null &&
      params.longitude != null &&
      Number.isFinite(params.latitude) &&
      Number.isFinite(params.longitude)
    const coordText = hasCoords
      ? `${params.latitude!.toFixed(4)}, ${params.longitude!.toFixed(4)}`
      : ''
    const locationLabel = cleanAddress || coordText

    let proposedName = note
      ? note
      : locationLabel
        ? `Biển mới tại ${locationLabel}`
        : 'Biển mới ngoài danh mục'

    if (proposedName.length > 255) {
      proposedName = proposedName.slice(0, 255).trim()
    }

    let description = note
    if (!description) {
      const rawAiTitle = params.aiTitle?.trim() || ''
      const aiLabel =
        rawAiTitle && rawAiTitle.toLowerCase() !== 'unidentified sign' ? rawAiTitle : ''

      const parts = [
        locationLabel
          ? `Reviewer báo cáo biển báo chưa có trong danh mục tại ${locationLabel}.`
          : 'Reviewer báo cáo biển báo thực tế chưa có trong danh mục.',
        aiLabel ? `AI nhận diện: ${aiLabel}.` : '',
        `Mã Candidate #${shortId}.`,
      ].filter(Boolean)

      description = parts.join(' ')
    }

    return {
      candidateId: params.candidateId,
      proposedName,
      description,
    }
  }

  const handleConfirmFlag = useCallback(
    async (reason: FlagReasonCode, notes: string, issueType?: MobileReportIssueType) => {
      if (!currentCandidate || isSubmitting) return
      const candidateId = currentCandidate.id
      setIsSubmitting(true)
      setSubmittingAction('flag')

      let historyDetails = `${reason}: ${notes}`

      try {
        if (issueType === 'missing_type') {
          const aiTitle = [currentCandidate.code, currentCandidate.suggestedName]
            .filter(Boolean)
            .join(' - ')
          const autoReport = buildAutoMissingSignReportPayload({
            candidateId,
            address: currentCandidate.roadName,
            latitude: currentCandidate.lat,
            longitude: currentCandidate.lng,
            aiTitle,
            customNote: notes,
          })
          await catalogService.proposeNewSign(autoReport)
          historyDetails = autoReport.description
          toast.success(
            t('reviewer.toast_reported_missing_type')
          )
        } else {
          const cleanNote = notes.trim() || 'Reported by reviewer'
          await reviewsService.reportCandidate(candidateId, {
            reason: cleanNote,
          })
          historyDetails = cleanNote
          toast.warning(`${t('reviewer.toast_flagged')} ${currentCandidate.code}`)
        }
      } catch (err) {
        console.warn('[CandidateReviewPage] API report failed:', err)
      } finally {
        setIsSubmitting(false)
        setSubmittingAction(null)
        setShowFlagModal(false)
      }

      setSessionHistory((prev) => [
        {
          id: candidateId,
          candidateId,
          signCode: currentCandidate.code,
          signName: currentCandidate.suggestedName,
          action: 'Flagged',
          timestamp: new Date().toLocaleTimeString('vi-VN'),
          details: historyDetails,
          mode: 'candidate',
        },
        ...prev,
      ])

      setCandidates((prev) =>
        prev.map((c) => (c.id === candidateId ? { ...c, status: 'Flagged' } : c))
      )

      setCurrentIndex((i) => i + 1)
    },
    [currentCandidate, isSubmitting, t, toast]
  )

  // 6. Undo Last Review (Workspace view)
  const handleUndo = useCallback(async () => {
    if (sessionHistory.length === 0) return
    const lastItem = sessionHistory[0]

    try {
      await reviewsService.undoVote(lastItem.candidateId)
    } catch {
      // Offline fallback
    }

    setSessionHistory((prev) => prev.slice(1))
    setCandidates((prev) =>
      prev.map((c) => (c.id === lastItem.candidateId ? { ...c, status: 'Pending' } : c))
    )
    if (currentIndex > 0) {
      setCurrentIndex((i) => i - 1)
    }
    toast.info(`${t('reviewer.toast_undone')} ${lastItem.signCode}`)
  }, [currentIndex, sessionHistory, t, toast])

  // 7. Undo item directly from Submission Summary View list
  const handleUndoSummaryItem = useCallback(
    async (candidateId: string) => {
      try {
        await reviewsService.undoVote(candidateId)
      } catch (err) {
        console.warn('[CandidateReviewPage] Undo summary item failed:', err)
      }

      setSessionHistory((prev) => prev.filter((item) => item.candidateId !== candidateId))
      setCandidates((prev) =>
        prev.map((c) => (c.id === candidateId ? { ...c, status: 'Pending' } : c))
      )
      toast.info(t('reviewer.toast_undone'))
    },
    [t, toast]
  )

  // 8. Next Batch Handler (from Submission Summary View)
  const handleNextBatch = useCallback(async () => {
    setIsLoading(true)
    try {
      const res = await reviewsService.testAssign()
      if (res?.assignedCount) {
        toast.success(t('reviewer.toast_batch_loaded'))
      }
    } catch {
      // fallback
    }
    setSessionHistory([])
    setCurrentIndex(0)
    handleRefreshQueue()
  }, [handleRefreshQueue, t, toast])

  // Keyboard Hotkeys Engine
  const isModalOpen = showCatalogModal || showFlagModal || showDeclineModal || showGuideModal
  useReviewHotkeys(
    {
      onApprove: () => !isGpsBlocked && handleApprove(),
      onReject: () => !isSubmitting && !isGpsBlocked && setShowDeclineModal(true),
      onSuggest: () => !isSubmitting && !isGpsBlocked && setShowCatalogModal(true),
      onSkip: handleSkip,
      onFlag: () => !isSubmitting && !isGpsBlocked && setShowFlagModal(true),
      onToggleView: () => setActiveView((v) => (v === 'crop' ? 'context' : 'crop')),
      onUndo: handleUndo,
      onOpenGuide: () => setShowGuideModal(true),
    },
    !isModalOpen && Boolean(currentCandidate) && !isSubmitting
  )

  return (
    <div className="min-h-screen pb-12 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        <PageHeader
          title={
            <span className="inline-flex items-center gap-3 flex-wrap">
              <button
                type="button"
                onClick={() => navigate('/review/bounty?tab=claimed')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border tracking-normal transition-colors cursor-pointer ${
                  isDark
                    ? 'bg-white/5 border-white/10 text-gray-200 hover:bg-white/10'
                    : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50 shadow-xs'
                }`}
              >
                <ArrowLeft size={15} weight="bold" />
                <span>{t('reviewer.bounty.btn_back')}</span>
              </button>
              <span>{t('reviewer.title_page')}</span>
            </span>
          }
          actions={
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRefreshQueue}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                  isDark
                    ? 'bg-white/5 hover:bg-white/10 border-white/10 text-gray-300'
                    : 'bg-white hover:bg-gray-100 border-gray-200 text-gray-700 shadow-xs'
                }`}
              >
                <ClockCounterClockwise size={15} />
                <span>{t('reviewer.btn_refresh_queue')}</span>
              </button>
            </div>
          }
        />

        {/* Sleek Mobile-like Queue Progress Bar */}
        {candidates.length > 0 && currentCandidate && (
          <div
            className={`space-y-2 p-3.5 sm:p-4 rounded-2xl border transition-colors ${
              isDark ? 'bg-[#071317] border-white/10' : 'bg-white border-gray-200 shadow-xs'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-mono font-bold">
              <span className="text-gray-600 dark:text-gray-400">
                {t('reviewer.queue_progress_label')}{' '}
                <strong className="text-gray-900 dark:text-white">{currentIndex + 1}</strong> / {candidates.length} {t('reviewer.queue_progress_unit')}
              </span>
              <span className="text-[#007b8b] dark:text-[#00c4de] font-black">
                {Math.round(((currentIndex + 1) / candidates.length) * 100)}%
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-gray-100 dark:bg-white/10 overflow-hidden">
              <div
                className="h-full bg-[#007b8b] dark:bg-[#00c4de] transition-all duration-300 rounded-full"
                style={{ width: `${Math.round(((currentIndex + 1) / candidates.length) * 100)}%` }}
              />
            </div>
          </div>
        )}

        {isLoading ? (
          <div className="h-96 flex flex-col items-center justify-center gap-3">
            <div className="w-8 h-8 border-4 border-[#00c4de] border-t-transparent rounded-full animate-spin" />
            <p className="text-xs text-gray-500 font-medium">
              {t('reviewer.queue_loading')}
            </p>
          </div>
        ) : currentCandidate ? (
          <CandidateWorkspaceCard
            key={currentCandidate.id}
            candidate={currentCandidate}
            extraMeta={extraMetaById[currentCandidate.id]}
            currentIndex={currentIndex}
            totalCandidates={candidates.length}
            activeView={activeView}
            isDark={isDark}
            onViewChange={setActiveView}
            onDecision={(act) => (act === 'approve' ? handleApprove() : setShowDeclineModal(true))}
            onOpenDecline={() => setShowDeclineModal(true)}
            onSkip={handleSkip}
            onOpenFlag={() => setShowFlagModal(true)}
            onOpenCatalog={() => setShowCatalogModal(true)}
            onQuickCorrect={handleSelectCorrectedSign}
            onUndo={handleUndo}
            canUndo={sessionHistory.length > 0 && !isSubmitting}
            onOpenGuide={() => setShowGuideModal(true)}
            isSubmitting={isSubmitting}
            submittingAction={submittingAction}
            onGpsBlockedChange={setIsGpsBlocked}
          />
        ) : sessionHistory.length > 0 ? (
          <SubmissionSummaryView
            historyItems={sessionHistory}
            isDark={isDark}
            onNextBatch={handleNextBatch}
            onRecheckSubmission={() => setCurrentIndex(0)}
            onUndoItem={handleUndoSummaryItem}
          />
        ) : (
          <div
            className={`py-16 px-6 text-center rounded-2xl border space-y-4 ${
              isDark ? 'bg-[#071317] border-white/10' : 'bg-white border-gray-200'
            }`}
          >
            <div className="max-w-md mx-auto space-y-1">
              <h3 className="text-base font-bold text-gray-900 dark:text-white">
                {t('reviewer.queue_empty_title')}
              </h3>
              <p className="text-xs text-gray-500 leading-relaxed">
                {t('reviewer.queue_empty_desc')}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={handleRefreshQueue}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  isDark
                    ? 'bg-white/5 hover:bg-white/10 border-white/10 text-[#00c4de]'
                    : 'bg-gray-50 hover:bg-gray-100 border-gray-200 text-[#007b8b]'
                }`}
              >
                <ClockCounterClockwise size={15} />
                <span>{t('reviewer.btn_check_queue_again')}</span>
              </button>
            </div>
          </div>
        )}

        {/* Modal: Decline with mobile reasons */}
        {currentCandidate && (
          <DeclineCandidateModal
            isOpen={showDeclineModal}
            onClose={() => !isSubmitting && setShowDeclineModal(false)}
            candidateId={currentCandidate.id}
            signCode={currentCandidate.code}
            isDark={isDark}
            onConfirmDecline={handleConfirmDecline}
            onSelectRemedySign={(code) => {
              setShowDeclineModal(false)
              void handleSelectCorrectedSign(code)
            }}
            onOpenCatalog={() => setShowCatalogModal(true)}
            isSubmitting={isSubmitting && submittingAction === 'reject'}
          />
        )}

        {/* Modal: QCVN 41 Catalog Picker (Live Backend API) */}
        <ReviewerCatalogModal
          isOpen={showCatalogModal}
          isDark={isDark}
          onClose={() => setShowCatalogModal(false)}
          onSelectSign={handleSelectCorrectedSign}
          onOpenNewSignModal={() => setShowProposeModal(true)}
        />

        {/* Modal: Propose Missing Sign */}
        <ProposeSignModal
          isOpen={showProposeModal}
          onClose={() => setShowProposeModal(false)}
          isDark={isDark}
        />

        {/* Modal: Flag / Report */}
        {currentCandidate && (
          <FlagCandidateModal
            isOpen={showFlagModal}
            onClose={() => !isSubmitting && setShowFlagModal(false)}
            candidateId={currentCandidate.id}
            signCode={currentCandidate.code}
            onConfirmFlag={handleConfirmFlag}
            isSubmitting={isSubmitting && submittingAction === 'flag'}
          />
        )}

        {/* Modal: Review Guide & Hotkeys */}
        <ReviewGuideModal
          isOpen={showGuideModal}
          onClose={() => setShowGuideModal(false)}
          isDark={isDark}
        />
      </div>
    </div>
  )
}

export default CandidateReviewPage
