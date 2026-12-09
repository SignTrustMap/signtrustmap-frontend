import { useState, useEffect, useCallback, useMemo } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { CircleNotch } from '@phosphor-icons/react'
import { useToast } from '@/context/ToastContext'
import {
  type AvailableSignOption,
  type MissingSignTypeReport,
  candidateRecaptureCache,
} from '@/data'
import {
  catalogService,
  normalizeRecaptureRequestSummary,
} from '@/api/services/catalog.service'
import {
  MissingSignInspectionModal,
  MissingSignMergeModal,
  MissingSignEscalateModal,
  MissingSignRejectModal,
  MissingSignRecaptureModal,
  type RecaptureReasonCode,
  type MissingRejectReasonKey,
} from './components'
import {
  mapBackendReportToMissingSign,
  NEW_TYPES_RETURN_STORAGE_KEY,
} from './missingSignMapper'

function getSavedReturnUrl(stateBackTo?: string): string {
  if (stateBackTo && stateBackTo.startsWith('/new-types')) return stateBackTo
  try {
    const saved = sessionStorage.getItem(NEW_TYPES_RETURN_STORAGE_KEY)
    if (saved && saved.startsWith('/new-types')) return saved
  } catch {
    // Ignore storage errors
  }
  return '/new-types'
}

export default function MissingSignDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const { t, i18n } = useTranslation('ops')
  const { success, error } = useToast()

  const stateObj = location.state as { report?: MissingSignTypeReport; backTo?: string } | null
  const backUrl = getSavedReturnUrl(stateObj?.backTo)

  const [report, setReport] = useState<MissingSignTypeReport | null>(stateObj?.report ?? null)
  const [isLoading, setIsLoading] = useState<boolean>(!stateObj?.report)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [availableSigns, setAvailableSigns] = useState<AvailableSignOption[]>([])
  const [isMergeModalOpen, setIsMergeModalOpen] = useState(false)
  const [isEscalateModalOpen, setIsEscalateModalOpen] = useState(false)
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false)
  const [isRecaptureModalOpen, setIsRecaptureModalOpen] = useState(false)

  const [selectedCatalogCode, setSelectedCatalogCode] = useState('')
  const [selectedSignTypeId, setSelectedSignTypeId] = useState<number | null>(null)
  const [catalogSearch, setCatalogSearch] = useState('')
  const [mergeNote, setMergeNote] = useState('')
  const [escalateNote, setEscalateNote] = useState('')
  const [rejectReasonKey, setRejectReasonKey] = useState<MissingRejectReasonKey>('reason_not_sign')
  const [isSubmittingRecapture, setIsSubmittingRecapture] = useState(false)

  const fetchReportDetail = useCallback(async () => {
    if (!id) {
      setLoadError(t('ops:catalog_pages.err_report_id_not_found'))
      setIsLoading(false)
      return
    }

    setIsLoading((prev) => (report ? prev : true))
    setLoadError(null)
    try {
      let page = 1
      let totalPages = 1
      let found: MissingSignTypeReport | null = null

      while (page <= totalPages && page <= 10) {
        const res = await catalogService.getMissingReports({ page, pageSize: 100 })
        const items = res?.items || []
        const matched = items.find((item: any) => String(item.id) === String(id))
        if (matched) {
          found = mapBackendReportToMissingSign(matched)
          break
        }
        totalPages = res?.totalPages || 1
        page += 1
      }

      if (!found) {
        throw new Error(t('ops:catalog_pages.err_missing_report_not_found'))
      }
      setReport(found)
    } catch (err: any) {
      if (!report) {
        setLoadError(
          err?.message || t('ops:catalog_pages.err_load_report_detail')
        )
      }
    } finally {
      setIsLoading(false)
    }
  }, [id, report, t])

  useEffect(() => {
    fetchReportDetail()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  useEffect(() => {
    catalogService
      .getAllSignTypes()
      .then((res) => {
        if (res && Array.isArray(res.items)) {
          setAvailableSigns(
            res.items.map((item) => ({
              id: item.id,
              code: item.signCode,
              codeTitle: `${item.signCode} - ${i18n.language?.startsWith('en') ? (item.nameEn || item.nameVi) : (item.nameVi || item.nameEn)}`,
              category: 'Other',
            }))
          )
        }
      })
      .catch(() => {})
  }, [])

  const filteredCatalogSigns = useMemo(() => {
    return availableSigns.filter(
      (s) =>
        s.code.toLowerCase().includes(catalogSearch.toLowerCase()) ||
        s.codeTitle.toLowerCase().includes(catalogSearch.toLowerCase())
    )
  }, [availableSigns, catalogSearch])

  async function handleMergeSubmit(overrideCode?: string, overrideSignTypeId?: number, noteOverride?: string) {
    if (!report) return
    const code = typeof overrideCode === 'string' ? overrideCode : selectedCatalogCode
    const signTypeId = typeof overrideSignTypeId === 'number' ? overrideSignTypeId : selectedSignTypeId
    const updatedId = report.id
    const finalNote =
      typeof noteOverride === 'string' && noteOverride.trim()
        ? noteOverride.trim()
        : mergeNote.trim()
          ? mergeNote.trim()
          : t('ops:catalog_pages.default_merge_note', { code })
    try {
      await catalogService.updateMissingReport(updatedId, {
        actionType: 'MERGE',
        mergedSignTypeId: signTypeId ?? undefined,
        staffNotes: finalNote,
      })
      success(t('missing_signs.toast_merged', { id: updatedId, code }))
      window.dispatchEvent(new CustomEvent('stm:refresh-badges'))
      navigate(backUrl)
    } catch (err: any) {
      console.error('Failed to merge missing report:', err)
      error(err?.message || t('ops:catalog_pages.err_merge_report'))
    } finally {
      setIsMergeModalOpen(false)
      setMergeNote('')
    }
  }

  async function handleEscalateSubmit(noteOverride?: string) {
    if (!report) return
    const updatedId = report.id
    const note = typeof noteOverride === 'string' && noteOverride.trim() ? noteOverride.trim() : (escalateNote || '').trim()
    if (!note) {
      error(t('ops:catalog_pages.err_escalate_note_required'))
      return
    }
    try {
      await catalogService.updateMissingReport(updatedId, {
        actionType: 'ESCALATE_ADMIN',
        staffNotes: note,
      })
      success(t('missing_signs.toast_escalated', { id: updatedId }))
      window.dispatchEvent(new CustomEvent('stm:refresh-badges'))
      navigate(backUrl)
    } catch (err: any) {
      console.error('Failed to escalate missing report:', err)
      error(err?.message || t('ops:catalog_pages.err_escalate_report'))
    } finally {
      setIsEscalateModalOpen(false)
      setEscalateNote('')
    }
  }

  async function handleRejectSubmit(reasonKeyOverride?: MissingRejectReasonKey) {
    if (!report) return
    const updatedId = report.id
    const key = reasonKeyOverride || rejectReasonKey
    const reasonText = t(`missing_signs.${key}`)
    try {
      await catalogService.updateMissingReport(updatedId, {
        actionType: 'REJECT',
        staffNotes: reasonText,
      })
      error(t('missing_signs.toast_rejected', { id: updatedId, reason: reasonText }))
      window.dispatchEvent(new CustomEvent('stm:refresh-badges'))
      navigate(backUrl)
    } catch (err: any) {
      console.error('Failed to reject report:', err)
      error(err?.message || t('ops:catalog_pages.err_reject_report'))
    } finally {
      setIsRejectModalOpen(false)
    }
  }

  async function handleRecaptureSubmit(reason: RecaptureReasonCode, note: string) {
    if (!report) return
    const reportId = report.id
    const candidateId = report.candidateId
    setIsSubmittingRecapture(true)
    try {
      const res: any = await catalogService.updateMissingReport(reportId, {
        actionType: 'REQUEST_RECAPTURE',
        staffNotes: note,
      })

      const rec = normalizeRecaptureRequestSummary(res?.recaptureRequest || res)
      if (candidateId && rec) {
        candidateRecaptureCache.set(candidateId, rec)
      } else if (candidateId) {
        candidateRecaptureCache.set(candidateId, {
          reason,
          note,
          createdAt: new Date().toISOString(),
        })
      }

      const assignedSurveyor = res?.assignedSurveyor || rec?.assignedSurveyor
      const surveyorName =
        assignedSurveyor?.fullName ||
        (rec?.surveyorId ? `#${rec.surveyorId.slice(0, 8)}` : null)

      if (surveyorName) {
        success(t('ops:catalog_pages.toast_recapture_assigned_named', { name: surveyorName, id: reportId.slice(0, 8) }))
      } else {
        success(t('ops:catalog_pages.toast_recapture_assigned', { id: reportId.slice(0, 8) }))
      }
      setIsRecaptureModalOpen(false)
      window.dispatchEvent(new CustomEvent('stm:refresh-badges'))
      navigate(backUrl)
    } catch (err: any) {
      console.error('Failed to request recapture:', err)
      error(err?.message || t('ops:catalog_pages.err_recapture_request'))
    } finally {
      setIsSubmittingRecapture(false)
    }
  }

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto w-full text-left space-y-6">
      {isLoading ? (
        <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl shadow-xs py-20 px-6 text-center space-y-3">
          <CircleNotch size={28} className="animate-spin text-[#007b8b] dark:text-[#00c4de] mx-auto" />
          <p className="text-xs text-neutral-500 font-medium">
            {t('ops:catalog_pages.loading_report_detail')}
          </p>
        </div>
      ) : loadError || !report ? (
        <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl shadow-xs py-14 px-6 text-center space-y-3">
          <h3 className="text-base font-extrabold text-gray-900 dark:text-white">
            {t('ops:catalog_pages.err_load_report_detail')}
          </h3>
          <p className="text-xs text-gray-600 dark:text-gray-400 max-w-md mx-auto">
            {loadError || t('ops:catalog_pages.report_not_found')}
          </p>
          <div className="flex items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => navigate(backUrl)}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-white/10 border border-gray-200 dark:border-white/15 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-white/15 cursor-pointer"
            >
              {t('ops:catalog_pages.back_to_list')}
            </button>
            <button
              type="button"
              onClick={fetchReportDetail}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-[#007b8b] hover:bg-[#00606d] text-white cursor-pointer"
            >
              {t('ops:catalog_pages.retry')}
            </button>
          </div>
        </div>
      ) : (
        <MissingSignInspectionModal
          isPage
          report={report}
          onClose={() => navigate(backUrl)}
          onOpenMerge={(note?: string) => {
            setMergeNote(note || '')
            if (report.similarCatalogEntries?.[0]) {
              setSelectedCatalogCode(report.similarCatalogEntries[0])
            }
            setIsMergeModalOpen(true)
          }}
          onOpenEscalate={() => setIsEscalateModalOpen(true)}
          onOpenReject={() => setIsRejectModalOpen(true)}
          onOpenIncomplete={() => setIsRecaptureModalOpen(true)}
          onDirectEscalate={handleEscalateSubmit}
          onDirectReject={handleRejectSubmit}
          onDirectRecapture={handleRecaptureSubmit}
        />
      )}

      <MissingSignMergeModal
        isOpen={isMergeModalOpen}
        selectedReport={report}
        selectedCatalogCode={selectedCatalogCode}
        initialNote={mergeNote}
        catalogSearch={catalogSearch}
        filteredCatalogSigns={filteredCatalogSigns}
        onClose={() => setIsMergeModalOpen(false)}
        onCatalogSearchChange={setCatalogSearch}
        onSelectCatalogCode={(code, idVal) => {
          setSelectedCatalogCode(code)
          if (idVal) setSelectedSignTypeId(idVal)
        }}
        onSubmit={handleMergeSubmit}
      />

      <MissingSignEscalateModal
        isOpen={isEscalateModalOpen}
        selectedReport={report}
        escalateNote={escalateNote}
        onClose={() => setIsEscalateModalOpen(false)}
        onEscalateNoteChange={setEscalateNote}
        onSubmit={handleEscalateSubmit}
      />

      <MissingSignRejectModal
        isOpen={isRejectModalOpen}
        selectedReport={report}
        rejectReasonKey={rejectReasonKey}
        onClose={() => setIsRejectModalOpen(false)}
        onRejectReasonChange={setRejectReasonKey}
        onSubmit={handleRejectSubmit}
      />

      <MissingSignRecaptureModal
        isOpen={isRecaptureModalOpen}
        selectedReport={report}
        onClose={() => setIsRecaptureModalOpen(false)}
        onSubmit={handleRecaptureSubmit}
        isSubmitting={isSubmittingRecapture}
      />
    </div>
  )
}
