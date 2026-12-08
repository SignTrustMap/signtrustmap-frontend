import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { CircleNotch, Copy, Check } from '@phosphor-icons/react'
import { auditService, type AuditLogRecord } from '@/api/services/audit.service'
import {
  UserIdentityButton,
  UserProfileDetailModal,
} from '@/components/common/UserProfileDetailModal'
import type { UserProfileSummary } from '@/api/services/user.service'
import {
  formatFullDate,
  getActionConfig,
  formatResourceName,
  formatIpAddress,
  renderValuesCard,
} from './auditFormatters'

const AUDIT_RETURN_STORAGE_KEY = 'stm_ops_audit_return'

function getSavedReturnUrl(stateBackTo?: string): string {
  if (stateBackTo && stateBackTo.startsWith('/audit-logs')) return stateBackTo
  try {
    const saved = sessionStorage.getItem(AUDIT_RETURN_STORAGE_KEY)
    if (saved && saved.startsWith('/audit-logs')) return saved
  } catch {
    // Ignore storage errors
  }
  return '/audit-logs'
}

export default function AuditLogDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const { i18n } = useTranslation('ops')
  const isEn = i18n.language?.startsWith('en')

  const stateObj = location.state as { log?: AuditLogRecord; backTo?: string } | null
  const backUrl = getSavedReturnUrl(stateObj?.backTo)

  const [log, setLog] = useState<AuditLogRecord | null>(stateObj?.log ?? null)
  const [isLoading, setIsLoading] = useState<boolean>(!stateObj?.log)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [copiedId, setCopiedId] = useState(false)
  const [copiedResourceId, setCopiedResourceId] = useState(false)
  const [inspectingUser, setInspectingUser] = useState<{
    id: string
    summary?: UserProfileSummary
  } | null>(null)

  const fetchLogDetail = useCallback(async () => {
    if (!id) {
      setLoadError(isEn ? 'Log ID not found' : 'Không tìm thấy mã nhật ký')
      setIsLoading(false)
      return
    }

    setIsLoading((prev) => (log ? prev : true))
    setLoadError(null)
    try {
      let page = 1
      let matched: AuditLogRecord | undefined
      let totalPages = 1

      while (page <= totalPages && page <= 10) {
        const res = await auditService.getAuditLogs({ page, pageSize: 100 })
        const items = res?.items || []
        matched = items.find((item) => String(item.id) === String(id))
        if (matched) break
        totalPages = res?.totalPages || 1
        page += 1
      }

      if (!matched) {
        throw new Error(isEn ? 'Audit log not found' : 'Không tìm thấy bản ghi nhật ký')
      }
      setLog(matched)
    } catch (err: any) {
      if (!log) {
        setLoadError(
          err?.message || (isEn ? 'Could not load activity details' : 'Không thể tải chi tiết hoạt động')
        )
      }
    } finally {
      setIsLoading(false)
    }
  }, [id, isEn, log])

  useEffect(() => {
    if (!stateObj?.log) {
      fetchLogDetail()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const actionCfg = getActionConfig(log?.action)
  const reasonText =
    log?.new_values && typeof log.new_values === 'object'
      ? log.new_values.reason || log.new_values.note || null
      : null

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto w-full text-left space-y-6">
      <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl shadow-xs overflow-hidden">
        {/* Header Bar */}
        <div className="px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 dark:border-white/10">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => navigate(backUrl)}
              className="px-2.5 py-1 rounded-lg border border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 text-xs font-bold text-gray-700 dark:text-gray-300 transition-colors cursor-pointer"
            >
              ← {isEn ? 'Back' : 'Quay lại'}
            </button>

            <h1 className="text-base sm:text-lg font-extrabold text-gray-900 dark:text-white truncate">
              {isEn ? 'Activity Details' : 'Chi tiết hoạt động'}
            </h1>

            {log && (
              <span className={`text-xs font-semibold ${actionCfg.textColor}`}>
                • {isEn ? actionCfg.labelEn : actionCfg.labelVi}
              </span>
            )}
          </div>
        </div>

        {isLoading ? (
          <div className="py-16 px-6 text-center space-y-3">
            <CircleNotch size={28} className="animate-spin text-[#007b8b] dark:text-[#00c4de] mx-auto" />
            <p className="text-xs text-neutral-500 font-medium">
              {isEn ? 'Loading activity details...' : 'Đang tải chi tiết hoạt động...'}
            </p>
          </div>
        ) : loadError || !log ? (
          <div className="py-12 px-6 text-center space-y-3">
            <h3 className="text-base font-extrabold text-gray-900 dark:text-white">
              {isEn ? 'Unable to load activity details' : 'Không thể tải chi tiết hoạt động'}
            </h3>
            <p className="text-xs text-gray-600 dark:text-gray-400 max-w-md mx-auto">
              {loadError || (isEn ? 'Audit log entry not found.' : 'Không tìm thấy bản ghi nhật ký.')}
            </p>
            <div className="flex items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => navigate(backUrl)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-white/10 border border-gray-200 dark:border-white/15 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-white/15 cursor-pointer"
              >
                {isEn ? 'Back to audit logs' : 'Quay lại nhật ký'}
              </button>
              <button
                type="button"
                onClick={fetchLogDetail}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-[#007b8b] hover:bg-[#00606d] text-white cursor-pointer"
              >
                {isEn ? 'Retry' : 'Thử lại'}
              </button>
            </div>
          </div>
        ) : (
          <div className="p-5 sm:p-6 space-y-6 text-xs text-gray-800 dark:text-gray-200">
            {/* 1. Key-Value Specs Card */}
            <div className="rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02] divide-y divide-gray-200/60 dark:divide-white/5 text-xs">
              {/* Audit Log ID */}
              <div className="flex items-center justify-between py-2.5 px-4 gap-3">
                <span className="text-gray-500 dark:text-gray-400">
                  {isEn ? 'Log ID:' : 'Mã nhật ký:'}
                </span>
                <div className="flex items-center gap-1.5 font-mono">
                  <span className="font-semibold text-gray-800 dark:text-gray-200">
                    #{log.id}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(log.id)
                      setCopiedId(true)
                      setTimeout(() => setCopiedId(false), 2000)
                    }}
                    className="text-gray-400 hover:text-gray-700 dark:hover:text-white cursor-pointer ml-1"
                    title={isEn ? 'Copy log ID' : 'Sao chép mã log'}
                  >
                    {copiedId ? (
                      <Check size={12} className="text-emerald-500" />
                    ) : (
                      <Copy size={12} />
                    )}
                  </button>
                </div>
              </div>

              {/* Actor */}
              <div className="flex items-center justify-between py-2.5 px-4 gap-3">
                <span className="text-gray-500 dark:text-gray-400">
                  {isEn ? 'Actor:' : 'Người thực hiện:'}
                </span>
                <div className="flex items-center gap-1.5 font-mono">
                  {log.user_id ? (
                    <UserIdentityButton
                      userId={log.user_id}
                      isEn={isEn}
                      onOpenProfile={(userId, summary) =>
                        setInspectingUser({ id: userId, summary: summary ?? undefined })
                      }
                      className="font-semibold text-gray-800 dark:text-gray-200"
                    />
                  ) : (
                    <span className="font-semibold text-gray-800 dark:text-gray-200">
                      {isEn ? 'System Daemon' : 'Hệ thống tự động'}
                    </span>
                  )}
                </div>
              </div>

              {/* Target Resource */}
              <div className="flex items-center justify-between py-2.5 px-4 gap-3">
                <span className="text-gray-500 dark:text-gray-400">
                  {isEn ? 'Target resource:' : 'Đối tượng tác động:'}
                </span>
                <div className="flex items-center gap-1.5 font-mono">
                  <span className="font-semibold text-gray-800 dark:text-gray-200">
                    {formatResourceName(log.resource_name, isEn)}
                  </span>
                  {log.resource_id && (
                    <>
                      <span className="text-gray-400">•</span>
                      <span className="text-gray-600 dark:text-gray-300">
                        #{log.resource_id}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(log.resource_id!)
                          setCopiedResourceId(true)
                          setTimeout(() => setCopiedResourceId(false), 2000)
                        }}
                        className="text-gray-400 hover:text-gray-700 dark:hover:text-white cursor-pointer ml-1"
                        title={isEn ? 'Copy UUID' : 'Sao chép mã'}
                      >
                        {copiedResourceId ? (
                          <Check size={12} className="text-emerald-500" />
                        ) : (
                          <Copy size={12} />
                        )}
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* IP Address */}
              <div className="flex items-center justify-between py-2.5 px-4 gap-3">
                <span className="text-gray-500 dark:text-gray-400">
                  {isEn ? 'IP Address:' : 'Địa chỉ IP:'}
                </span>
                <span className="font-mono text-gray-800 dark:text-gray-200">
                  {formatIpAddress(log.ip_address)}
                </span>
              </div>

              {/* Exact Timestamp */}
              <div className="flex items-center justify-between py-2.5 px-4 gap-3">
                <span className="text-gray-500 dark:text-gray-400">
                  {isEn ? 'Recorded at:' : 'Thời gian ghi nhận:'}
                </span>
                <span className="font-mono text-gray-800 dark:text-gray-200">
                  {formatFullDate(log.created_at)}
                </span>
              </div>
            </div>

            {/* 2. Reason Block (if present) */}
            {reasonText && (
              <div>
                <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 block mb-1.5">
                  {isEn ? 'Execution Reason:' : 'Lý do thực hiện:'}
                </span>
                <div className="px-4 py-2.5 rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/70 dark:bg-white/[0.02] text-gray-800 dark:text-gray-200 text-xs leading-relaxed">
                  {reasonText}
                </div>
              </div>
            )}

            {/* 3. Before & After Values Comparison */}
            <div className="space-y-2">
              <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 block">
                {isEn ? 'Data Changes:' : 'Chi tiết thay đổi:'}
              </span>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02] p-4 space-y-2">
                  <div className="text-xs font-semibold text-gray-700 dark:text-gray-200 border-b border-gray-200/60 dark:border-white/5 pb-1.5">
                    {isEn ? 'Before values' : 'Dữ liệu trước'}
                  </div>
                  {renderValuesCard(log.old_values, isEn)}
                </div>

                <div className="rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02] p-4 space-y-2">
                  <div className="text-xs font-semibold text-[#007b8b] dark:text-[#00c4de] border-b border-gray-200/60 dark:border-white/5 pb-1.5">
                    {isEn ? 'After values' : 'Dữ liệu sau'}
                  </div>
                  {renderValuesCard(log.new_values, isEn, true)}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <UserProfileDetailModal
        userId={inspectingUser?.id || null}
        initialSummary={inspectingUser?.summary}
        isEn={isEn}
        onClose={() => setInspectingUser(null)}
      />
    </div>
  )
}
