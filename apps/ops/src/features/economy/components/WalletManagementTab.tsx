import { useEffect, useState, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import i18n from '@/i18n'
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

function getStatusLabel(status: string): { label: string; colorClass: string } {
  switch (status?.toUpperCase()) {
    case 'ACTIVE':
      return {
        label: i18n.t('ops:economy_i18n.user_status_active'),
        colorClass: 'text-emerald-700 dark:text-emerald-400',
      }
    case 'SUSPENDED':
      return {
        label: i18n.t('ops:economy_i18n.user_status_suspended'),
        colorClass: 'text-amber-700 dark:text-amber-400',
      }
    case 'BANNED':
      return {
        label: i18n.t('ops:economy_i18n.user_status_banned'),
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
  const { t } = useTranslation('ops')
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
    setIsPickerOpen(false)
    setPickerStep('LIST')
  }

  const handleClearSelectedUser = () => {
    setSelectedUser(null)
    setAdjustAmount('')
    setAdjustReason('')
    setFreezeReason('')
  }

  const handleAdjustBalance = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedUser) {
      toast.warning(t('ops:economy_i18n.warn_select_user_first'))
      return
    }
    const rawAmount = Number(adjustAmount)
    if (!Number.isFinite(rawAmount) || rawAmount <= 0 || !Number.isInteger(rawAmount)) {
      toast.warning(t('ops:economy_i18n.warn_positive_integer_credits'))
      return
    }
    if (adjustReason.trim().length < 5) {
      toast.warning(t('ops:economy_i18n.warn_reason_min_length'))
      return
    }

    const signedAmount = adjustMode === 'add' ? rawAmount : -rawAmount

    setIsAdjusting(true)
    try {
      const res = await economyService.adjustWalletBalance(selectedUser.id, {
        amount: signedAmount,
        reason: adjustReason.trim(),
      })
      const oldBalance = Number(res?.oldBalance ?? 0)
      const newBalance = Number(res?.newBalance ?? 0)
      setAdjustAmount('')
      setAdjustReason('')
      toast.success(
        t('ops:economy_i18n.toast_balance_updated', {
          oldBalance: oldBalance.toLocaleString(),
          newBalance: newBalance.toLocaleString(),
        })
      )
    } catch (err: any) {
      toast.error(extractApiErrorMessage(err) || t('ops:economy_i18n.err_adjustment_failed'))
    } finally {
      setIsAdjusting(false)
    }
  }

  const handleFreezeWallet = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedUser) {
      toast.warning(t('ops:economy_i18n.warn_select_user_first'))
      return
    }
    if (!freezeReason.trim()) {
      toast.warning(t('ops:economy_i18n.warn_reason_required'))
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
          ? t('ops:economy_i18n.toast_wallet_locked')
          : t('ops:economy_i18n.toast_wallet_unlocked')
      )
    } catch (err: any) {
      toast.error(extractApiErrorMessage(err) || t('ops:economy_i18n.err_action_failed'))
    } finally {
      setIsFreezing(false)
    }
  }

  const selectedStatusMeta = selectedUser ? getStatusLabel(selectedUser.status) : null

  return (
    <div className="space-y-5 text-xs">
      {/* Step 1: Select Target User */}
      <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl p-5 shadow-xs space-y-3">
        <div className="text-xs font-semibold text-gray-500 dark:text-gray-400">
          {t('ops:economy_i18n.lbl_selected_user')}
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
                  {t('ops:economy_i18n.no_user_selected')}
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
                  {t('ops:economy_i18n.btn_view_details')}
                </button>
                <button
                  type="button"
                  onClick={handleClearSelectedUser}
                  title={t('ops:economy_i18n.btn_clear_user')}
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
                ? t('ops:economy_i18n.btn_change_user')
                : t('ops:economy_i18n.btn_choose_user')}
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
              {t('ops:economy_i18n.sec_adjust_balance')}
            </h3>

            <div className="space-y-1.5">
              <label className="block font-semibold text-gray-700 dark:text-gray-300">
                {t('ops:economy_i18n.lbl_adjust_type')}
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
                  {t('ops:economy_i18n.btn_add_credits')}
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
                  {t('ops:economy_i18n.btn_deduct_credits')}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block font-semibold text-gray-700 dark:text-gray-300">
                {t('ops:economy_i18n.lbl_credits_amount')} <span className="text-red-500">*</span>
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
                {t('ops:economy_i18n.lbl_reason')} <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                disabled={!selectedUser}
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                placeholder={t('ops:economy_i18n.ph_adjust_reason')}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#061115] focus:outline-none focus:border-[#007b8b] disabled:opacity-50 disabled:cursor-not-allowed"
              />
              {adjustReason.trim().length > 0 && adjustReason.trim().length < 5 && (
                <p className="text-[11px] text-amber-600 dark:text-amber-400">
                  {t('ops:economy_i18n.warn_reason_min_length')}
                </p>
              )}
            </div>
          </div>

          <div className="flex justify-end pt-3 border-t border-gray-100 dark:border-white/10">
            <button
              type="submit"
              disabled={
                isAdjusting ||
                !selectedUser ||
                !Number.isInteger(Number(adjustAmount)) ||
                Number(adjustAmount) <= 0 ||
                adjustReason.trim().length < 5
              }
              className="px-5 py-2 rounded-xl bg-[#007b8b] hover:bg-[#00606d] text-white font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {isAdjusting
                ? t('ops:economy_i18n.btn_saving')
                : t('ops:economy_i18n.btn_update_balance')}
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
              {t('ops:economy_i18n.sec_wallet_status')}
            </h3>

            <div className="space-y-1.5">
              <label className="block font-semibold text-gray-700 dark:text-gray-300">
                {t('ops:economy_i18n.lbl_action')}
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
                  {t('ops:economy_i18n.btn_lock_wallet')}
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
                  {t('ops:economy_i18n.btn_unlock_wallet')}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block font-semibold text-gray-700 dark:text-gray-300">
                {t('ops:economy_i18n.lbl_reason')} <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                disabled={!selectedUser}
                value={freezeReason}
                onChange={(e) => setFreezeReason(e.target.value)}
                placeholder={t('ops:economy_i18n.ph_freeze_reason')}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#061115] focus:outline-none focus:border-[#007b8b] disabled:opacity-50 disabled:cursor-not-allowed"
              />
            </div>
          </div>

          <div className="flex justify-end pt-3 border-t border-gray-100 dark:border-white/10">
            <button
              type="submit"
              disabled={isFreezing || !selectedUser || !freezeReason.trim()}
              className={`px-5 py-2 rounded-xl font-bold text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${
                freezeAction === 'freeze'
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-[#007b8b] hover:bg-[#00606d]'
              }`}
            >
              {isFreezing
                ? t('ops:economy_i18n.btn_processing')
                : t('ops:economy_i18n.btn_confirm')}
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
                      ← {t('ops:economy_i18n.btn_back')}
                    </button>
                    <h3 className="font-extrabold text-base sm:text-lg text-gray-900 dark:text-white truncate">
                      {detailCandidate.full_name || detailCandidate.email}
                    </h3>
                    <span
                      className={`text-xs font-semibold ${
                        getStatusLabel(detailCandidate.status).colorClass
                      }`}
                    >
                      • {getStatusLabel(detailCandidate.status).label}
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2.5 flex-wrap min-w-0">
                    <h3 className="font-extrabold text-base sm:text-lg text-gray-900 dark:text-white">
                      {t('ops:economy_i18n.modal_select_user_title')}
                    </h3>
                    <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                      {t('ops:economy_i18n.users_count', { count: totalCount })}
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
                        <span>{t('ops:economy_i18n.loading_account_details')}</span>
                      </div>
                    )}

                    {/* Profile Identity Card */}
                    <div className="p-4 rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/60 dark:bg-white/[0.02] flex items-center gap-3.5">
                      <div className="w-11 h-11 rounded-full bg-[#007b8b] text-white flex items-center justify-center font-bold text-sm shrink-0">
                        {getInitials(detailCandidate.full_name, detailCandidate.email)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-gray-900 dark:text-white truncate">
                          {detailCandidate.full_name || t('ops:economy_i18n.unnamed_user')}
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
                          {t('ops:economy_i18n.lbl_user_id')}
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
                          {t('ops:economy_i18n.lbl_phone')}
                        </span>
                        <span className="font-mono text-gray-800 dark:text-gray-200">
                          {detailCandidate.phone || '—'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between py-2.5 px-4 gap-3">
                        <span className="text-gray-500 dark:text-gray-400">
                          {t('ops:economy_i18n.lbl_user_created_at')}
                        </span>
                        <span className="font-mono text-gray-800 dark:text-gray-200">
                          {formatDetailDate(detailCandidate.created_at)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between py-2.5 px-4 gap-3">
                        <span className="text-gray-500 dark:text-gray-400">
                          {t('ops:economy_i18n.lbl_updated_at')}
                        </span>
                        <span className="font-mono text-gray-800 dark:text-gray-200">
                          {formatDetailDate(detailCandidate.updated_at)}
                        </span>
                      </div>
                    </div>

                    {/* Roles */}
                    <div className="space-y-2">
                      <div className="font-bold text-gray-900 dark:text-white">
                        {t('ops:economy_i18n.lbl_roles')}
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
                        {t('ops:economy_i18n.th_status')}
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {[
                          { code: 'ACTIVE', label: t('ops:economy_i18n.user_status_active'), activeCls: 'bg-emerald-600 text-white border-emerald-600' },
                          { code: 'SUSPENDED', label: t('ops:economy_i18n.user_status_suspended'), activeCls: 'bg-amber-600 text-white border-amber-600' },
                          { code: 'BANNED', label: t('ops:economy_i18n.user_status_banned'), activeCls: 'bg-red-600 text-white border-red-600' },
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
                            {t('ops:economy_i18n.sec_reputation_activity')}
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
                                    {t('ops:economy_i18n.reviews_count', {
                                      count: detailCandidate.statistics.reviews.total || 0,
                                    })}
                                  </span>
                                </div>
                                <div className="rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02] divide-y divide-gray-200/60 dark:divide-white/5 px-3.5">
                                  <div className="flex items-center justify-between py-2">
                                    <span className="text-gray-500 dark:text-gray-400">
                                      {t('ops:economy_i18n.lbl_reliability')}
                                    </span>
                                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                                      {detailCandidate.statistics.reviews.reliabilityScore ?? '—'}%
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between py-2">
                                    <span className="text-gray-500 dark:text-gray-400">
                                      {t('ops:economy_i18n.lbl_accuracy')}
                                    </span>
                                    <span className="font-mono font-bold text-gray-900 dark:text-gray-100">
                                      {detailCandidate.statistics.reviews.accuracyRate ?? '—'}%
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between py-2">
                                    <span className="text-gray-500 dark:text-gray-400">
                                      {t('ops:economy_i18n.lbl_consecutive_errors')}
                                    </span>
                                    <span className="font-mono font-bold text-gray-900 dark:text-gray-100">
                                      {detailCandidate.statistics.reviews.consecutiveErrors ?? 0}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between py-2">
                                    <span className="text-gray-500 dark:text-gray-400">
                                      {t('ops:economy_i18n.lbl_flags')}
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
                                    {t('ops:economy_i18n.surveys_count', {
                                      count: detailCandidate.statistics.surveys.total || 0,
                                    })}
                                  </span>
                                </div>
                                <div className="rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02] divide-y divide-gray-200/60 dark:divide-white/5 px-3.5">
                                  <div className="flex items-center justify-between py-2">
                                    <span className="text-gray-500 dark:text-gray-400">
                                      {t('ops:economy_i18n.lbl_acceptance_rate')}
                                    </span>
                                    <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                                      {detailCandidate.statistics.surveys.acceptanceRate ?? '—'}%
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between py-2">
                                    <span className="text-gray-500 dark:text-gray-400">
                                      {t('ops:economy_i18n.lbl_accepted')}
                                    </span>
                                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                                      {detailCandidate.statistics.surveys.accepted ?? 0}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between py-2">
                                    <span className="text-gray-500 dark:text-gray-400">
                                      {t('ops:economy_i18n.lbl_rejected')}
                                    </span>
                                    <span className="font-mono font-bold text-gray-900 dark:text-gray-100">
                                      {detailCandidate.statistics.surveys.rejected ?? 0}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between py-2">
                                    <span className="text-gray-500 dark:text-gray-400">
                                      {t('ops:economy_i18n.lbl_signs_verified')}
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
                      {t('ops:economy_i18n.btn_select_this_user')}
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
                          placeholder={t('ops:economy_i18n.ph_search_users')}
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
                            { value: 'all', label: t('ops:economy_i18n.filter_all_roles') },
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
                            { value: 'all', label: t('ops:economy_i18n.filter_all_statuses') },
                            { value: 'ACTIVE', label: t('ops:economy_i18n.user_status_active') },
                            { value: 'SUSPENDED', label: t('ops:economy_i18n.user_status_suspended') },
                            { value: 'BANNED', label: t('ops:economy_i18n.user_status_banned') },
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
                          {t('ops:economy_i18n.loading_users')}
                        </p>
                      </div>
                    ) : users.length === 0 ? (
                      <div className="py-16 text-center space-y-2">
                        <p className="text-sm font-bold text-gray-800 dark:text-gray-200">
                          {t('ops:economy_i18n.empty_users')}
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
                            {t('ops:economy_i18n.btn_clear_filters')}
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {users.map((u) => {
                          const statusMeta = getStatusLabel(u.status)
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
                                    {u.full_name || t('ops:economy_i18n.unnamed_user')}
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
                                  {t('ops:economy_i18n.btn_view_details')}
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
        isEn={i18n.language?.startsWith('en')}
        onClose={() => setInspectingUser(null)}
      />
    </div>
  )
}
