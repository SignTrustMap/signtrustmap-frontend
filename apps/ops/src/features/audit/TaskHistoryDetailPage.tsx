import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import i18n from '@/i18n'
import { auditService, type TaskHistoryDetailResponse } from '@/api/services/audit.service'
import {
  CircleNotch,
  Clock,
  Camera,
  CheckCircle,
  XCircle,
  ChatText,
} from '@phosphor-icons/react'

const AUDIT_RETURN_STORAGE_KEY = 'stm_ops_audit_return'

function getSavedReturnUrl(stateBackTo?: string): string {
  if (stateBackTo && stateBackTo.startsWith('/audit-logs')) return stateBackTo
  try {
    const saved = sessionStorage.getItem(AUDIT_RETURN_STORAGE_KEY)
    if (saved && saved.startsWith('/audit-logs')) return saved
  } catch {
    // Ignore storage errors
  }
  return '/audit-logs?tab=task_history'
}

function formatDateTime(value?: string | null): string {
  if (!value) return '—'
  const d = new Date(value)
  if (isNaN(d.getTime())) return String(value)
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  const mo = String(d.getMonth() + 1).padStart(2, '0')
  const yyyy = d.getFullYear()
  return `${hh}:${mm} • ${dd}/${mo}/${yyyy}`
}

function getEventTypeLabel(eventType: string): string {
  const map: Record<string, string> = {
    TASK_CREATED: i18n.t('ops:audit_i18n.event_task_created'),
    EVIDENCE_SUBMITTED: i18n.t('ops:audit_i18n.event_evidence_submitted'),
    RECAPTURE_REQUESTED: i18n.t('ops:audit_i18n.event_recapture_requested'),
    REVIEW_DECIDED: i18n.t('ops:audit_i18n.event_review_decided'),
    TASK_FINALIZED: i18n.t('ops:audit_i18n.event_task_finalized'),
  }
  return map[eventType] || eventType
}

function getActorRoleLabel(role: string | undefined): string {
  const r = (role || '').toUpperCase()
  if (r === 'SURVEYOR') return i18n.t('ops:audit_i18n.role_surveyor')
  if (r === 'REVIEWER') return i18n.t('ops:audit_i18n.role_reviewer')
  if (r === 'STAFF') return i18n.t('ops:audit_i18n.role_staff')
  if (r === 'ADMIN') return i18n.t('ops:audit_i18n.role_admin')
  return role || i18n.t('ops:audit_i18n.role_user')
}

function getVoteText(vote: number | undefined, decision: string | undefined): string {
  if (decision) {
    const d = decision.toUpperCase()
    if (d === 'UNCHANGED') return i18n.t('ops:audit_i18n.vote_unchanged')
    if (d === 'CHANGED') return i18n.t('ops:audit_i18n.vote_changed')
    if (d === 'REMOVED') return i18n.t('ops:audit_i18n.vote_removed')
    if (d === 'UNCLEAR') return i18n.t('ops:audit_i18n.vote_unclear')
    if (d === 'INVALID') return i18n.t('ops:audit_i18n.vote_invalid')
    return decision
  }
  if (vote === 1) return i18n.t('ops:audit_i18n.vote_approved')
  if (vote === -1) return i18n.t('ops:audit_i18n.vote_rejected')
  if (vote === 0) return i18n.t('ops:audit_i18n.vote_skipped')
  return '—'
}

export default function TaskHistoryDetailPage() {
  const { taskId } = useParams<{ taskId: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const { t, i18n: i18nHook } = useTranslation('ops')

  const stateObj = location.state as { backTo?: string } | null
  const backUrl = getSavedReturnUrl(stateObj?.backTo)

  const [detail, setDetail] = useState<TaskHistoryDetailResponse | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const fetchDetail = useCallback(async () => {
    if (!taskId) {
      setErrorMsg(t('ops:audit_i18n.task_id_not_found'))
      setIsLoading(false)
      return
    }

    setIsLoading(true)
    setErrorMsg(null)
    try {
      const res = await auditService.getTaskHistoryDetail(taskId)
      setDetail(res)
    } catch (err: any) {
      setErrorMsg(
        err?.message || t('ops:audit_i18n.load_task_history_error')
      )
    } finally {
      setIsLoading(false)
    }
  }, [taskId, t])

  useEffect(() => {
    fetchDetail()
  }, [fetchDetail])

  const signCode = detail?.task?.signCode || detail?.task?.sign_code
  const signName = detail?.task
    ? i18nHook.language?.startsWith('en')
      ? detail.task.nameEn || detail.task.nameVi
      : detail.task.nameVi || detail.task.nameEn
    : undefined
  const taskTypeLabel =
    detail?.taskType === 'REVALIDATION'
      ? t('ops:audit_i18n.task_type_revalidation')
      : t('ops:audit_i18n.task_type_candidate')

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto w-full text-left space-y-6">
      <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl shadow-xs overflow-hidden text-xs text-gray-800 dark:text-gray-200">
        {/* Header Bar */}
        <div className="px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 dark:border-white/10">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => navigate(backUrl)}
              className="px-2.5 py-1 rounded-lg border border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 text-xs font-bold text-gray-700 dark:text-gray-300 transition-colors cursor-pointer"
            >
              ← {t('ops:audit_i18n.back')}
            </button>

            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold text-gray-900 dark:text-white truncate">
                {t('ops:audit_i18n.task_execution_history')}
              </h1>
              {taskId && (
                <p className="text-[11px] font-mono text-gray-500 dark:text-gray-400 truncate">
                  #{taskId}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-6">
          {isLoading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-gray-400">
              <CircleNotch size={24} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
              <span>{t('ops:audit_i18n.loading_timeline')}</span>
            </div>
          ) : errorMsg ? (
            <div className="py-10 px-4 text-center space-y-3">
              <div className="p-4 rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50/70 dark:bg-red-950/20 text-red-700 dark:text-red-300 max-w-lg mx-auto">
                {errorMsg}
              </div>
              <div className="flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => navigate(backUrl)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-white/10 border border-gray-200 dark:border-white/15 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-white/15 cursor-pointer"
                >
                  {t('ops:audit_i18n.back_to_audit_logs')}
                </button>
                <button
                  type="button"
                  onClick={fetchDetail}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-[#007b8b] hover:bg-[#00606d] text-white cursor-pointer"
                >
                  {t('ops:audit_i18n.retry')}
                </button>
              </div>
            </div>
          ) : detail ? (
            <>
              {/* Summary & Primary Actors */}
              <div className="p-4 rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50/60 dark:bg-white/[0.02] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <span className="text-[10px] font-bold uppercase tracking-wide text-[#007b8b] dark:text-[#00c4de]">
                      {taskTypeLabel}
                    </span>
                    <h4 className="text-sm font-bold text-gray-900 dark:text-white">
                      {signCode ? `${signCode} • ` : ''}
                      {signName || t('ops:audit_i18n.traffic_sign')}
                    </h4>
                  </div>
                  {detail.status && (
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-white dark:bg-white/10 border border-gray-200 dark:border-white/15 text-gray-700 dark:text-gray-200">
                      {detail.status}
                    </span>
                  )}
                </div>
              </div>

              {/* Unified Timeline */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wide flex items-center gap-1.5">
                  <Clock size={14} className="text-[#007b8b] dark:text-[#00c4de]" />
                  <span>{t('ops:audit_i18n.timeline')}</span>
                </h4>

                {detail.timeline?.length ? (
                  <div>
                    {detail.timeline.map((ev, idx) => {
                      const isLast = idx === detail.timeline.length - 1
                      return (
                        <div key={ev.eventId} className="relative pl-7 pb-2.5 last:pb-0">
                          {!isLast && (
                            <span
                              aria-hidden="true"
                              className="absolute left-[9px] top-[22px] bottom-[-22px] w-0.5 bg-gray-200 dark:bg-white/15"
                            />
                          )}
                          <span
                            aria-hidden="true"
                            className="absolute left-0 top-[12px] z-10 w-5 h-5 rounded-full bg-white dark:bg-[#0A171C] border border-[#007b8b]/30 dark:border-[#00c4de]/40 flex items-center justify-center shadow-2xs"
                          >
                            <span className="w-2 h-2 rounded-full bg-[#007b8b] dark:bg-[#00c4de]" />
                          </span>

                          <div className="p-3 rounded-xl border border-gray-200/80 dark:border-white/10 bg-white dark:bg-white/[0.02] space-y-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold text-gray-900 dark:text-white">
                                {getEventTypeLabel(ev.eventType)}
                              </span>
                              <span className="text-[11px] font-mono text-gray-500 dark:text-gray-400">
                                {formatDateTime(ev.timestamp)}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 text-[11px]">
                              <span className="font-semibold text-[#007b8b] dark:text-[#00c4de]">
                                {ev.actor?.fullName || t('ops:audit_i18n.system')}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-300 text-[10px] font-medium">
                                {getActorRoleLabel(ev.actorRole || ev.actor?.role)}
                              </span>
                              {ev.actor?.email && (
                                <span className="text-gray-400 font-mono">{ev.actor.email}</span>
                              )}
                            </div>

                            {ev.description && (
                              <p className="text-xs text-gray-600 dark:text-gray-300 pt-0.5">
                                {ev.description}
                              </p>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {t('ops:audit_i18n.no_timeline_events')}
                  </p>
                )}
              </div>

              {/* Surveyor Requests & Submissions */}
              {detail.surveyorRequests?.length > 0 && (
                <div className="space-y-2.5">
                  <h4 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wide flex items-center gap-1.5">
                    <Camera size={14} className="text-amber-600 dark:text-amber-400" />
                    <span>
                      {t('ops:audit_i18n.field_surveyors')}
                    </span>
                  </h4>

                  <div className="space-y-2">
                    {detail.surveyorRequests.map((req) => (
                        <div
                          key={req.id}
                          className="p-3 rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02] space-y-1.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-gray-900 dark:text-white">
                              {req.type === 'RECAPTURE_REQUEST'
                                ? t('ops:audit_i18n.activity_recapture_request')
                                : t('ops:audit_i18n.evidence_submission')}
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-gray-600 dark:text-gray-300">
                            <div>
                              <span className="text-gray-400">
                                {t('ops:audit_i18n.label_surveyor')}{' '}
                              </span>
                              <span className="font-semibold text-gray-800 dark:text-gray-100">
                                {req.surveyor?.fullName || req.surveyorName || '—'}
                              </span>
                            </div>
                            {req.reviewerName && (
                              <div>
                                <span className="text-gray-400">
                                  {t('ops:audit_i18n.label_requested_by')}{' '}
                                </span>
                                <span className="font-semibold text-gray-800 dark:text-gray-100">
                                  {req.reviewer?.fullName || req.reviewerName}
                                </span>
                              </div>
                            )}
                          </div>

                          {req.note && String(req.note).replace(/\s*\[ASSIGNED_SURVEYORS:[^\]]*\]/g, '').trim() && (
                            <p className="text-xs text-gray-700 dark:text-gray-300 flex items-start gap-1.5">
                              <ChatText size={13} className="text-gray-400 shrink-0 mt-0.5" />
                              <span>
                                {String(req.note).replace(/\s*\[ASSIGNED_SURVEYORS:[^\]]*\]/g, '').trim()}
                              </span>
                            </p>
                          )}

                          <div className="pt-1 text-[11px] text-gray-400">
                            <span>
                              {formatDateTime(req.submittedAt || req.requestedAt || req.completedAt)}
                            </span>
                          </div>
                        </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Reviews List */}
              {detail.reviews?.length > 0 && (
                <div className="space-y-2.5">
                  <h4 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wide flex items-center gap-1.5">
                    <CheckCircle size={14} className="text-emerald-600 dark:text-emerald-400" />
                    <span>{t('ops:audit_i18n.evaluated_reviewers')}</span>
                  </h4>

                  <div className="space-y-2">
                    {detail.reviews.map((rev) => {
                      const isPositive = rev.vote === 1 || rev.decision === 'UNCHANGED'
                      const isNegative = rev.vote === -1 || rev.decision === 'INVALID' || rev.decision === 'REMOVED'
                      return (
                        <div
                          key={rev.id}
                          className="p-3 rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02] space-y-1"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-gray-900 dark:text-white">
                                {rev.reviewer?.fullName || rev.reviewerName}
                              </span>
                              {rev.reviewerEmail && (
                                <span className="text-[11px] font-mono text-gray-400">
                                  {rev.reviewerEmail}
                                </span>
                              )}
                            </div>
                            <span
                              className={`inline-flex items-center gap-1 text-[11px] font-bold ${isPositive
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : isNegative
                                  ? 'text-red-600 dark:text-red-400'
                                  : 'text-gray-600 dark:text-gray-300'
                                }`}
                            >
                              {isNegative ? <XCircle size={13} /> : <CheckCircle size={13} />}
                              <span>{getVoteText(rev.vote, rev.decision)}</span>
                            </span>
                          </div>

                          {(rev.note || rev.declineNote || rev.declineReason) && (
                            <p className="text-xs text-gray-600 dark:text-gray-300">
                              {rev.note || rev.declineNote || rev.declineReason}
                            </p>
                          )}

                          <p className="text-[11px] text-gray-400 font-mono">
                            {formatDateTime(rev.reviewedAt || rev.decidedAt)}
                          </p>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  )
}
