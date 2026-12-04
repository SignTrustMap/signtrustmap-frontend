import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useToast } from '@/context/ToastContext'
import { extractApiErrorMessage } from '@/api/client'
import { economyService } from '@/api/services/economy.service'
import { userService, type BackendUserItem } from '@/api/services/user.service'

export function WalletManagementTab() {
  const { i18n } = useTranslation('ops')
  const isEn = i18n.language?.startsWith('en')
  const toast = useToast()

  const [userSearch, setUserSearch] = useState('')
  const [users, setUsers] = useState<BackendUserItem[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [targetId, setTargetId] = useState('')
  const [selectedUserLabel, setSelectedUserLabel] = useState('')

  const [adjustAmount, setAdjustAmount] = useState('')
  const [adjustReason, setAdjustReason] = useState('')
  const [isAdjusting, setIsAdjusting] = useState(false)
  const [lastAdjustResult, setLastAdjustResult] = useState<{
    oldBalance: number
    newBalance: number
  } | null>(null)

  const [freezeAction, setFreezeAction] = useState<'freeze' | 'unfreeze'>('freeze')
  const [freezeReason, setFreezeReason] = useState('')
  const [isFreezing, setIsFreezing] = useState(false)

  useEffect(() => {
    let active = true
    const timer = setTimeout(async () => {
      setIsSearching(true)
      try {
        const res = await userService.getUsers({
          page: 1,
          pageSize: 8,
          search: userSearch.trim() || undefined,
        })
        if (active && Array.isArray(res?.items)) {
          setUsers(res.items)
        }
      } catch {
        // Ignore silent search errors
      } finally {
        if (active) setIsSearching(false)
      }
    }, 250)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [userSearch])

  const handleSelectUser = (user: BackendUserItem) => {
    setTargetId(user.id)
    setSelectedUserLabel(user.fullName || user.email || user.id)
    setLastAdjustResult(null)
  }

  const handleAdjustBalance = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanTarget = targetId.trim()
    const amountNum = Number(adjustAmount)
    if (!cleanTarget) {
      toast.warning(isEn ? 'Select a user or enter wallet/user ID' : 'Chọn người dùng hoặc nhập ID ví')
      return
    }
    if (!Number.isFinite(amountNum) || amountNum === 0 || !Number.isInteger(amountNum)) {
      toast.warning(isEn ? 'Enter a non-zero integer amount' : 'Nhập số credits nguyên khác 0')
      return
    }
    if (adjustReason.trim().length < 5) {
      toast.warning(isEn ? 'Reason must be at least 5 characters' : 'Lý do cần ít nhất 5 ký tự')
      return
    }

    setIsAdjusting(true)
    try {
      const res = await economyService.adjustWalletBalance(cleanTarget, {
        amount: amountNum,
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
    const cleanTarget = targetId.trim()
    if (!cleanTarget) {
      toast.warning(isEn ? 'Select a user or enter wallet/user ID' : 'Chọn người dùng hoặc nhập ID ví')
      return
    }
    if (!freezeReason.trim()) {
      toast.warning(isEn ? 'Please enter a reason' : 'Vui lòng nhập lý do')
      return
    }

    setIsFreezing(true)
    try {
      await economyService.freezeWallet(cleanTarget, {
        freeze: freezeAction === 'freeze',
        reason: freezeReason.trim(),
      })
      setFreezeReason('')
      toast.success(
        freezeAction === 'freeze'
          ? isEn
            ? 'Wallet frozen'
            : 'Đã đóng băng ví'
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

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start text-xs">
      {/* Left: Pick User or Enter ID */}
      <div className="lg:col-span-5 bg-white dark:bg-[#0A171C] border border-gray-200 dark:border-white/10 rounded-xl p-4 space-y-3">
        <h3 className="text-sm font-bold text-gray-900 dark:text-white">
          {isEn ? 'Select User' : 'Chọn người dùng'}
        </h3>

        <input
          type="text"
          value={userSearch}
          onChange={(e) => setUserSearch(e.target.value)}
          placeholder={isEn ? 'Search name or email...' : 'Tìm theo tên hoặc email...'}
          className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#061115] focus:outline-none focus:border-[#007b8b]"
        />

        <div className="divide-y divide-gray-100 dark:divide-white/5 border border-gray-200 dark:border-white/10 rounded-lg max-h-60 overflow-y-auto">
          {isSearching && users.length === 0 ? (
            <div className="py-6 text-center text-gray-400 font-mono">
              {isEn ? 'Searching...' : 'Đang tìm...'}
            </div>
          ) : users.length === 0 ? (
            <div className="py-6 text-center text-gray-400">
              {isEn ? 'No users found' : 'Không tìm thấy người dùng'}
            </div>
          ) : (
            users.map((u) => {
              const active = targetId === u.id
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => handleSelectUser(u)}
                  className={`w-full text-left px-3 py-2 transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                    active
                      ? 'bg-[#007b8b]/10 text-[#007b8b] dark:text-[#00c4de] font-semibold'
                      : 'hover:bg-gray-50 dark:hover:bg-white/5 text-gray-800 dark:text-gray-200'
                  }`}
                >
                  <span className="truncate">{u.fullName || u.email}</span>
                  <span className="text-[11px] font-mono text-gray-400 shrink-0">
                    {u.id.slice(0, 8)}
                  </span>
                </button>
              )
            })
          )}
        </div>

        <div>
          <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
            {isEn ? 'User ID or Wallet ID' : 'Mã người dùng hoặc Mã ví'}
          </label>
          <input
            type="text"
            value={targetId}
            onChange={(e) => {
              setTargetId(e.target.value)
              setSelectedUserLabel('')
            }}
            placeholder="UUID..."
            className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#061115] font-mono focus:outline-none focus:border-[#007b8b]"
          />
          {selectedUserLabel && (
            <div className="mt-1 text-[11px] text-[#007b8b] dark:text-[#00c4de] font-medium">
              {selectedUserLabel}
            </div>
          )}
        </div>
      </div>

      {/* Right: Adjust & Freeze Forms */}
      <div className="lg:col-span-7 space-y-4">
        {/* Adjust Balance */}
        <form
          onSubmit={handleAdjustBalance}
          className="bg-white dark:bg-[#0A171C] border border-gray-200 dark:border-white/10 rounded-xl p-4 space-y-3"
        >
          <h3 className="text-sm font-bold text-gray-900 dark:text-white">
            {isEn ? 'Adjust Balance' : 'Điều chỉnh số dư'}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
                {isEn ? 'Credits Amount' : 'Số credits'}
              </label>
              <input
                type="number"
                step={1}
                value={adjustAmount}
                onChange={(e) => setAdjustAmount(e.target.value)}
                placeholder="100 / -50"
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#061115] font-mono focus:outline-none focus:border-[#007b8b]"
              />
            </div>
            <div>
              <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
                {isEn ? 'Reason' : 'Lý do'}
              </label>
              <input
                type="text"
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                placeholder={isEn ? 'Enter reason...' : 'Nhập lý do...'}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#061115] focus:outline-none focus:border-[#007b8b]"
              />
            </div>
          </div>

          {lastAdjustResult && (
            <div className="px-3 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-mono">
              {lastAdjustResult.oldBalance} → {lastAdjustResult.newBalance} credits
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isAdjusting || !targetId.trim()}
              className="px-4 py-2 rounded-lg bg-[#007b8b] hover:bg-[#00606d] text-white font-bold cursor-pointer disabled:opacity-50"
            >
              {isAdjusting
                ? isEn
                  ? 'Saving...'
                  : 'Đang lưu...'
                : isEn
                  ? 'Apply adjustment'
                  : 'Cập nhật số dư'}
            </button>
          </div>
        </form>

        {/* Freeze / Unfreeze */}
        <form
          onSubmit={handleFreezeWallet}
          className="bg-white dark:bg-[#0A171C] border border-gray-200 dark:border-white/10 rounded-xl p-4 space-y-3"
        >
          <h3 className="text-sm font-bold text-gray-900 dark:text-white">
            {isEn ? 'Wallet Lock' : 'Khóa ví'}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
                {isEn ? 'Action' : 'Thao tác'}
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setFreezeAction('freeze')}
                  className={`flex-1 py-2 rounded-lg font-semibold border cursor-pointer ${
                    freezeAction === 'freeze'
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-gray-50 dark:bg-[#061115] text-gray-700 dark:text-gray-300 border-gray-200 dark:border-white/10'
                  }`}
                >
                  {isEn ? 'Freeze' : 'Đóng băng'}
                </button>
                <button
                  type="button"
                  onClick={() => setFreezeAction('unfreeze')}
                  className={`flex-1 py-2 rounded-lg font-semibold border cursor-pointer ${
                    freezeAction === 'unfreeze'
                      ? 'bg-[#007b8b] text-white border-[#007b8b]'
                      : 'bg-gray-50 dark:bg-[#061115] text-gray-700 dark:text-gray-300 border-gray-200 dark:border-white/10'
                  }`}
                >
                  {isEn ? 'Unfreeze' : 'Mở khóa'}
                </button>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
                {isEn ? 'Reason' : 'Lý do'}
              </label>
              <input
                type="text"
                value={freezeReason}
                onChange={(e) => setFreezeReason(e.target.value)}
                placeholder={isEn ? 'Enter reason...' : 'Nhập lý do...'}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#061115] focus:outline-none focus:border-[#007b8b]"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isFreezing || !targetId.trim()}
              className="px-4 py-2 rounded-lg bg-gray-900 dark:bg-white/15 hover:opacity-90 text-white font-bold cursor-pointer disabled:opacity-50"
            >
              {isFreezing
                ? isEn
                  ? 'Processing...'
                  : 'Đang xử lý...'
                : freezeAction === 'freeze'
                  ? isEn
                    ? 'Freeze wallet'
                    : 'Đóng băng ví'
                  : isEn
                    ? 'Unfreeze wallet'
                    : 'Mở khóa ví'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
