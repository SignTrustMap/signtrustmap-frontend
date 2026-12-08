import { useState, useEffect, useCallback, useMemo } from 'react'
import { Link, useParams, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import {
  ArrowLeft,
  CircleNotch,
  WarningCircle,
  ArrowsClockwise,
} from '@phosphor-icons/react'
import { useToast } from '@/context/ToastContext'
import { userService, type BackendUserItem } from '@/api/services/user.service'

const SYSTEM_ROLES = [
  { code: 'ADMIN', labelKey: 'ops:mgmt_i18n.role_admin' },
  { code: 'STAFF', labelKey: 'ops:mgmt_i18n.role_staff' },
  { code: 'REVIEWER', labelKey: 'ops:mgmt_i18n.role_reviewer' },
  { code: 'SURVEYOR', labelKey: 'ops:mgmt_i18n.role_surveyor' },
  { code: 'DRIVER', labelKey: 'ops:mgmt_i18n.role_driver' },
] as const

function formatFullDateTime(dateStr: string | null | undefined, locale: string): string {
  if (!dateStr) return '—'
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return dateStr
  return d.toLocaleString(locale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function getStatusMeta(status: string, t: TFunction) {
  switch (status?.toUpperCase()) {
    case 'ACTIVE':
      return {
        label: t('ops:mgmt_i18n.user_status_active'),
        badgeClass:
          'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
        dotClass: 'bg-emerald-500',
      }
    case 'SUSPENDED':
      return {
        label: t('ops:mgmt_i18n.user_status_suspended'),
        badgeClass:
          'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
        dotClass: 'bg-amber-500',
      }
    case 'BANNED':
      return {
        label: t('ops:mgmt_i18n.user_status_banned'),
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
  const { t, i18n } = useTranslation('ops')
  const locale = i18n.language?.startsWith('en') ? 'en-US' : 'vi-VN'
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
      setLoadError(t('ops:mgmt_i18n.user_id_missing'))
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
        setLoadError(err?.message || t('ops:mgmt_i18n.user_load_error'))
      } else {
        toast.error(err?.message || t('ops:mgmt_i18n.user_refresh_error'))
      }
    } finally {
      setIsLoading(false)
    }
  }, [id, syncFormState, t, toast, user])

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
      toast.warning(t('ops:mgmt_i18n.user_min_one_role'))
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
          reason: statusReason.trim() || t('ops:mgmt_i18n.user_status_default_reason'),
        })
      }

      const refreshed = await userService.getUserById(user.id)
      setUser(refreshed)
      syncFormState(refreshed)
      toast.success(t('ops:mgmt_i18n.changes_saved_success'))
    } catch (err: any) {
      toast.error(err?.message || t('ops:mgmt_i18n.user_update_error'))
    } finally {
      setIsSaving(false)
    }
  }

  const handleCopyId = () => {
    if (!user?.id) return
    navigator.clipboard.writeText(user.id)
    toast.success(t('ops:mgmt_i18n.user_id_copied'))
  }

  const statusMeta = getStatusMeta(user?.status || 'ACTIVE', t)

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-6 w-full text-left">
      {/* Top Navigation */}
      <div className="flex items-center justify-between gap-3">
        <Link
          to={backUrl}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#E8E4E3] dark:border-white/10 bg-white dark:bg-[#0A171C] hover:bg-gray-50 dark:hover:bg-white/5 text-xs font-semibold text-gray-700 dark:text-gray-200 transition-colors shadow-2xs"
        >
          <ArrowLeft size={15} weight="bold" />
          <span>{t('ops:mgmt_i18n.back_to_list')}</span>
        </Link>

        {user && (
          <button
            type="button"
            disabled={isLoading}
            onClick={fetchUser}
            className="h-9 w-9 flex items-center justify-center rounded-xl border border-[#E8E4E3] dark:border-white/10 bg-white dark:bg-[#0A171C] hover:bg-gray-50 dark:hover:bg-white/5 text-gray-700 dark:text-gray-200 transition-colors cursor-pointer disabled:opacity-50"
            title={t('ops:mgmt_i18n.refresh')}
          >
            <ArrowsClockwise size={16} weight="bold" className={isLoading ? 'animate-spin' : ''} />
          </button>
        )}
      </div>

      {isLoading && !user ? (
        <div className="py-16 px-6 text-center space-y-3 rounded-2xl border border-[#E8E4E3] dark:border-white/10 bg-white dark:bg-[#0A171C] shadow-xs">
          <CircleNotch size={28} className="animate-spin text-[#007b8b] dark:text-[#00c4de] mx-auto" />
          <p className="text-xs text-neutral-500 font-medium">{t('ops:mgmt_i18n.loading_user_details')}</p>
        </div>
      ) : loadError || !user ? (
        <div className="py-12 px-6 text-center space-y-3 rounded-2xl border bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/30 text-gray-900 dark:text-white">
          <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-500/20 flex items-center justify-center mx-auto text-red-600 dark:text-red-400">
            <WarningCircle size={28} weight="bold" />
          </div>
          <h3 className="text-base font-bold">{t('ops:mgmt_i18n.user_not_found')}</h3>
          <p className="text-xs text-gray-600 dark:text-gray-400 max-w-md mx-auto">
            {loadError || t('ops:mgmt_i18n.user_not_found_desc')}
          </p>
          <button
            type="button"
            onClick={fetchUser}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-[#007b8b] text-white hover:bg-[#00606d] transition-colors cursor-pointer"
          >
            <ArrowsClockwise size={14} weight="bold" />
            <span>{t('ops:mgmt_i18n.retry')}</span>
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
                  {user.full_name || t('ops:mgmt_i18n.unnamed_user')}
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
                  {t('ops:mgmt_i18n.account_info_title')}
                </h2>
              </div>

              <dl className="divide-y divide-gray-100 dark:divide-white/5 text-xs px-5 sm:px-6">
                <div className="py-3.5 flex items-center justify-between gap-4">
                  <dt className="text-gray-500 dark:text-gray-400 shrink-0">{t('ops:mgmt_i18n.full_name')}</dt>
                  <dd className="font-medium text-gray-900 dark:text-gray-100 text-right truncate">
                    {user.full_name || t('ops:mgmt_i18n.unnamed_user')}
                  </dd>
                </div>

                <div className="py-3.5 flex items-center justify-between gap-4">
                  <dt className="text-gray-500 dark:text-gray-400 shrink-0">{t('ops:mgmt_i18n.email')}</dt>
                  <dd className="font-mono text-gray-900 dark:text-gray-100 text-right truncate">
                    {user.email}
                  </dd>
                </div>

                <div className="py-3.5 flex items-center justify-between gap-4">
                  <dt className="text-gray-500 dark:text-gray-400 shrink-0">{t('ops:mgmt_i18n.phone_number')}</dt>
                  <dd className="font-mono text-gray-900 dark:text-gray-100 text-right">
                    {user.phone || '—'}
                  </dd>
                </div>

                <div className="py-3.5 flex items-start justify-between gap-4">
                  <dt className="text-gray-500 dark:text-gray-400 shrink-0 pt-0.5">{t('ops:mgmt_i18n.user_id_label')}</dt>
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
                  <dt className="text-gray-500 dark:text-gray-400 shrink-0">{t('ops:mgmt_i18n.joined_date')}</dt>
                  <dd className="font-mono text-gray-900 dark:text-gray-100 text-right">
                    {formatFullDateTime(user.created_at, locale)}
                  </dd>
                </div>

                {user.updated_at && (
                  <div className="py-3.5 flex items-center justify-between gap-4">
                    <dt className="text-gray-500 dark:text-gray-400 shrink-0">{t('ops:mgmt_i18n.last_updated')}</dt>
                    <dd className="font-mono text-gray-900 dark:text-gray-100 text-right">
                      {formatFullDateTime(user.updated_at, locale)}
                    </dd>
                  </div>
                )}
              </dl>
            </div>

            {/* Right: Roles & Status Governance */}
            <div className="lg:col-span-7 rounded-2xl border border-[#E8E4E3] dark:border-white/10 bg-white dark:bg-[#0A171C] shadow-xs overflow-hidden">
              <div className="px-5 sm:px-6 py-4 border-b border-gray-100 dark:border-white/10">
                <h2 className="text-sm font-bold text-gray-900 dark:text-white">
                  {t('ops:mgmt_i18n.roles_and_status_title')}
                </h2>
              </div>

              <div className="p-5 sm:p-6 space-y-6">
                {/* Roles */}
                <div className="space-y-2.5">
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300">
                    {t('ops:mgmt_i18n.roles_label')}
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
                          {t(r.labelKey)}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Status */}
                <div className="space-y-2.5">
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300">
                    {t('ops:mgmt_i18n.account_status_label')}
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
                      {t('ops:mgmt_i18n.user_status_active')}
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
                      {t('ops:mgmt_i18n.user_status_suspended')}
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
                      {t('ops:mgmt_i18n.ban_account_btn')}
                    </button>
                  </div>

                  {selectedStatus !== user.status &&
                    (selectedStatus === 'SUSPENDED' || selectedStatus === 'BANNED') && (
                      <div className="space-y-1.5 pt-2">
                        <label className="block text-xs font-medium text-gray-600 dark:text-gray-400">
                          {t('ops:mgmt_i18n.status_change_reason_label')}
                        </label>
                        <input
                          type="text"
                          value={statusReason}
                          onChange={(e) => setStatusReason(e.target.value)}
                          placeholder={t('ops:mgmt_i18n.enter_reason_placeholder')}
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
                    {t('ops:mgmt_i18n.revert')}
                  </button>
                  <button
                    type="button"
                    disabled={!hasChanges || isSaving}
                    onClick={handleSave}
                    className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#007b8b] hover:bg-[#00606d] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {isSaving && <CircleNotch size={14} className="animate-spin" />}
                    <span>{isSaving ? t('ops:mgmt_i18n.saving') : t('ops:mgmt_i18n.save_changes')}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {user.statistics && (user.statistics.reviews || user.statistics.surveys) && (
            <div className="rounded-2xl border border-[#E8E4E3] dark:border-white/10 bg-white dark:bg-[#0A171C] shadow-xs overflow-hidden">
              <div className="px-5 sm:px-6 py-4 border-b border-gray-100 dark:border-white/10">
                <h2 className="text-sm font-bold text-gray-900 dark:text-white">
                  {t('ops:mgmt_i18n.reliability_activity_metrics')}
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
                      <span>{t('ops:mgmt_i18n.role_reviewer')}</span>
                      <span className="font-mono text-gray-500 dark:text-gray-400">
                        {t('ops:mgmt_i18n.reviews_count_label', {
                          count: user.statistics.reviews.total || 0,
                        })}
                      </span>
                    </div>

                    <dl className="rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02] divide-y divide-gray-200/60 dark:divide-white/5 text-xs px-4">
                      <div className="py-3 flex items-center justify-between gap-4">
                        <dt className="text-gray-500 dark:text-gray-400">{t('ops:mgmt_i18n.reliability_score')}</dt>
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
                        <dt className="text-gray-500 dark:text-gray-400">{t('ops:mgmt_i18n.accuracy_rate')}</dt>
                        <dd className="font-mono font-bold text-gray-900 dark:text-gray-100">
                          {user.statistics.reviews.accuracyRate ?? '—'}%
                        </dd>
                      </div>

                      <div className="py-3 flex items-center justify-between gap-4">
                        <dt className="text-gray-500 dark:text-gray-400">{t('ops:mgmt_i18n.consecutive_errors')}</dt>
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
                        <dt className="text-gray-500 dark:text-gray-400">{t('ops:mgmt_i18n.flagged_count')}</dt>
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
                      <span>{t('ops:mgmt_i18n.role_surveyor')}</span>
                      <span className="font-mono text-gray-500 dark:text-gray-400">
                        {t('ops:mgmt_i18n.surveys_count_label', {
                          count: user.statistics.surveys.total || 0,
                        })}
                      </span>
                    </div>

                    <dl className="rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02] divide-y divide-gray-200/60 dark:divide-white/5 text-xs px-4">
                      <div className="py-3 flex items-center justify-between gap-4">
                        <dt className="text-gray-500 dark:text-gray-400">{t('ops:mgmt_i18n.acceptance_rate')}</dt>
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
                        <dt className="text-gray-500 dark:text-gray-400">{t('ops:mgmt_i18n.accepted_surveys_label')}</dt>
                        <dd className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                          {user.statistics.surveys.accepted ?? 0}
                        </dd>
                      </div>

                      <div className="py-3 flex items-center justify-between gap-4">
                        <dt className="text-gray-500 dark:text-gray-400">{t('ops:mgmt_i18n.rejected_surveys_label')}</dt>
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
                        <dt className="text-gray-500 dark:text-gray-400">{t('ops:mgmt_i18n.verified_signs_on_map')}</dt>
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
