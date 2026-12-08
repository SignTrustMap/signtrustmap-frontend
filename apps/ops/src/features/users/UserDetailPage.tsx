import { useState, useEffect, useCallback, useMemo } from 'react'
import { Link, useParams, useLocation } from 'react-router-dom'
import {
  ArrowLeft,
  CircleNotch,
  WarningCircle,
  ArrowsClockwise,
} from '@phosphor-icons/react'
import { useToast } from '@/context/ToastContext'
import { userService, type BackendUserItem } from '@/api/services/user.service'

const SYSTEM_ROLES = [
  { code: 'ADMIN', label: 'Admin' },
  { code: 'STAFF', label: 'Staff' },
  { code: 'REVIEWER', label: 'Reviewer' },
  { code: 'SURVEYOR', label: 'Surveyor' },
  { code: 'DRIVER', label: 'Driver' },
] as const

function formatFullDateTime(dateStr?: string | null): string {
  if (!dateStr) return '—'
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return dateStr
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function getStatusMeta(status: string) {
  switch (status?.toUpperCase()) {
    case 'ACTIVE':
      return {
        label: 'Hoạt động',
        badgeClass:
          'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
        dotClass: 'bg-emerald-500',
      }
    case 'SUSPENDED':
      return {
        label: 'Tạm khóa',
        badgeClass:
          'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
        dotClass: 'bg-amber-500',
      }
    case 'BANNED':
      return {
        label: 'Đã khóa',
        badgeClass:
          'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20',
        dotClass: 'bg-red-500',
      }
    default:
      return {
        label: status || '—',
        badgeClass:
          'bg-gray-100 text-gray-600 dark:bg-white/5 dark:text-gray-400 border-gray-200 dark:border-white/10',
        dotClass: 'bg-gray-400',
      }
  }
}

function UserAvatar({ url, name }: { url?: string | null; name?: string }) {
  const [imgError, setImgError] = useState(false)

  useEffect(() => {
    setImgError(false)
  }, [url])

  const words = (name || '').trim().split(/\s+/).filter(Boolean)
  const initials =
    words.length >= 2
      ? (words[0][0] + words[words.length - 1][0]).toUpperCase()
      : (words[0]?.[0] || 'U').toUpperCase()

  if (url && !imgError) {
    return (
      <img
        src={url}
        alt={name || 'Avatar'}
        onError={() => setImgError(true)}
        className="w-14 h-14 rounded-full object-cover border border-gray-200 dark:border-white/10 bg-gray-100 dark:bg-white/10 shrink-0"
      />
    )
  }

  return (
    <div className="w-14 h-14 rounded-full border border-gray-200 dark:border-white/10 bg-gray-100 dark:bg-white/5 text-gray-700 dark:text-gray-200 flex items-center justify-center font-bold text-lg shrink-0 select-none">
      {initials}
    </div>
  )
}

/**
 * Dedicated user profile & access management page for Ops Admin.
 */
export default function UserDetailPage() {
  const { id } = useParams<{ id: string }>()
  const location = useLocation()
  const toast = useToast()

  const locationState = location.state as { user?: BackendUserItem; backTo?: string } | null
  const initialUser = locationState?.user ?? null
  const backUrl =
    locationState?.backTo && locationState.backTo.startsWith('/users')
      ? locationState.backTo
      : '/users'

  const [user, setUser] = useState<BackendUserItem | null>(initialUser)
  const [isLoading, setIsLoading] = useState<boolean>(!initialUser)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [selectedRoles, setSelectedRoles] = useState<string[]>(() =>
    Array.isArray(initialUser?.roles) ? initialUser.roles.map((r) => r.toUpperCase()) : []
  )
  const [selectedStatus, setSelectedStatus] = useState<'ACTIVE' | 'SUSPENDED' | 'BANNED'>(
    initialUser?.status || 'ACTIVE'
  )
  const [statusReason, setStatusReason] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  const syncFormState = useCallback((target: BackendUserItem) => {
    setSelectedRoles(Array.isArray(target.roles) ? target.roles.map((r) => r.toUpperCase()) : [])
    setSelectedStatus(target.status || 'ACTIVE')
    setStatusReason('')
  }, [])

  const fetchUser = useCallback(async () => {
    if (!id) {
      setLoadError('Không tìm thấy mã người dùng')
      setIsLoading(false)
      return
    }
    setIsLoading((prev) => (user ? prev : true))
    setLoadError(null)
    try {
      const data = await userService.getUserById(id)
      setUser(data)
      syncFormState(data)
    } catch (err: any) {
      if (!user) {
        setLoadError(err?.message || 'Không thể tải thông tin người dùng')
      } else {
        toast.error(err?.message || 'Không thể làm mới thông tin người dùng')
      }
    } finally {
      setIsLoading(false)
    }
  }, [id, syncFormState, toast, user])

  useEffect(() => {
    fetchUser()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const handleToggleRole = (roleCode: string) => {
    const code = roleCode.toUpperCase()
    setSelectedRoles((prev) =>
      prev.includes(code) ? prev.filter((r) => r !== code) : [...prev, code]
    )
  }

  const hasChanges = useMemo(() => {
    if (!user) return false
    const origRoles = [...(user.roles || [])].map((r) => r.toUpperCase()).sort()
    const nextRoles = [...selectedRoles].map((r) => r.toUpperCase()).sort()
    const rolesChanged =
      origRoles.length !== nextRoles.length || origRoles.some((r, idx) => r !== nextRoles[idx])
    const statusChanged = selectedStatus !== user.status
    return rolesChanged || statusChanged
  }, [user, selectedRoles, selectedStatus])

  const handleSave = async () => {
    if (!user) return
    if (selectedRoles.length === 0) {
      toast.warning('Người dùng phải có ít nhất 1 vai trò')
      return
    }

    setIsSaving(true)
    try {
      const originalRoles = (user.roles || []).map((r) => r.toUpperCase())
      const newRoles = selectedRoles.map((r) => r.toUpperCase())

      const rolesToAdd = newRoles.filter((r) => !originalRoles.includes(r))
      for (const r of rolesToAdd) {
        await userService.assignRole(user.id, { roleCode: r, isActive: true })
      }

      const rolesToRemove = originalRoles.filter((r) => !newRoles.includes(r))
      for (const r of rolesToRemove) {
        await userService.assignRole(user.id, { roleCode: r, isActive: false })
      }

      if (selectedStatus !== user.status) {
        await userService.updateStatus(user.id, {
          status: selectedStatus,
          reason: statusReason.trim() || 'Admin cập nhật trạng thái từ Ops Portal',
        })
      }

      const refreshed = await userService.getUserById(user.id)
      setUser(refreshed)
      syncFormState(refreshed)
      toast.success('Đã lưu thay đổi thành công')
    } catch (err: any) {
      toast.error(err?.message || 'Không thể cập nhật thông tin người dùng')
    } finally {
      setIsSaving(false)
    }
  }

  const handleCopyId = () => {
    if (!user?.id) return
    navigator.clipboard.writeText(user.id)
    toast.success('Đã sao chép mã người dùng')
  }

  const statusMeta = getStatusMeta(user?.status || 'ACTIVE')

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-6 w-full text-left">
      {/* Top Navigation */}
      <div className="flex items-center justify-between gap-3">
        <Link
          to={backUrl}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#E8E4E3] dark:border-white/10 bg-white dark:bg-[#0A171C] hover:bg-gray-50 dark:hover:bg-white/5 text-xs font-semibold text-gray-700 dark:text-gray-200 transition-colors shadow-2xs"
        >
          <ArrowLeft size={15} weight="bold" />
          <span>Quay lại danh sách</span>
        </Link>

        {user && (
          <button
            type="button"
            disabled={isLoading}
            onClick={fetchUser}
            className="h-9 w-9 flex items-center justify-center rounded-xl border border-[#E8E4E3] dark:border-white/10 bg-white dark:bg-[#0A171C] hover:bg-gray-50 dark:hover:bg-white/5 text-gray-700 dark:text-gray-200 transition-colors cursor-pointer disabled:opacity-50"
            title="Làm mới"
          >
            <ArrowsClockwise size={16} weight="bold" className={isLoading ? 'animate-spin' : ''} />
          </button>
        )}
      </div>

      {isLoading && !user ? (
        <div className="py-16 px-6 text-center space-y-3 rounded-2xl border border-[#E8E4E3] dark:border-white/10 bg-white dark:bg-[#0A171C] shadow-xs">
          <CircleNotch size={28} className="animate-spin text-[#007b8b] dark:text-[#00c4de] mx-auto" />
          <p className="text-xs text-neutral-500 font-medium">Đang tải thông tin người dùng...</p>
        </div>
      ) : loadError || !user ? (
        <div className="py-12 px-6 text-center space-y-3 rounded-2xl border bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/30 text-gray-900 dark:text-white">
          <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-500/20 flex items-center justify-center mx-auto text-red-600 dark:text-red-400">
            <WarningCircle size={28} weight="bold" />
          </div>
          <h3 className="text-base font-bold">Không tìm thấy người dùng</h3>
          <p className="text-xs text-gray-600 dark:text-gray-400 max-w-md mx-auto">
            {loadError || 'Tài khoản không tồn tại hoặc đã bị xóa'}
          </p>
          <button
            type="button"
            onClick={fetchUser}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-[#007b8b] text-white hover:bg-[#00606d] transition-colors cursor-pointer"
          >
            <ArrowsClockwise size={14} weight="bold" />
            <span>Thử lại</span>
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Clean Admin Identity Header */}
          <div className="rounded-2xl border border-[#E8E4E3] dark:border-white/10 bg-white dark:bg-[#0A171C] shadow-xs p-5 sm:p-6 flex items-center gap-4">
            <UserAvatar url={user.avatar_url} name={user.full_name} />
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white truncate">
                  {user.full_name || 'Chưa đặt tên'}
                </h1>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${statusMeta.badgeClass}`}
                >
                  {statusMeta.label}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 font-mono truncate">
                {user.email}
              </p>
            </div>
          </div>

          {/* Two-Column Admin Workspace */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Account Metadata */}
            <div className="lg:col-span-5 rounded-2xl border border-[#E8E4E3] dark:border-white/10 bg-white dark:bg-[#0A171C] shadow-xs overflow-hidden">
              <div className="px-5 sm:px-6 py-4 border-b border-gray-100 dark:border-white/10">
                <h2 className="text-sm font-bold text-gray-900 dark:text-white">
                  Thông tin tài khoản
                </h2>
              </div>

              <dl className="divide-y divide-gray-100 dark:divide-white/5 text-xs px-5 sm:px-6">
                <div className="py-3.5 flex items-center justify-between gap-4">
                  <dt className="text-gray-500 dark:text-gray-400 shrink-0">Họ và tên</dt>
                  <dd className="font-medium text-gray-900 dark:text-gray-100 text-right truncate">
                    {user.full_name || 'Chưa đặt tên'}
                  </dd>
                </div>

                <div className="py-3.5 flex items-center justify-between gap-4">
                  <dt className="text-gray-500 dark:text-gray-400 shrink-0">Email</dt>
                  <dd className="font-mono text-gray-900 dark:text-gray-100 text-right truncate">
                    {user.email}
                  </dd>
                </div>

                <div className="py-3.5 flex items-center justify-between gap-4">
                  <dt className="text-gray-500 dark:text-gray-400 shrink-0">Số điện thoại</dt>
                  <dd className="font-mono text-gray-900 dark:text-gray-100 text-right">
                    {user.phone || '—'}
                  </dd>
                </div>

                <div className="py-3.5 flex items-start justify-between gap-4">
                  <dt className="text-gray-500 dark:text-gray-400 shrink-0 pt-0.5">Mã người dùng</dt>
                  <dd className="text-right">
                    <button
                      type="button"
                      onClick={handleCopyId}
                      className="font-mono text-[11px] text-gray-700 dark:text-gray-300 hover:text-[#007b8b] dark:hover:text-[#00c4de] break-all cursor-pointer transition-colors text-right"
                    >
                      {user.id}
                    </button>
                  </dd>
                </div>

                <div className="py-3.5 flex items-center justify-between gap-4">
                  <dt className="text-gray-500 dark:text-gray-400 shrink-0">Ngày tham gia</dt>
                  <dd className="font-mono text-gray-900 dark:text-gray-100 text-right">
                    {formatFullDateTime(user.created_at)}
                  </dd>
                </div>

                {user.updated_at && (
                  <div className="py-3.5 flex items-center justify-between gap-4">
                    <dt className="text-gray-500 dark:text-gray-400 shrink-0">Cập nhật lần cuối</dt>
                    <dd className="font-mono text-gray-900 dark:text-gray-100 text-right">
                      {formatFullDateTime(user.updated_at)}
                    </dd>
                  </div>
                )}
              </dl>
            </div>

            {/* Right: Roles & Status Governance */}
            <div className="lg:col-span-7 rounded-2xl border border-[#E8E4E3] dark:border-white/10 bg-white dark:bg-[#0A171C] shadow-xs overflow-hidden">
              <div className="px-5 sm:px-6 py-4 border-b border-gray-100 dark:border-white/10">
                <h2 className="text-sm font-bold text-gray-900 dark:text-white">
                  Vai trò và trạng thái
                </h2>
              </div>

              <div className="p-5 sm:p-6 space-y-6">
                {/* Roles */}
                <div className="space-y-2.5">
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300">
                    Vai trò
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                    {SYSTEM_ROLES.map((r) => {
                      const isSelected = selectedRoles.includes(r.code)
                      return (
                        <button
                          key={r.code}
                          type="button"
                          onClick={() => handleToggleRole(r.code)}
                          className={`py-2.5 px-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer text-center ${
                            isSelected
                              ? 'border-[#007b8b] bg-[#007b8b]/10 text-[#007b8b] dark:border-[#00c4de] dark:bg-[#00c4de]/15 dark:text-[#00c4de]'
                              : 'bg-white dark:bg-white/[0.02] border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5'
                          }`}
                        >
                          {r.label}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Status */}
                <div className="space-y-2.5">
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300">
                    Trạng thái tài khoản
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedStatus('ACTIVE')}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer text-center ${
                        selectedStatus === 'ACTIVE'
                          ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                          : 'bg-white dark:bg-white/[0.02] border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5'
                      }`}
                    >
                      Hoạt động
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedStatus('SUSPENDED')}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer text-center ${
                        selectedStatus === 'SUSPENDED'
                          ? 'border-amber-500/60 bg-amber-500/10 text-amber-700 dark:text-amber-400'
                          : 'bg-white dark:bg-white/[0.02] border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5'
                      }`}
                    >
                      Tạm khóa
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedStatus('BANNED')}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer text-center ${
                        selectedStatus === 'BANNED'
                          ? 'border-red-500/60 bg-red-500/10 text-red-700 dark:text-red-400'
                          : 'bg-white dark:bg-white/[0.02] border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5'
                      }`}
                    >
                      Khóa tài khoản
                    </button>
                  </div>

                  {selectedStatus !== user.status &&
                    (selectedStatus === 'SUSPENDED' || selectedStatus === 'BANNED') && (
                      <div className="space-y-1.5 pt-2">
                        <label className="block text-xs font-medium text-gray-600 dark:text-gray-400">
                          Lý do thay đổi trạng thái
                        </label>
                        <input
                          type="text"
                          value={statusReason}
                          onChange={(e) => setStatusReason(e.target.value)}
                          placeholder="Nhập lý do..."
                          className="w-full px-3.5 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-white dark:bg-white/5 text-xs text-gray-900 dark:text-white placeholder-gray-400 focus:outline-hidden focus:ring-2 focus:ring-[#007b8b]/30 focus:border-[#007b8b]"
                        />
                      </div>
                    )}
                </div>

                {/* Action Footer */}
                <div className="pt-4 border-t border-gray-100 dark:border-white/10 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    disabled={!hasChanges || isSaving}
                    onClick={() => syncFormState(user)}
                    className="px-4 py-2 rounded-xl border border-gray-200 dark:border-white/15 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Hoàn tác
                  </button>
                  <button
                    type="button"
                    disabled={!hasChanges || isSaving}
                    onClick={handleSave}
                    className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#007b8b] hover:bg-[#00606d] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {isSaving && <CircleNotch size={14} className="animate-spin" />}
                    <span>{isSaving ? 'Đang lưu...' : 'Lưu thay đổi'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {user.statistics && (user.statistics.reviews || user.statistics.surveys) && (
            <div className="rounded-2xl border border-[#E8E4E3] dark:border-white/10 bg-white dark:bg-[#0A171C] shadow-xs overflow-hidden">
              <div className="px-5 sm:px-6 py-4 border-b border-gray-100 dark:border-white/10">
                <h2 className="text-sm font-bold text-gray-900 dark:text-white">
                  Chỉ số uy tín và hoạt động
                </h2>
              </div>

              <div
                className={`p-5 sm:p-6 grid grid-cols-1 ${
                  user.statistics.reviews && user.statistics.surveys ? 'md:grid-cols-2' : ''
                } gap-6`}
              >
                {user.statistics.reviews && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-semibold text-gray-800 dark:text-gray-200">
                      <span>Reviewer</span>
                      <span className="font-mono text-gray-500 dark:text-gray-400">
                        {user.statistics.reviews.total || 0} lượt duyệt
                      </span>
                    </div>

                    <dl className="rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02] divide-y divide-gray-200/60 dark:divide-white/5 text-xs px-4">
                      <div className="py-3 flex items-center justify-between gap-4">
                        <dt className="text-gray-500 dark:text-gray-400">Độ tin cậy</dt>
                        <dd
                          className={`font-mono font-bold ${
                            Number(user.statistics.reviews.reliabilityScore || 0) < 60
                              ? 'text-red-600 dark:text-red-400'
                              : Number(user.statistics.reviews.reliabilityScore || 0) >= 80
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {user.statistics.reviews.reliabilityScore ?? '—'}%
                        </dd>
                      </div>

                      <div className="py-3 flex items-center justify-between gap-4">
                        <dt className="text-gray-500 dark:text-gray-400">Tỷ lệ chính xác</dt>
                        <dd className="font-mono font-bold text-gray-900 dark:text-gray-100">
                          {user.statistics.reviews.accuracyRate ?? '—'}%
                        </dd>
                      </div>

                      <div className="py-3 flex items-center justify-between gap-4">
                        <dt className="text-gray-500 dark:text-gray-400">Lỗi liên tiếp</dt>
                        <dd
                          className={`font-mono font-bold ${
                            Number(user.statistics.reviews.consecutiveErrors || 0) > 0
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-gray-900 dark:text-gray-100'
                          }`}
                        >
                          {user.statistics.reviews.consecutiveErrors ?? 0}
                        </dd>
                      </div>

                      <div className="py-3 flex items-center justify-between gap-4">
                        <dt className="text-gray-500 dark:text-gray-400">Gắn cờ vi phạm</dt>
                        <dd
                          className={`font-mono font-bold ${
                            Number(user.statistics.reviews.flagged || 0) > 0
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-gray-900 dark:text-gray-100'
                          }`}
                        >
                          {user.statistics.reviews.flagged ?? 0}
                        </dd>
                      </div>
                    </dl>
                  </div>
                )}

                {user.statistics.surveys && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-semibold text-gray-800 dark:text-gray-200">
                      <span>Surveyor</span>
                      <span className="font-mono text-gray-500 dark:text-gray-400">
                        {user.statistics.surveys.total || 0} lượt khảo sát
                      </span>
                    </div>

                    <dl className="rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02] divide-y divide-gray-200/60 dark:divide-white/5 text-xs px-4">
                      <div className="py-3 flex items-center justify-between gap-4">
                        <dt className="text-gray-500 dark:text-gray-400">Tỷ lệ chấp thuận</dt>
                        <dd
                          className={`font-mono font-bold ${
                            Number(user.statistics.surveys.acceptanceRate || 0) < 60
                              ? 'text-red-600 dark:text-red-400'
                              : Number(user.statistics.surveys.acceptanceRate || 0) >= 80
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {user.statistics.surveys.acceptanceRate ?? '—'}%
                        </dd>
                      </div>

                      <div className="py-3 flex items-center justify-between gap-4">
                        <dt className="text-gray-500 dark:text-gray-400">Khảo sát hợp lệ</dt>
                        <dd className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                          {user.statistics.surveys.accepted ?? 0}
                        </dd>
                      </div>

                      <div className="py-3 flex items-center justify-between gap-4">
                        <dt className="text-gray-500 dark:text-gray-400">Bị từ chối</dt>
                        <dd
                          className={`font-mono font-bold ${
                            Number(user.statistics.surveys.rejected || 0) > 0
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-gray-900 dark:text-gray-100'
                          }`}
                        >
                          {user.statistics.surveys.rejected ?? 0}
                        </dd>
                      </div>

                      <div className="py-3 flex items-center justify-between gap-4">
                        <dt className="text-gray-500 dark:text-gray-400">Biển đã lên bản đồ</dt>
                        <dd className="font-mono font-bold text-[#007b8b] dark:text-[#00c4de]">
                          {user.statistics.surveys.candidatesVerified ?? 0}
                        </dd>
                      </div>
                    </dl>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
