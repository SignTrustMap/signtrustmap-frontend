import { useState, useEffect, useCallback } from 'react'
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useToast } from '@/context/ToastContext'
import { Pagination } from '@/components/common/Pagination'
import { usePersistedPageSize, STANDARD_PAGE_SIZE_OPTIONS } from '@shared/ui'
import { useUrlPage } from '@/hooks/useUrlPage'
import { getListCache, setListCache } from '@/utils/listCache'
import { DataFilterBar } from '@/components/common/DataFilterBar'
import { TableEmptyRow } from '@/components/common/ListEmptyState'
import PageHeader from '@/components/common/PageHeader'
import CustomSelect from '@/components/common/CustomSelect'
import {
  UserIdentityButton,
  UserProfileDetailModal,
} from '@/components/common/UserProfileDetailModal'
import type { UserProfileSummary } from '@/api/services/user.service'
import {
  ArrowsClockwise,
  CircleNotch,
} from '@phosphor-icons/react'
import {
  auditService,
  type AuditLogRecord,
  type AdminTaskHistoryListItem,
} from '@/api/services/audit.service'
import { formatDate, getActionConfig } from './auditFormatters'

const AUDIT_RETURN_STORAGE_KEY = 'stm_ops_audit_return'

export default function AuditLogsPage() {
  const { t, i18n } = useTranslation('ops')
  const { error } = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const isEn = i18n.language?.startsWith('en')

  const activeTab: 'audit_logs' | 'task_history' =
    searchParams.get('tab') === 'task_history' ? 'task_history' : 'audit_logs'
  const setActiveTab = useCallback(
    (tab: 'audit_logs' | 'task_history') => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          if (tab === 'audit_logs') {
            next.delete('tab')
          } else {
            next.set('tab', tab)
          }
          return next
        },
        { replace: true }
      )
    },
    [setSearchParams]
  )

  const currentListUrl = `${location.pathname}${location.search}`
  useEffect(() => {
    try {
      sessionStorage.setItem(AUDIT_RETURN_STORAGE_KEY, currentListUrl)
    } catch {
      // Ignore storage errors
    }
  }, [currentListUrl])

  // Pure API State, Zero mock data
  const [logs, setLogs] = useState<AuditLogRecord[]>([])
  const [totalCount, setTotalCount] = useState<number>(0)
  const [isLoading, setIsLoading] = useState<boolean>(false)

  // Task History State
  const [taskHistoryItems, setTaskHistoryItems] = useState<AdminTaskHistoryListItem[]>([])
  const [taskHistoryTotal, setTaskHistoryTotal] = useState<number>(0)
  const [isLoadingTasks, setIsLoadingTasks] = useState<boolean>(false)
  const [taskPage, setTaskPage] = useUrlPage('taskPage')
  const [taskPageSize, setTaskPageSize] = useState<number>(10)
  const [taskSearch, setTaskSearch] = useState('')
  const [taskTypeFilter, setTaskTypeFilter] = useState('all')

  // Filters
  const [searchTerm, setSearchTerm] = useState('')
  const [actionFilter, setActionFilter] = useState('all')
  const [resourceFilter, setResourceFilter] = useState('all')
  const [currentPage, setCurrentPage] = useUrlPage()
  const [pageSize, setPageSize] = usePersistedPageSize('ops:audit-logs')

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

  // Fetch Logs from Real Backend API
  const fetchAuditLogs = useCallback(async (force = false) => {
    const cacheKey = `audit:${currentPage}:${pageSize}:${actionFilter}:${resourceFilter}`
    const cached = !force ? getListCache<{ items: AuditLogRecord[]; total: number }>(cacheKey) : null
    if (cached) {
      setLogs(cached.items)
      setTotalCount(cached.total)
      setIsLoading(false)
    } else {
      setIsLoading(true)
    }
    try {
      const response = await auditService.getAuditLogs({
        page: currentPage,
        pageSize,
        action: actionFilter !== 'all' ? actionFilter : undefined,
        resourceName: resourceFilter !== 'all' ? resourceFilter : undefined,
      })
      if (response && Array.isArray(response.items)) {
        const total = response.total ?? response.items.length
        setLogs(response.items)
        setTotalCount(total)
        setListCache(cacheKey, { items: response.items, total })
      } else {
        setLogs([])
        setTotalCount(0)
      }
    } catch (err: any) {
      console.error('Failed to load audit logs from API:', err)
      error(
        err?.message ||
          (isEn
            ? 'Failed to fetch audit logs'
            : 'Không thể tải danh sách nhật ký kiểm toán từ máy chủ')
      )
      setLogs([])
      setTotalCount(0)
    } finally {
      setIsLoading(false)
    }
  }, [currentPage, pageSize, actionFilter, resourceFilter, error, isEn])

  const fetchTaskHistory = useCallback(async (force = false) => {
    const cacheKey = `audit-tasks:${taskPage}:${taskPageSize}`
    const cached = !force ? getListCache<{ items: AdminTaskHistoryListItem[]; total: number }>(cacheKey) : null
    if (cached) {
      setTaskHistoryItems(cached.items)
      setTaskHistoryTotal(cached.total)
      setIsLoadingTasks(false)
    } else {
      setIsLoadingTasks(true)
    }
    try {
      const response = await auditService.getTaskHistoryList({
        page: taskPage,
        pageSize: taskPageSize,
      })
      if (response && Array.isArray(response.items)) {
        const total = response.total ?? response.items.length
        setTaskHistoryItems(response.items)
        setTaskHistoryTotal(total)
        setListCache(cacheKey, { items: response.items, total })
      } else {
        setTaskHistoryItems([])
        setTaskHistoryTotal(0)
      }
    } catch (err: any) {
      console.error('Failed to load task history from API:', err)
      error(
        err?.message ||
          (isEn ? 'Failed to fetch task history' : 'Không thể tải lịch sử tác vụ từ máy chủ')
      )
      setTaskHistoryItems([])
      setTaskHistoryTotal(0)
    } finally {
      setIsLoadingTasks(false)
    }
  }, [taskPage, taskPageSize, error, isEn])

  useEffect(() => {
    if (activeTab === 'audit_logs') {
      fetchAuditLogs()
    } else {
      fetchTaskHistory()
    }
  }, [activeTab, fetchAuditLogs, fetchTaskHistory])

  const filteredTaskItems = taskHistoryItems.filter((item) => {
    if (taskTypeFilter !== 'all' && item.activityType !== taskTypeFilter) {
      return false
    }
    const q = taskSearch.trim().toLowerCase()
    if (!q) return true
    const fields = [
      item.taskId,
      item.requestId,
      item.surveyorName,
      item.surveyor?.fullName,
      item.surveyor?.email,
      item.reviewerName,
      item.reviewer?.fullName,
      item.reviewer?.email,
      item.reason,
      item.note,
    ]
    return fields.some((f) => String(f || '').toLowerCase().includes(q))
  })

  // Client Search Filter
  const filteredLogs = logs.filter((log) => {
    const q = searchTerm.trim().toLowerCase()
    if (!q) return true
    const id = (log.id || '').toLowerCase()
    const userId = (log.user_id || '').toLowerCase()
    const action = (log.action || '').toLowerCase()
    const resName = (log.resource_name || '').toLowerCase()
    const resId = (log.resource_id || '').toLowerCase()
    const ip = (log.ip_address || '').toLowerCase()
    const actionConfig = getActionConfig(log.action)
    const actionVi = actionConfig.labelVi.toLowerCase()
    const actionEn = actionConfig.labelEn.toLowerCase()

    return (
      id.includes(q) ||
      userId.includes(q) ||
      action.includes(q) ||
      actionVi.includes(q) ||
      actionEn.includes(q) ||
      resName.includes(q) ||
      resId.includes(q) ||
      ip.includes(q)
    )
  })

  return (
    <div className="p-6 sm:p-8 w-full max-w-[1680px] mx-auto space-y-6 animate-in fade-in duration-200">
      {/* ─── PAGE HEADER (Identical to Escalations) ────────────────────────── */}
      <PageHeader
        title={t('audit.title', 'Audit Log')}
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => (activeTab === 'audit_logs' ? fetchAuditLogs(true) : fetchTaskHistory(true))}
              disabled={activeTab === 'audit_logs' ? isLoading : isLoadingTasks}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold text-gray-700 dark:text-gray-300 bg-white dark:bg-[#071317] border border-[#E8E4E3] dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 rounded-xl transition-all cursor-pointer disabled:opacity-50"
            >
              <ArrowsClockwise
                size={16}
                className={(activeTab === 'audit_logs' ? isLoading : isLoadingTasks) ? 'animate-spin' : ''}
              />
              <span>{isEn ? 'Refresh' : 'Làm mới'}</span>
            </button>

            {/* Simple 2-tab switcher */}
            <div className="inline-flex items-center p-1 rounded-xl bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setActiveTab('audit_logs')}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  activeTab === 'audit_logs'
                    ? 'bg-white dark:bg-[#0A171C] text-[#007b8b] dark:text-[#00c4de] shadow-2xs font-bold'
                    : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                {isEn ? 'System logs' : 'Nhật ký hệ thống'}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('task_history')}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  activeTab === 'task_history'
                    ? 'bg-white dark:bg-[#0A171C] text-[#007b8b] dark:text-[#00c4de] shadow-2xs font-bold'
                    : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                {isEn ? 'Task history' : 'Lịch sử tác vụ'}
              </button>
            </div>
          </div>
        }
      />

      {activeTab === 'audit_logs' ? (
        <>
      {/* ─── DATA FILTER BAR (Only real backend-supported filters) ───────── */}
      <DataFilterBar
        searchQuery={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder={
          isEn
            ? 'Search by log ID, user, action, resource...'
            : 'Tìm theo mã log, người dùng, hành động, đối tượng...'
        }
      >
        {/* Action Filter */}
        <CustomSelect
          value={actionFilter}
          onChange={(val) => {
            setActionFilter(val)
            setCurrentPage(1)
          }}
          size="sm"
          options={[
            { value: 'all', label: isEn ? 'All actions' : 'Tất cả hành động' },
            { value: 'ASSIGN_ROLE', label: isEn ? 'Change user role' : 'Thay đổi vai trò' },
            {
              value: 'UPDATE_USER_STATUS',
              label: isEn ? 'User status change' : 'Cập nhật trạng thái người dùng',
            },
            {
              value: 'UPDATE_SYSTEM_FLAG',
              label: isEn ? 'Update system switch' : 'Thay đổi công tắc hệ thống',
            },
            {
              value: 'UPDATE_CONSENSUS_CONFIG',
              label: isEn ? 'Consensus config' : 'Cấu hình đồng thuận',
            },
            {
              value: 'UPDATE_ROUTE_MATRIX',
              label: isEn ? 'Route matrix' : 'Ma trận tuyến đường',
            },
            {
              value: 'TRIGGER_MODEL_RETRAINING',
              label: isEn ? 'Retrain AI model' : 'Huấn luyện mô hình AI',
            },
            {
              value: 'PROMOTE_MODEL_VERSION',
              label: isEn ? 'Promote AI model' : 'Phát hành mô hình AI',
            },
            {
              value: 'ROLLBACK_MODEL_VERSION',
              label: isEn ? 'Rollback AI model' : 'Thu hồi mô hình AI',
            },
            {
              value: 'UPDATE_ACTIVE_LEARNING_CONFIG',
              label: isEn ? 'Active learning config' : 'Cấu hình học chủ động',
            },
          ]}
          className="w-full sm:w-60"
        />

        {/* Resource Filter */}
        <CustomSelect
          value={resourceFilter}
          onChange={(val) => {
            setResourceFilter(val)
            setCurrentPage(1)
          }}
          size="sm"
          options={[
            {
              value: 'all',
              label: isEn ? 'All resources' : 'Tất cả đối tượng',
            },
            { value: 'user_roles', label: isEn ? 'User roles' : 'Vai trò người dùng' },
            { value: 'users', label: isEn ? 'Users' : 'Người dùng' },
            { value: 'consensus_configs', label: isEn ? 'Consensus' : 'Cấu hình đồng thuận' },
            { value: 'freshness_rules', label: isEn ? 'Freshness rules' : 'Quy tắc độ tươi' },
            { value: 'route_classifications', label: isEn ? 'Routes' : 'Tuyến đường' },
            { value: 'model_training_jobs', label: isEn ? 'AI Training' : 'Tác vụ huấn luyện' },
            { value: 'ai_model_versions', label: isEn ? 'AI Models' : 'Mô hình AI' },
            { value: 'system_parameters', label: isEn ? 'System params' : 'Tham số hệ thống' },
            { value: 'system_feature_flags', label: isEn ? 'System switches' : 'Công tắc hệ thống' },
          ]}
          className="w-full sm:w-48"
        />
      </DataFilterBar>

      {/* ─── AUDIT LOGS TABLE (Full-width, Identical to Escalations) ────── */}
      <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl shadow-xs overflow-hidden w-full">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50/80 dark:bg-white/5 text-gray-500 dark:text-gray-400 font-mono border-b border-gray-200 dark:border-white/10">
              <tr>
                <th className="py-3 px-4 font-semibold">{isEn ? 'Log ID' : 'Mã log'}</th>
                <th className="py-3 px-4 font-semibold">{isEn ? 'Timestamp' : 'Thời gian'}</th>
                <th className="py-3 px-4 font-semibold">{isEn ? 'Actor' : 'Người thực hiện'}</th>
                <th className="py-3 px-4 font-semibold">{isEn ? 'Action' : 'Hành động'}</th>
                <th className="py-3 px-4 font-semibold">{isEn ? 'Target resource' : 'Đối tượng'}</th>
                <th className="py-3 px-4 font-semibold text-center">{isEn ? 'Details' : 'Chi tiết'}</th>
              </tr>
            </thead>
            <tbody
              className={`divide-y divide-gray-100 dark:divide-white/5 transition-opacity ${
                isLoading && filteredLogs.length > 0 ? 'opacity-60 pointer-events-none' : ''
              }`}
            >
              {isLoading && filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-400 font-medium">
                    <div className="inline-flex items-center gap-2 text-neutral-500">
                      <CircleNotch
                        size={18}
                        className="animate-spin text-[#007b8b] dark:text-[#00c4de]"
                      />
                      <span>
                        {isEn
                          ? 'Loading audit logs from server...'
                          : 'Đang tải danh sách nhật ký hoạt động từ máy chủ...'}
                      </span>
                    </div>
                  </td>
                </tr>
              ) : filteredLogs.length === 0 ? (
                <TableEmptyRow
                  colSpan={6}
                  isEn={Boolean(isEn)}
                  hasFilter={
                    actionFilter !== 'all' ||
                    resourceFilter !== 'all' ||
                    Boolean(searchTerm.trim())
                  }
                  onReset={() => {
                    setSearchTerm('')
                    setActionFilter('all')
                    setResourceFilter('all')
                    setCurrentPage(1)
                  }}
                />
              ) : (
                filteredLogs.map((item) => {
                  const actionConfig = getActionConfig(item.action)
                  const resText = item.resource_id
                    ? `${item.resource_name || 'resource'} #${item.resource_id.slice(0, 8)}`
                    : item.resource_name || 'system'

                  return (
                    <tr
                      key={item.id}
                      onClick={() =>
                        navigate(`/audit-logs/${item.id}`, {
                          state: { log: item, backTo: currentListUrl },
                        })
                      }
                      className="hover:bg-neutral-50/80 dark:hover:bg-white/[0.03] transition-colors cursor-pointer group"
                    >
                      {/* 1. Log ID */}
                      <td className="py-3.5 px-4 font-mono font-semibold text-[#007b8b] dark:text-[#00c4de]">
                        <span className="group-hover:underline">#{item.id}</span>
                      </td>

                      {/* 2. Created At */}
                      <td className="py-3.5 px-4 text-gray-500 dark:text-gray-400 font-mono text-[11px] whitespace-nowrap">
                        {formatDate(item.created_at)}
                      </td>

                      {/* 3. Actor */}
                      <td className="py-3.5 px-4 font-medium text-gray-900 dark:text-gray-100">
                        {item.user_id ? (
                          <UserIdentityButton
                            userId={item.user_id}
                            isEn={isEn}
                            onOpenProfile={handleOpenUserProfile}
                          />
                        ) : (
                          <span>{isEn ? 'System Daemon' : 'Hệ thống tự động'}</span>
                        )}
                      </td>

                      {/* 4. Action */}
                      <td className="py-3.5 px-4">
                        <span className={`font-medium ${actionConfig.textColor}`}>
                          {isEn ? actionConfig.labelEn : actionConfig.labelVi}
                        </span>
                      </td>

                      {/* 5. Target Resource */}
                      <td className="py-3.5 px-4 text-gray-700 dark:text-gray-300 font-mono">
                        {resText}
                      </td>

                      {/* 6. Chi tiết */}
                      <td className="py-3.5 px-4 text-center">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            navigate(`/audit-logs/${item.id}`, {
                              state: { log: item, backTo: currentListUrl },
                            })
                          }}
                          className="px-3 py-1 rounded-lg text-xs font-semibold bg-gray-100 hover:bg-[#007b8b] hover:text-white dark:bg-white/10 dark:hover:bg-[#00c4de] dark:hover:text-black transition-all cursor-pointer"
                        >
                          {isEn ? 'Details' : 'Chi tiết'}
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-6 py-4 border-t border-gray-100 dark:border-white/5">
          <Pagination
            currentPage={currentPage}
            totalItems={
              filteredLogs.length === logs.length
                ? totalCount
                : filteredLogs.length
            }
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={(newSize) => {
              setPageSize(newSize)
              setCurrentPage(1)
            }}
            pageSizeOptions={[10, 20, 50]}
          />
        </div>
      </div>
        </>
      ) : (
        <>
          {/* ─── TASK HISTORY FILTER BAR ─────────────────────────────────── */}
          <DataFilterBar
            searchQuery={taskSearch}
            onSearchChange={setTaskSearch}
            searchPlaceholder={
              isEn
                ? 'Search by task ID, surveyor, reviewer, note...'
                : 'Tìm theo mã tác vụ, người chụp, người duyệt, lý do...'
            }
          >
            <CustomSelect
              value={taskTypeFilter}
              onChange={(val) => setTaskTypeFilter(val)}
              size="sm"
              options={[
                { value: 'all', label: isEn ? 'All activities' : 'Tất cả hoạt động' },
                {
                  value: 'CANDIDATE_RECAPTURE',
                  label: isEn ? 'Recapture request' : 'Yêu cầu chụp lại ảnh',
                },
                {
                  value: 'REVALIDATION_EVIDENCE',
                  label: isEn ? 'Periodic photo check' : 'Ảnh kiểm tra định kỳ',
                },
              ]}
              className="w-full sm:w-56"
            />
          </DataFilterBar>

          {/* ─── TASK HISTORY TABLE ──────────────────────────────────────── */}
          <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl shadow-xs overflow-hidden w-full">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50/80 dark:bg-white/5 text-gray-500 dark:text-gray-400 font-mono border-b border-gray-200 dark:border-white/10">
                  <tr>
                    <th className="py-3 px-4 font-semibold">{isEn ? 'Activity' : 'Loại hoạt động'}</th>
                    <th className="py-3 px-4 font-semibold">{isEn ? 'Task ID' : 'Mã tác vụ'}</th>
                    <th className="py-3 px-4 font-semibold">{isEn ? 'Surveyor' : 'Người khảo sát'}</th>
                    <th className="py-3 px-4 font-semibold">{isEn ? 'Reviewer' : 'Người đánh giá'}</th>
                    <th className="py-3 px-4 font-semibold">{isEn ? 'Details' : 'Lý do hoặc ghi chú'}</th>
                    <th className="py-3 px-4 font-semibold">{isEn ? 'Status' : 'Trạng thái'}</th>
                    <th className="py-3 px-4 font-semibold">{isEn ? 'Time' : 'Thời gian'}</th>
                    <th className="py-3 px-4 font-semibold text-center">{isEn ? 'Action' : 'Thao tác'}</th>
                  </tr>
                </thead>
                <tbody
                  className={`divide-y divide-gray-100 dark:divide-white/5 transition-opacity ${
                    isLoadingTasks && filteredTaskItems.length > 0 ? 'opacity-60 pointer-events-none' : ''
                  }`}
                >
                  {isLoadingTasks && filteredTaskItems.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-gray-400">
                        <div className="inline-flex items-center gap-2">
                          <CircleNotch size={16} className="animate-spin text-[#007b8b]" />
                          <span>{isEn ? 'Loading task history...' : 'Đang tải lịch sử tác vụ...'}</span>
                        </div>
                      </td>
                    </tr>
                  ) : filteredTaskItems.length === 0 ? (
                    <TableEmptyRow
                      colSpan={8}
                      isEn={Boolean(isEn)}
                      hasFilter={taskTypeFilter !== 'all' || Boolean(taskSearch.trim())}
                      onReset={() => {
                        setTaskSearch('')
                        setTaskTypeFilter('all')
                        setTaskPage(1)
                      }}
                    />
                  ) : (
                    filteredTaskItems.map((item) => {
                      const isRecapture = item.activityType === 'CANDIDATE_RECAPTURE'
                      const surveyorDisplay =
                        item.surveyor?.fullName || item.surveyorName || (isEn ? 'Unassigned' : 'Chưa có')
                      const surveyorSub = item.surveyor?.email || ''
                      const reviewerDisplay =
                        item.reviewer?.fullName || item.reviewerName || (isEn ? 'None' : 'Chưa có')
                      const reviewerSub = item.reviewer?.email || ''

                      return (
                        <tr
                          key={`${item.activityType}-${item.requestId}`}
                          onClick={() =>
                            navigate(`/audit-logs/tasks/${item.taskId}`, {
                              state: { backTo: currentListUrl },
                            })
                          }
                          className="hover:bg-gray-50/70 dark:hover:bg-white/[0.02] transition-colors cursor-pointer"
                        >
                          <td className="py-3 px-4 whitespace-nowrap font-semibold">
                            <span
                              className={
                                isRecapture
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-sky-700 dark:text-sky-400'
                              }
                            >
                              {isRecapture
                                ? isEn
                                  ? 'Recapture request'
                                  : 'Yêu cầu chụp lại'
                                : isEn
                                  ? 'Periodic photo'
                                  : 'Ảnh kiểm tra định kỳ'}
                            </span>
                          </td>

                          <td className="py-3 px-4 whitespace-nowrap font-mono text-gray-700 dark:text-gray-300">
                            #{item.taskId?.slice(0, 8)}
                          </td>

                          <td className="py-3 px-4">
                            <div className="font-semibold text-gray-900 dark:text-white">
                              {surveyorDisplay}
                            </div>
                            {surveyorSub && (
                              <div className="text-[11px] font-mono text-gray-400">{surveyorSub}</div>
                            )}
                          </td>

                          <td className="py-3 px-4">
                            <div className="font-semibold text-gray-800 dark:text-gray-200">
                              {reviewerDisplay}
                            </div>
                            {reviewerSub && (
                              <div className="text-[11px] font-mono text-gray-400">{reviewerSub}</div>
                            )}
                          </td>

                          <td className="py-3 px-4 max-w-[240px] truncate text-gray-600 dark:text-gray-300">
                            {item.reason || item.note || '—'}
                          </td>

                          <td className="py-3 px-4 whitespace-nowrap">
                            <span
                              className={`text-xs font-semibold ${
                                item.isCompleted
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              {item.isCompleted
                                ? isEn
                                  ? 'Completed'
                                  : 'Đã hoàn tất'
                                : isEn
                                  ? 'Pending'
                                  : 'Đang chờ'}
                            </span>
                          </td>

                          <td className="py-3 px-4 whitespace-nowrap font-mono text-[11px] text-gray-500 dark:text-gray-400">
                            {formatDate(item.occurredAt)}
                          </td>

                          <td className="py-3 px-4 text-center">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                navigate(`/audit-logs/tasks/${item.taskId}`, {
                                  state: { backTo: currentListUrl },
                                })
                              }}
                              className="px-3 py-1 rounded-lg text-xs font-semibold bg-gray-100 hover:bg-[#007b8b] hover:text-white dark:bg-white/10 dark:hover:bg-[#00c4de] dark:hover:text-black transition-all cursor-pointer"
                            >
                              {isEn ? 'Details' : 'Chi tiết'}
                            </button>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="px-6 py-4 border-t border-gray-100 dark:border-white/5">
              <Pagination
                currentPage={taskPage}
                totalItems={
                  taskTypeFilter === 'all' && !taskSearch.trim()
                    ? taskHistoryTotal
                    : filteredTaskItems.length
                }
                pageSize={taskPageSize}
                onPageChange={setTaskPage}
                onPageSizeChange={(newSize) => {
                  setTaskPageSize(newSize)
                  setTaskPage(1)
                }}
                pageSizeOptions={STANDARD_PAGE_SIZE_OPTIONS}
              />
            </div>
          </div>
        </>
      )}

      <UserProfileDetailModal
        userId={inspectingUser?.id || null}
        initialSummary={inspectingUser?.summary}
        isEn={isEn}
        onClose={() => setInspectingUser(null)}
      />
    </div>
  )
}
