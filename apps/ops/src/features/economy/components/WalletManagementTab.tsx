import { useEffect, useState, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, CircleNotch, Copy, MagnifyingGlass, X } from '@phosphor-icons/react'
import { useToast } from '@/context/ToastContext'
import { extractApiErrorMessage } from '@/api/client'
import { economyService } from '@/api/services/economy.service'
import { userService, type BackendUserItem } from '@/api/services/user.service'
import CustomSelect from '@/components/common/CustomSelect'
import { Pagination } from '@/components/common/Pagination'
import { usePersistedPageSize, STANDARD_PAGE_SIZE_OPTIONS } from '@shared/ui'
import { ModalPortal } from '@/components/common/ModalPortal'
import { UserProfileDetailModal } from '@/components/common/UserProfileDetailModal'

const SYSTEM_ROLES = [
  { code: 'ADMIN', label: 'Admin' },
  { code: 'STAFF', label: 'Staff' },
  { code: 'REVIEWER', label: 'Reviewer' },
  { code: 'SURVEYOR', label: 'Surveyor' },
  { code: 'DRIVER', label: 'Driver' },
] as const

function formatDetailDate(dateStr?: string | null): string {
  if (!dateStr) return '—'
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return String(dateStr)
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  const mo = String(d.getMonth() + 1).padStart(2, '0')
  const yyyy = d.getFullYear()
  return `${hh}:${mm} ${dd}/${mo}/${yyyy}`
}

function getInitials(name?: string | null, email?: string | null): string {
  const src = (name || email || 'U').trim()
  const parts = src.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
  }
  return src.slice(0, 2).toUpperCase()
}

function getStatusLabel(status: string, isEn: boolean): { label: string; colorClass: string } {
  switch (status?.toUpperCase()) {
    case 'ACTIVE':
      return {
        label: isEn ? 'Active' : 'Hoạt động',
        colorClass: 'text-emerald-700 dark:text-emerald-400',
      }
    case 'SUSPENDED':
      return {
        label: isEn ? 'Suspended' : 'Tạm khóa',
        colorClass: 'text-amber-700 dark:text-amber-400',
      }
    case 'BANNED':
      return {
        label: isEn ? 'Banned' : 'Đã khóa',
        colorClass: 'text-red-700 dark:text-red-400',
      }
    default:
      return {
        label: status || '—',
        colorClass: 'text-gray-500 dark:text-gray-400',
      }
  }
}

export function WalletManagementTab() {
  const { i18n } = useTranslation('ops')
  const isEn = i18n.language?.startsWith('en')
  const toast = useToast()

  // Selected target user
  const [selectedUser, setSelectedUser] = useState<BackendUserItem | null>(null)

  // User Picker Modal state
  const [isPickerOpen, setIsPickerOpen] = useState(false)
  const [pickerStep, setPickerStep] = useState<'LIST' | 'DETAIL'>('LIST')
  const [detailCandidate, setDetailCandidate] = useState<BackendUserItem | null>(null)
  const [isLoadingCandidateDetail, setIsLoadingCandidateDetail] = useState(false)
  const [copiedCandidateId, setCopiedCandidateId] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('ACTIVE')
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = usePersistedPageSize('ops:wallet-management')
  const [users, setUsers] = useState<BackendUserItem[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [isSearching, setIsSearching] = useState(false)

  // User Detail Inspection Modal state
  const [inspectingUser, setInspectingUser] = useState<BackendUserItem | null>(null)

  // Balance adjustment state
  const [adjustMode, setAdjustMode] = useState<'add' | 'subtract'>('add')
  const [adjustAmount, setAdjustAmount] = useState('')
  const [adjustReason, setAdjustReason] = useState('')
  const [isAdjusting, setIsAdjusting] = useState(false)
  const [lastAdjustResult, setLastAdjustResult] = useState<{
    oldBalance: number
    newBalance: number
  } | null>(null)

  // Wallet lock state
  const [freezeAction, setFreezeAction] = useState<'freeze' | 'unfreeze'>('freeze')
  const [freezeReason, setFreezeReason] = useState('')
  const [isFreezing, setIsFreezing] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm.trim())
    }, 300)
    return () => clearTimeout(timer)
  }, [searchTerm])

  useEffect(() => {
    setCurrentPage(1)
  }, [debouncedSearch, roleFilter, statusFilter])

  const fetchPickerUsers = useCallback(async () => {
    if (!isPickerOpen) return
    setIsSearching(true)
    try {
      const res = await userService.getUsers({
        page: currentPage,
        pageSize,
        search: debouncedSearch || undefined,
        role: roleFilter !== 'all' ? roleFilter : undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
      })
      if (Array.isArray(res?.items)) {
        setUsers(res.items)
        setTotalCount(res.total ?? res.items.length)
      } else {
        setUsers([])
        setTotalCount(0)
      }
    } catch {
      setUsers([])
      setTotalCount(0)
    } finally {
      setIsSearching(false)
    }
  }, [isPickerOpen, currentPage, pageSize, debouncedSearch, roleFilter, statusFilter])

  useEffect(() => {
    fetchPickerUsers()
  }, [fetchPickerUsers])

  const handleOpenPicker = () => {
    setPickerStep('LIST')
    setDetailCandidate(null)
    setCopiedCandidateId(false)
    setIsPickerOpen(true)
  }

  const handleOpenCandidateDetail = async (user: BackendUserItem) => {
    setDetailCandidate(user)
    setPickerStep('DETAIL')
    setCopiedCandidateId(false)
    setIsLoadingCandidateDetail(true)
    try {
      const full = await userService.getUserById(user.id)
      setDetailCandidate(full)
    } catch {
      // Keep basic user info if detail fetch fails
    } finally {
      setIsLoadingCandidateDetail(false)
    }
  }

  const handleSelectUser = (user: BackendUserItem) => {
    setSelectedUser(user)
    setLastAdjustResult(null)
    setIsPickerOpen(false)
    setPickerStep('LIST')
  }

  const handleClearSelectedUser = () => {
    setSelectedUser(null)
    setLastAdjustResult(null)
    setAdjustAmount('')
    setAdjustReason('')
    setFreezeReason('')
  }

  const handleAdjustBalance = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedUser) {
      toast.warning(isEn ? 'Please select a user first' : 'Vui lòng chọn người dùng trước')
      return
    }
    const rawAmount = Number(adjustAmount)
    if (!Number.isFinite(rawAmount) || rawAmount <= 0 || !Number.isInteger(rawAmount)) {
      toast.warning(isEn ? 'Enter a positive integer amount' : 'Nhập số credits nguyên lớn hơn 0')
      return
    }
    if (adjustReason.trim().length < 5) {
      toast.warning(isEn ? 'Reason must be at least 5 characters' : 'Lý do cần ít nhất 5 ký tự')
      return
    }

    const signedAmount = adjustMode === 'add' ? rawAmount : -rawAmount

    setIsAdjusting(true)
    try {
      const res = await economyService.adjustWalletBalance(selectedUser.id, {
        amount: signedAmount,
        reason: adjustReason.trim(),
      })
      setLastAdjustResult({
        oldBalance: Number(res?.oldBalance ?? 0),
        newBalance: Number(res?.newBalance ?? 0),
      })
      setAdjustAmount('')
      setAdjustReason('')
      toast.success(isEn ? 'Wallet balance updated' : 'Đã cập nhật số dư ví')
    } catch (err: any) {
      toast.error(extractApiErrorMessage(err) || (isEn ? 'Adjustment failed' : 'Điều chỉnh thất bại'))
    } finally {
      setIsAdjusting(false)
    }
  }

  const handleFreezeWallet = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedUser) {
      toast.warning(isEn ? 'Please select a user first' : 'Vui lòng chọn người dùng trước')
      return
    }
    if (!freezeReason.trim()) {
      toast.warning(isEn ? 'Please enter a reason' : 'Vui lòng nhập lý do')
      return
    }

    setIsFreezing(true)
    try {
      await economyService.freezeWallet(selectedUser.id, {
        freeze: freezeAction === 'freeze',
        reason: freezeReason.trim(),
      })
      setFreezeReason('')
      toast.success(
        freezeAction === 'freeze'
          ? isEn
            ? 'Wallet frozen'
            : 'Đã khóa ví'
          : isEn
            ? 'Wallet unfrozen'
            : 'Đã mở khóa ví'
      )
    } catch (err: any) {
      toast.error(extractApiErrorMessage(err) || (isEn ? 'Action failed' : 'Thao tác thất bại'))
    } finally {
      setIsFreezing(false)
    }
  }

  const selectedStatusMeta = selectedUser ? getStatusLabel(selectedUser.status, isEn) : null

  return (
    <div className="space-y-5 text-xs">
      {/* Step 1: Select Target User */}
      <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl p-5 shadow-xs space-y-3">
        <div className="text-xs font-semibold text-gray-500 dark:text-gray-400">
          {isEn ? 'Selected User' : 'Người dùng'}
        </div>

        <div
          className={`w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-2.5 rounded-xl text-xs transition-colors ${
            selectedUser
              ? 'border border-gray-200 dark:border-white/15 bg-white dark:bg-black/40'
              : 'border border-dashed border-gray-300 dark:border-white/20 bg-white/70 dark:bg-black/20 hover:border-[#007b8b]/60 dark:hover:border-[#00c4de]/60'
          }`}
        >
          <button
            type="button"
            onClick={handleOpenPicker}
            className="flex-1 flex items-center gap-3 min-w-0 text-left cursor-pointer"
          >
            {selectedUser ? (
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-gray-900 dark:text-white truncate">
                    {selectedUser.full_name || selectedUser.email}
                  </span>
                  {selectedStatusMeta && (
                    <span className={`text-xs font-semibold ${selectedStatusMeta.colorClass}`}>
                      • {selectedStatusMeta.label}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-gray-500 dark:text-gray-400">
                  <span className="truncate">{selectedUser.email}</span>
                  <span>•</span>
                  <span>#{selectedUser.id.slice(0, 8)}</span>
                </div>
              </div>
            ) : (
              <>
                <MagnifyingGlass size={15} className="text-gray-400 shrink-0" />
                <span className="text-gray-500 dark:text-gray-400">
                  {isEn ? 'No user selected' : 'Chưa chọn người dùng'}
                </span>
              </>
            )}
          </button>

          <div className="flex items-center gap-2 shrink-0">
            {selectedUser && (
              <>
                <button
                  type="button"
                  onClick={() => setInspectingUser(selectedUser)}
                  className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-white/15 bg-white dark:bg-white/5 hover:bg-gray-50 dark:hover:bg-white/10 text-gray-700 dark:text-gray-200 font-semibold transition-colors cursor-pointer"
                >
                  {isEn ? 'View details' : 'Xem chi tiết'}
                </button>
                <button
                  type="button"
                  onClick={handleClearSelectedUser}
                  title={isEn ? 'Clear user' : 'Bỏ chọn'}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X size={14} />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={handleOpenPicker}
              className="px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-[#007b8b]/10 dark:bg-white/10 dark:hover:bg-[#00c4de]/15 text-gray-700 hover:text-[#007b8b] dark:text-gray-200 dark:hover:text-[#00c4de] font-semibold transition-colors cursor-pointer"
            >
              {selectedUser
                ? isEn
                  ? 'Change user'
                  : 'Đổi người dùng'
                : isEn
                  ? 'Choose user'
                  : 'Chọn người dùng'}
            </button>
          </div>
        </div>
      </div>

      {/* Step 2: Wallet Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {/* Adjust Balance */}
        <form
          onSubmit={handleAdjustBalance}
          className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col justify-between gap-5"
        >
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">
              {isEn ? 'Adjust Balance' : 'Điều chỉnh số dư'}
            </h3>

            <div className="space-y-1.5">
              <label className="block font-semibold text-gray-700 dark:text-gray-300">
                {isEn ? 'Type' : 'Loại điều chỉnh'}
              </label>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-gray-100 dark:bg-white/5 border border-gray-200/80 dark:border-white/10">
                <button
                  type="button"
                  disabled={!selectedUser}
                  onClick={() => setAdjustMode('add')}
                  className={`py-2 rounded-lg font-semibold transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    adjustMode === 'add'
                      ? 'bg-white dark:bg-[#0A171C] text-[#007b8b] dark:text-[#00c4de] shadow-2xs'
                      : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                  }`}
                >
                  {isEn ? 'Add credits' : 'Cộng credits'}
                </button>
                <button
                  type="button"
                  disabled={!selectedUser}
                  onClick={() => setAdjustMode('subtract')}
                  className={`py-2 rounded-lg font-semibold transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    adjustMode === 'subtract'
                      ? 'bg-white dark:bg-[#0A171C] text-rose-600 dark:text-rose-400 shadow-2xs'
                      : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                  }`}
                >
                  {isEn ? 'Deduct credits' : 'Trừ credits'}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block font-semibold text-gray-700 dark:text-gray-300">
                {isEn ? 'Credits Amount' : 'Số credits'}
              </label>
              <input
                type="number"
                min={1}
                step={1}
                disabled={!selectedUser}
                value={adjustAmount}
                onChange={(e) => setAdjustAmount(e.target.value)}
                placeholder="100"
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#061115] font-mono focus:outline-none focus:border-[#007b8b] disabled:opacity-50 disabled:cursor-not-allowed"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block font-semibold text-gray-700 dark:text-gray-300">
                {isEn ? 'Reason' : 'Lý do'}
              </label>
              <input
                type="text"
                disabled={!selectedUser}
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                placeholder={isEn ? 'Enter reason...' : 'Nhập lý do...'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#061115] focus:outline-none focus:border-[#007b8b] disabled:opacity-50 disabled:cursor-not-allowed"
              />
            </div>

            {lastAdjustResult && (
              <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-mono">
                {lastAdjustResult.oldBalance} → {lastAdjustResult.newBalance} credits
              </div>
            )}
          </div>

          <div className="flex justify-end pt-3 border-t border-gray-100 dark:border-white/10">
            <button
              type="submit"
              disabled={isAdjusting || !selectedUser}
              className="px-5 py-2 rounded-xl bg-[#007b8b] hover:bg-[#00606d] text-white font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {isAdjusting
                ? isEn
                  ? 'Saving...'
                  : 'Đang lưu...'
                : isEn
                  ? 'Update balance'
                  : 'Cập nhật số dư'}
            </button>
          </div>
        </form>

        {/* Wallet Status */}
        <form
          onSubmit={handleFreezeWallet}
          className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col justify-between gap-5"
        >
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">
              {isEn ? 'Wallet Status' : 'Trạng thái ví'}
            </h3>

            <div className="space-y-1.5">
              <label className="block font-semibold text-gray-700 dark:text-gray-300">
                {isEn ? 'Action' : 'Thao tác'}
              </label>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-gray-100 dark:bg-white/5 border border-gray-200/80 dark:border-white/10">
                <button
                  type="button"
                  disabled={!selectedUser}
                  onClick={() => setFreezeAction('freeze')}
                  className={`py-2 rounded-lg font-semibold transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    freezeAction === 'freeze'
                      ? 'bg-white dark:bg-[#0A171C] text-rose-600 dark:text-rose-400 shadow-2xs'
                      : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                  }`}
                >
                  {isEn ? 'Lock wallet' : 'Khóa ví'}
                </button>
                <button
                  type="button"
                  disabled={!selectedUser}
                  onClick={() => setFreezeAction('unfreeze')}
                  className={`py-2 rounded-lg font-semibold transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    freezeAction === 'unfreeze'
                      ? 'bg-white dark:bg-[#0A171C] text-[#007b8b] dark:text-[#00c4de] shadow-2xs'
                      : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                  }`}
                >
                  {isEn ? 'Unlock wallet' : 'Mở khóa ví'}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block font-semibold text-gray-700 dark:text-gray-300">
                {isEn ? 'Reason' : 'Lý do'}
              </label>
              <input
                type="text"
                disabled={!selectedUser}
                value={freezeReason}
                onChange={(e) => setFreezeReason(e.target.value)}
                placeholder={isEn ? 'Enter reason...' : 'Nhập lý do...'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#061115] focus:outline-none focus:border-[#007b8b] disabled:opacity-50 disabled:cursor-not-allowed"
              />
            </div>
          </div>

          <div className="flex justify-end pt-3 border-t border-gray-100 dark:border-white/10">
            <button
              type="submit"
              disabled={isFreezing || !selectedUser}
              className={`px-5 py-2 rounded-xl font-bold text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${
                freezeAction === 'freeze'
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-[#007b8b] hover:bg-[#00606d]'
              }`}
            >
              {isFreezing
                ? isEn
                  ? 'Processing...'
                  : 'Đang xử lý...'
                : isEn
                  ? 'Confirm'
                  : 'Xác nhận'}
            </button>
          </div>
        </form>
      </div>

      {/* User Picker Modal */}
      {isPickerOpen && (
        <ModalPortal>
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs"
            onClick={() => setIsPickerOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-[#071317] border border-gray-200 dark:border-white/10 rounded-2xl shadow-2xl max-w-4xl w-full h-[84vh] max-h-[88vh] flex flex-col overflow-hidden text-xs text-gray-800 dark:text-gray-200"
            >
              {/* Modal Header */}
              <div className="px-5 py-4 sm:px-6 border-b border-gray-200 dark:border-white/10 flex items-center justify-between shrink-0">
                {pickerStep === 'DETAIL' && detailCandidate ? (
                  <div className="flex items-center gap-2.5 flex-wrap min-w-0">
                    <button
                      type="button"
                      onClick={() => setPickerStep('LIST')}
                      className="px-2.5 py-1 rounded-lg border border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 text-xs font-bold text-gray-700 dark:text-gray-300 transition-colors cursor-pointer"
                    >
                      ← {isEn ? 'Back' : 'Quay lại'}
                    </button>
                    <h3 className="font-extrabold text-base sm:text-lg text-gray-900 dark:text-white truncate">
                      {detailCandidate.full_name || detailCandidate.email}
                    </h3>
                    <span
                      className={`text-xs font-semibold ${
                        getStatusLabel(detailCandidate.status, isEn).colorClass
                      }`}
                    >
                      • {getStatusLabel(detailCandidate.status, isEn).label}
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2.5 flex-wrap min-w-0">
                    <h3 className="font-extrabold text-base sm:text-lg text-gray-900 dark:text-white">
                      {isEn ? 'Select User' : 'Chọn người dùng'}
                    </h3>
                    <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                      {totalCount} {isEn ? 'users' : 'người dùng'}
                    </span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setIsPickerOpen(false)}
                  className="w-9 h-9 rounded-xl border border-gray-200 dark:border-white/10 flex items-center justify-center text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/5 transition-colors cursor-pointer shrink-0"
                >
                  <X size={18} weight="bold" />
                </button>
              </div>

              {pickerStep === 'DETAIL' && detailCandidate ? (
                <>
                  {/* Detail Body */}
                  <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
                    {isLoadingCandidateDetail && !detailCandidate.statistics && (
                      <div className="flex items-center gap-2 text-xs text-gray-400">
                        <CircleNotch size={14} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
                        <span>{isEn ? 'Loading account details...' : 'Đang tải chi tiết tài khoản...'}</span>
                      </div>
                    )}

                    {/* Profile Identity Card */}
                    <div className="p-4 rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/60 dark:bg-white/[0.02] flex items-center gap-3.5">
                      <div className="w-11 h-11 rounded-full bg-[#007b8b] text-white flex items-center justify-center font-bold text-sm shrink-0">
                        {getInitials(detailCandidate.full_name, detailCandidate.email)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-gray-900 dark:text-white truncate">
                          {detailCandidate.full_name || (isEn ? 'Unnamed' : 'Chưa đặt tên')}
                        </div>
                        <div className="text-xs font-mono text-gray-500 dark:text-gray-400 truncate">
                          {detailCandidate.email}
                        </div>
                      </div>
                    </div>

                    {/* Metadata */}
                    <div className="rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/40 dark:bg-white/[0.02] divide-y divide-gray-200/60 dark:divide-white/5">
                      <div className="flex items-center justify-between py-2.5 px-4 gap-3">
                        <span className="text-gray-500 dark:text-gray-400">
                          {isEn ? 'User ID' : 'Mã người dùng'}
                        </span>
                        <div className="flex items-center gap-1.5 font-mono">
                          <span className="text-gray-800 dark:text-gray-200 break-all">
                            {detailCandidate.id}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(detailCandidate.id)
                              setCopiedCandidateId(true)
                              setTimeout(() => setCopiedCandidateId(false), 2000)
                            }}
                            className="text-gray-400 hover:text-gray-700 dark:hover:text-white cursor-pointer shrink-0"
                          >
                            {copiedCandidateId ? (
                              <Check size={13} className="text-emerald-500" />
                            ) : (
                              <Copy size={13} />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between py-2.5 px-4 gap-3">
                        <span className="text-gray-500 dark:text-gray-400">
                          {isEn ? 'Phone' : 'Số điện thoại'}
                        </span>
                        <span className="font-mono text-gray-800 dark:text-gray-200">
                          {detailCandidate.phone || '—'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between py-2.5 px-4 gap-3">
                        <span className="text-gray-500 dark:text-gray-400">
                          {isEn ? 'Created at' : 'Ngày tạo'}
                        </span>
                        <span className="font-mono text-gray-800 dark:text-gray-200">
                          {formatDetailDate(detailCandidate.created_at)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between py-2.5 px-4 gap-3">
                        <span className="text-gray-500 dark:text-gray-400">
                          {isEn ? 'Updated at' : 'Cập nhật lần cuối'}
                        </span>
                        <span className="font-mono text-gray-800 dark:text-gray-200">
                          {formatDetailDate(detailCandidate.updated_at)}
                        </span>
                      </div>
                    </div>

                    {/* Roles */}
                    <div className="space-y-2">
                      <div className="font-bold text-gray-900 dark:text-white">
                        {isEn ? 'Roles' : 'Vai trò'}
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                        {SYSTEM_ROLES.map((r) => {
                          const hasRole = (detailCandidate.roles || []).some(
                            (role) => role.toUpperCase() === r.code
                          )
                          return (
                            <div
                              key={r.code}
                              className={`py-2 px-3 rounded-xl border text-center font-semibold ${
                                hasRole
                                  ? 'bg-[#007b8b] text-white border-[#007b8b]'
                                  : 'bg-white dark:bg-white/[0.02] border-gray-200 dark:border-white/10 text-gray-400'
                              }`}
                            >
                              {r.label}
                            </div>
                          )
                        })}
                      </div>
                    </div>

                    {/* Status */}
                    <div className="space-y-2">
                      <div className="font-bold text-gray-900 dark:text-white">
                        {isEn ? 'Status' : 'Trạng thái'}
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {[
                          { code: 'ACTIVE', label: isEn ? 'Active' : 'Hoạt động', activeCls: 'bg-emerald-600 text-white border-emerald-600' },
                          { code: 'SUSPENDED', label: isEn ? 'Suspended' : 'Tạm khóa', activeCls: 'bg-amber-600 text-white border-amber-600' },
                          { code: 'BANNED', label: isEn ? 'Banned' : 'Đã khóa', activeCls: 'bg-red-600 text-white border-red-600' },
                        ].map((st) => {
                          const active = detailCandidate.status?.toUpperCase() === st.code
                          return (
                            <div
                              key={st.code}
                              className={`py-2 px-3 rounded-xl border text-center font-semibold ${
                                active
                                  ? st.activeCls
                                  : 'bg-white dark:bg-white/[0.02] border-gray-200 dark:border-white/10 text-gray-400'
                              }`}
                            >
                              {st.label}
                            </div>
                          )
                        })}
                      </div>
                    </div>

                    {/* Statistics */}
                    {detailCandidate.statistics &&
                      (detailCandidate.statistics.reviews || detailCandidate.statistics.surveys) && (
                        <div className="space-y-3 pt-2 border-t border-gray-200/70 dark:border-white/10">
                          <div className="font-bold text-gray-900 dark:text-white">
                            {isEn ? 'Reputation & Activity' : 'Chỉ số uy tín và hoạt động'}
                          </div>

                          <div
                            className={`grid grid-cols-1 ${
                              detailCandidate.statistics.reviews && detailCandidate.statistics.surveys
                                ? 'md:grid-cols-2'
                                : ''
                            } gap-4`}
                          >
                            {detailCandidate.statistics.reviews && (
                              <div className="space-y-1.5">
                                <div className="flex items-center justify-between font-semibold text-gray-700 dark:text-gray-300">
                                  <span>Reviewer</span>
                                  <span className="font-mono text-gray-500">
                                    {detailCandidate.statistics.reviews.total || 0}{' '}
                                    {isEn ? 'reviews' : 'lượt duyệt'}
                                  </span>
                                </div>
                                <div className="rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02] divide-y divide-gray-200/60 dark:divide-white/5 px-3.5">
                                  <div className="flex items-center justify-between py-2">
                                    <span className="text-gray-500 dark:text-gray-400">
                                      {isEn ? 'Reliability' : 'Độ tin cậy'}
                                    </span>
                                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                                      {detailCandidate.statistics.reviews.reliabilityScore ?? '—'}%
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between py-2">
                                    <span className="text-gray-500 dark:text-gray-400">
                                      {isEn ? 'Accuracy' : 'Tỷ lệ chính xác'}
                                    </span>
                                    <span className="font-mono font-bold text-gray-900 dark:text-gray-100">
                                      {detailCandidate.statistics.reviews.accuracyRate ?? '—'}%
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between py-2">
                                    <span className="text-gray-500 dark:text-gray-400">
                                      {isEn ? 'Consecutive errors' : 'Lỗi liên tiếp'}
                                    </span>
                                    <span className="font-mono font-bold text-gray-900 dark:text-gray-100">
                                      {detailCandidate.statistics.reviews.consecutiveErrors ?? 0}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between py-2">
                                    <span className="text-gray-500 dark:text-gray-400">
                                      {isEn ? 'Flags' : 'Gắn cờ vi phạm'}
                                    </span>
                                    <span className="font-mono font-bold text-gray-900 dark:text-gray-100">
                                      {detailCandidate.statistics.reviews.flagged ?? 0}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            )}

                            {detailCandidate.statistics.surveys && (
                              <div className="space-y-1.5">
                                <div className="flex items-center justify-between font-semibold text-gray-700 dark:text-gray-300">
                                  <span>Surveyor</span>
                                  <span className="font-mono text-gray-500">
                                    {detailCandidate.statistics.surveys.total || 0}{' '}
                                    {isEn ? 'surveys' : 'lượt khảo sát'}
                                  </span>
                                </div>
                                <div className="rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02] divide-y divide-gray-200/60 dark:divide-white/5 px-3.5">
                                  <div className="flex items-center justify-between py-2">
                                    <span className="text-gray-500 dark:text-gray-400">
                                      {isEn ? 'Acceptance rate' : 'Tỷ lệ chấp thuận'}
                                    </span>
                                    <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                                      {detailCandidate.statistics.surveys.acceptanceRate ?? '—'}%
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between py-2">
                                    <span className="text-gray-500 dark:text-gray-400">
                                      {isEn ? 'Accepted' : 'Khảo sát hợp lệ'}
                                    </span>
                                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                                      {detailCandidate.statistics.surveys.accepted ?? 0}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between py-2">
                                    <span className="text-gray-500 dark:text-gray-400">
                                      {isEn ? 'Rejected' : 'Bị từ chối'}
                                    </span>
                                    <span className="font-mono font-bold text-gray-900 dark:text-gray-100">
                                      {detailCandidate.statistics.surveys.rejected ?? 0}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between py-2">
                                    <span className="text-gray-500 dark:text-gray-400">
                                      {isEn ? 'Signs verified' : 'Biển đã lên bản đồ'}
                                    </span>
                                    <span className="font-mono font-bold text-[#007b8b] dark:text-[#00c4de]">
                                      {detailCandidate.statistics.surveys.candidatesVerified ?? 0}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                  </div>

                  {/* Detail Footer */}
                  <div className="px-5 py-3.5 border-t border-gray-200 dark:border-white/10 bg-gray-50/70 dark:bg-white/[0.01] flex items-center justify-end shrink-0">
                    <button
                      type="button"
                      onClick={() => handleSelectUser(detailCandidate)}
                      className="px-5 py-2 rounded-xl bg-[#007b8b] hover:bg-[#00606d] text-white text-xs font-bold transition-colors cursor-pointer"
                    >
                      {isEn ? 'Select this user' : 'Chọn người dùng này'}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  {/* Search & Filter Toolbar */}
                  <div className="p-3.5 sm:p-4 border-b border-gray-200 dark:border-white/10 bg-gray-50/70 dark:bg-black/30 shrink-0 relative z-20">
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                      <div className="relative flex-1 min-w-0">
                        <MagnifyingGlass
                          size={18}
                          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
                        />
                        <input
                          type="text"
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          placeholder={
                            isEn
                              ? 'Search by name, email or ID...'
                              : 'Tìm theo tên, email hoặc mã tài khoản...'
                          }
                          className="w-full pl-10 pr-9 py-2 text-xs sm:text-sm font-medium rounded-xl border bg-white dark:bg-black/50 border-gray-300 dark:border-white/15 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500 outline-none focus:border-[#007b8b] dark:focus:border-[#00c4de] focus:ring-2 focus:ring-[#007b8b]/20 dark:focus:ring-[#00c4de]/20 transition-all"
                        />
                        {searchTerm && (
                          <button
                            type="button"
                            onClick={() => setSearchTerm('')}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-400 hover:text-gray-600 dark:hover:text-white p-1 rounded-md cursor-pointer transition-colors"
                          >
                            ✕
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0 flex-wrap sm:flex-nowrap">
                        <CustomSelect
                          direction="down"
                          align="right"
                          size="sm"
                          value={roleFilter}
                          onChange={setRoleFilter}
                          options={[
                            { value: 'all', label: isEn ? 'All roles' : 'Tất cả vai trò' },
                            { value: 'ADMIN', label: 'Admin' },
                            { value: 'STAFF', label: 'Staff' },
                            { value: 'REVIEWER', label: 'Reviewer' },
                            { value: 'SURVEYOR', label: 'Surveyor' },
                            { value: 'DRIVER', label: 'Driver' },
                          ]}
                          className="w-full sm:w-40 shrink-0"
                        />
                        <CustomSelect
                          direction="down"
                          align="right"
                          size="sm"
                          value={statusFilter}
                          onChange={setStatusFilter}
                          options={[
                            { value: 'all', label: isEn ? 'All statuses' : 'Tất cả trạng thái' },
                            { value: 'ACTIVE', label: isEn ? 'Active' : 'Hoạt động' },
                            { value: 'SUSPENDED', label: isEn ? 'Suspended' : 'Tạm khóa' },
                            { value: 'BANNED', label: isEn ? 'Banned' : 'Đã khóa' },
                          ]}
                          className="w-full sm:w-40 shrink-0"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Scrollable User List */}
                  <div className="flex-1 overflow-y-auto p-3 sm:p-4 min-h-[260px]">
                    {isSearching ? (
                      <div className="h-64 flex flex-col items-center justify-center gap-3">
                        <CircleNotch size={28} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
                        <p className="text-xs text-gray-500 font-medium">
                          {isEn ? 'Loading users...' : 'Đang tải danh sách người dùng...'}
                        </p>
                      </div>
                    ) : users.length === 0 ? (
                      <div className="py-16 text-center space-y-2">
                        <p className="text-sm font-bold text-gray-800 dark:text-gray-200">
                          {isEn ? 'No users found' : 'Không tìm thấy người dùng'}
                        </p>
                        {(searchTerm || roleFilter !== 'all' || statusFilter !== 'ACTIVE') && (
                          <button
                            type="button"
                            onClick={() => {
                              setSearchTerm('')
                              setDebouncedSearch('')
                              setRoleFilter('all')
                              setStatusFilter('ACTIVE')
                            }}
                            className="text-xs font-bold text-[#007b8b] dark:text-[#00c4de] hover:underline cursor-pointer"
                          >
                            {isEn ? 'Clear filters' : 'Xóa bộ lọc tìm kiếm'}
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {users.map((u) => {
                          const statusMeta = getStatusLabel(u.status, isEn)
                          const isSelected = selectedUser?.id === u.id
                          return (
                            <div
                              key={u.id}
                              onClick={() => handleOpenCandidateDetail(u)}
                              className={`py-2.5 px-3.5 rounded-xl border transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                                isSelected
                                  ? 'bg-[#007b8b]/5 dark:bg-[#00c4de]/10 border-[#007b8b] dark:border-[#00c4de] ring-1 ring-[#007b8b]/20'
                                  : 'bg-white dark:bg-white/[0.02] border-gray-100 dark:border-white/5 hover:bg-gray-50/80 dark:hover:bg-white/[0.05] hover:border-gray-200 dark:hover:border-white/15'
                              }`}
                            >
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-semibold text-xs sm:text-sm text-gray-900 dark:text-white truncate">
                                    {u.full_name || (isEn ? 'Unnamed' : 'Chưa đặt tên')}
                                  </span>
                                  <span className="font-mono text-[11px] text-[#007b8b] dark:text-[#00c4de]">
                                    #{u.id.slice(0, 8)}
                                  </span>
                                  <span className={`text-[11px] font-semibold ${statusMeta.colorClass}`}>
                                    • {statusMeta.label}
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-2 text-[11px] text-gray-500 dark:text-gray-400">
                                  <span className="font-mono truncate">{u.email}</span>
                                  {Array.isArray(u.roles) && u.roles.length > 0 && (
                                    <>
                                      <span>•</span>
                                      <span>{u.roles.join(', ')}</span>
                                    </>
                                  )}
                                </div>
                              </div>

                              <div className="shrink-0 flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    handleOpenCandidateDetail(u)
                                  }}
                                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-gray-100 hover:bg-gray-200 dark:bg-white/10 dark:hover:bg-white/15 text-gray-700 dark:text-gray-200 transition-colors cursor-pointer"
                                >
                                  {isEn ? 'Details' : 'Xem chi tiết'}
                                </button>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>

                  {/* Modal Footer Pagination */}
                  <div className="px-4 py-3 border-t border-gray-200 dark:border-white/10 bg-gray-50/70 dark:bg-white/[0.01] shrink-0">
                    <Pagination
                      currentPage={currentPage}
                      totalItems={totalCount}
                      pageSize={pageSize}
                      onPageChange={setCurrentPage}
                      onPageSizeChange={(newSize) => {
                        setPageSize(newSize)
                        setCurrentPage(1)
                      }}
                      pageSizeOptions={STANDARD_PAGE_SIZE_OPTIONS}
                    />
                  </div>
                </>
              )}
            </div>
          </div>
        </ModalPortal>
      )}

      <UserProfileDetailModal
        userId={inspectingUser?.id || null}
        initialSummary={
          inspectingUser
            ? {
              id: inspectingUser.id,
              fullName: inspectingUser.full_name,
              email: inspectingUser.email,
            }
            : null
        }
        isEn={isEn}
        onClose={() => setInspectingUser(null)}
      />
    </div>
  )
}
