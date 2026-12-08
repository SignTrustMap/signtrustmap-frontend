import { useState, useEffect, useCallback } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { useToast } from '@/context/ToastContext'
import PageHeader from '@/components/common/PageHeader'
import { DataFilterBar } from '@/components/common/DataFilterBar'
import { TableEmptyRow } from '@/components/common/ListEmptyState'
import CustomSelect from '@/components/common/CustomSelect'
import { Pagination } from '@/components/common/Pagination'
import { usePersistedPageSize, STANDARD_PAGE_SIZE_OPTIONS } from '@shared/ui'
import { useUrlPage } from '@/hooks/useUrlPage'
import { getListCache, setListCache } from '@/utils/listCache'
import { ModalPortal } from '@/components/common/ModalPortal'
import {
  ArrowsClockwise,
  CircleNotch,
  X,
} from '@phosphor-icons/react'
import {
  userService,
  type BackendUserItem,
  type LowReliabilityUserItem,
  type BanWaveResponse,
} from '@/api/services/user.service'

const ROLE_LABEL_KEYS: Record<string, string> = {
  ADMIN: 'ops:mgmt_i18n.role_admin',
  STAFF: 'ops:mgmt_i18n.role_staff',
  REVIEWER: 'ops:mgmt_i18n.role_reviewer',
  SURVEYOR: 'ops:mgmt_i18n.role_surveyor',
  DRIVER: 'ops:mgmt_i18n.role_driver',
}

function formatRoleName(code: string, t: TFunction): string {
  const upper = (code || '').toUpperCase()
  const key = ROLE_LABEL_KEYS[upper]
  return key ? t(key) : code
}

function formatShortDate(dateStr: string | null | undefined, locale: string): string {
  if (!dateStr) return '—'
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return dateStr
  return d.toLocaleDateString(locale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

function getStatusMeta(status: string, t: TFunction) {
  switch (status?.toUpperCase()) {
    case 'ACTIVE':
      return {
        label: t('ops:mgmt_i18n.user_status_active'),
        textColor: 'text-emerald-700 dark:text-emerald-400 font-medium',
      }
    case 'SUSPENDED':
      return {
        label: t('ops:mgmt_i18n.user_status_suspended'),
        textColor: 'text-amber-700 dark:text-amber-400 font-medium',
      }
    case 'BANNED':
      return {
        label: t('ops:mgmt_i18n.user_status_banned'),
        textColor: 'text-red-700 dark:text-red-400 font-medium',
      }
    default:
      return {
        label: status || '—',
        textColor: 'text-gray-600 dark:text-gray-400',
      }
  }
}

function UserAvatar({
  url,
  name,
  size = 'sm',
  className = '',
}: {
  url?: string | null
  name?: string
  size?: 'sm' | 'md'
  className?: string
}) {
  const [imgError, setImgError] = useState(false)

  useEffect(() => {
    setImgError(false)
  }, [url])

  const words = (name || '').trim().split(/\s+/).filter(Boolean)
  const initials =
    words.length >= 2
      ? (words[0][0] + words[words.length - 1][0]).toUpperCase()
      : (words[0]?.[0] || 'U').toUpperCase()

  const dim = size === 'md' ? 'w-10 h-10 text-xs' : 'w-8 h-8 text-[11px]'

  if (url && !imgError) {
    return (
      <img
        src={url}
        alt={name || ''}
        onError={() => setImgError(true)}
        className={`${dim} rounded-full object-cover border border-gray-200 dark:border-white/10 shrink-0 ${className}`}
      />
    )
  }

  return (
    <div
      className={`${dim} rounded-full bg-neutral-100 dark:bg-white/10 text-neutral-700 dark:text-neutral-300 font-semibold flex items-center justify-center shrink-0 border border-neutral-200/60 dark:border-white/10 select-none font-mono ${className}`}
    >
      {initials}
    </div>
  )
}

export default function UsersPage() {
  const { t, i18n } = useTranslation(['ops', 'common'])
  const locale = i18n.language?.startsWith('en') ? 'en-US' : 'vi-VN'
  const toast = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()

  const activeTab = searchParams.get('tab') === 'low_reliability' ? 'low_reliability' : 'all'

  const handleTabChange = (tab: 'all' | 'low_reliability') => {
    const next = new URLSearchParams(searchParams)
    if (tab === 'all') {
      next.delete('tab')
    } else {
      next.set('tab', tab)
    }
    setSearchParams(next, { replace: true })
  }

  // Real API State (Zero mock data)
  const [users, setUsers] = useState<BackendUserItem[]>([])
  const [totalCount, setTotalCount] = useState<number>(0)
  const [isLoading, setIsLoading] = useState<boolean>(true)

  // Filters & Pagination
  const [searchTerm, setSearchTerm] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('ACTIVE')
  const [sortOption, setSortOption] = useState<'createdAt_desc' | 'createdAt_asc' | 'fullName_asc' | 'fullName_desc'>('createdAt_desc')
  const [currentPage, setCurrentPage] = useUrlPage()
  const [pageSize, setPageSize] = usePersistedPageSize('ops:users')

  // Low Reliability Users State
  const [lowUsers, setLowUsers] = useState<LowReliabilityUserItem[]>([])
  const [lowTotalCount, setLowTotalCount] = useState<number>(0)
  const [isLowLoading, setIsLowLoading] = useState<boolean>(false)
  const [thresholdInput, setThresholdInput] = useState<number>(50)
  const [minReviewsInput, setMinReviewsInput] = useState<number>(1)
  const [lowCurrentPage, setLowCurrentPage] = useUrlPage('lowPage')
  const [lowPageSize, setLowPageSize] = useState<number>(10)

  // Ban Wave Modal State
  const [isBanWaveModalOpen, setIsBanWaveModalOpen] = useState(false)
  const [isBanWavePreviewing, setIsBanWavePreviewing] = useState(false)
  const [banWavePreview, setBanWavePreview] = useState<BanWaveResponse | null>(null)
  const [banWaveReason, setBanWaveReason] = useState(() =>
    t('ops:mgmt_i18n.default_low_reliability_reason')
  )
  const [isBanWaveExecuting, setIsBanWaveExecuting] = useState(false)

  // Single User Ban Modal State
  const [banTargetUser, setBanTargetUser] = useState<LowReliabilityUserItem | null>(null)
  const [singleBanReason, setSingleBanReason] = useState(() =>
    t('ops:mgmt_i18n.default_low_reliability_reason')
  )
  const [isSingleBanning, setIsSingleBanning] = useState(false)

  // Debounce search input by 300ms
  useEffect(() => {
    if (searchTerm === debouncedSearch) return
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm)
      setCurrentPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchTerm, debouncedSearch, setCurrentPage])

  // Fetch users directly from real NestJS API
  const fetchUsers = useCallback(async (force = false) => {
    const cacheKey = `users:${currentPage}:${pageSize}:${debouncedSearch.trim()}:${roleFilter}:${statusFilter}:${sortOption}`
    const cached = !force ? getListCache<{ items: BackendUserItem[]; total: number }>(cacheKey) : null
    if (cached) {
      setUsers(cached.items)
      setTotalCount(cached.total)
      setIsLoading(false)
    } else {
      setIsLoading(true)
    }
    const [sortBy, sortOrder] = sortOption.split('_') as [
      'createdAt' | 'fullName',
      'asc' | 'desc',
    ]
    try {
      const response = await userService.getUsers({
        page: currentPage,
        pageSize,
        search: debouncedSearch.trim() || undefined,
        role: roleFilter !== 'all' ? roleFilter : undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        sortBy,
        sortOrder,
      })

      if (response && Array.isArray(response.items)) {
        const total = response.total ?? response.items.length
        setUsers(response.items)
        setTotalCount(total)
        setListCache(cacheKey, { items: response.items, total })
      } else {
        setUsers([])
        setTotalCount(0)
      }
    } catch (err: any) {
      // If remote backend returns 500 for role query (pending deployment of backend fix),
      // gracefully fetch without role param and filter locally so user experience is uninterrupted
      if (roleFilter !== 'all') {
        try {
          const fallbackRes = await userService.getUsers({
            page: 1,
            pageSize: 100,
            search: debouncedSearch.trim() || undefined,
            status: statusFilter !== 'all' ? statusFilter : undefined,
            sortBy,
            sortOrder,
          })
          if (fallbackRes && Array.isArray(fallbackRes.items)) {
            const matched = fallbackRes.items.filter((u) =>
              (u.roles || []).some((r) => r.toUpperCase() === roleFilter.toUpperCase())
            )
            setUsers(matched.slice((currentPage - 1) * pageSize, currentPage * pageSize))
            setTotalCount(matched.length)
            setIsLoading(false)
            return
          }
        } catch {
          // If fallback fails too, proceed to error toast
        }
      }

      console.error('Failed to load users from API:', err)
      toast.error(err?.message || t('ops:mgmt_i18n.users_load_error'))
      setUsers([])
      setTotalCount(0)
    } finally {
      setIsLoading(false)
    }
  }, [currentPage, pageSize, debouncedSearch, roleFilter, statusFilter, sortOption, t, toast])

  useEffect(() => {
    fetchUsers()
  }, [fetchUsers])

  // Fetch low-reliability users
  const fetchLowUsers = useCallback(async () => {
    setIsLowLoading(true)
    try {
      const res = await userService.getLowReliabilityUsers({
        threshold: thresholdInput,
        minReviews: minReviewsInput,
        page: lowCurrentPage,
        pageSize: lowPageSize,
      })
      if (res && Array.isArray(res.items)) {
        setLowUsers(res.items)
        setLowTotalCount(res.total ?? res.items.length)
      } else {
        setLowUsers([])
        setLowTotalCount(0)
      }
    } catch (err: any) {
      toast.error(err?.message || t('ops:mgmt_i18n.low_rel_load_error'))
      setLowUsers([])
      setLowTotalCount(0)
    } finally {
      setIsLowLoading(false)
    }
  }, [thresholdInput, minReviewsInput, lowCurrentPage, lowPageSize, t, toast])

  useEffect(() => {
    if (activeTab === 'low_reliability') {
      fetchLowUsers()
    }
  }, [activeTab, fetchLowUsers])

  const handleOpenBanWave = async () => {
    setIsBanWaveModalOpen(true)
    setIsBanWavePreviewing(true)
    setBanWavePreview(null)
    setBanWaveReason(t('ops:mgmt_i18n.default_low_reliability_reason'))
    try {
      const res = await userService.executeBanWave({
        reliabilityThreshold: thresholdInput,
        minReviews: minReviewsInput,
        dryRun: true,
      })
      setBanWavePreview(res)
    } catch (err: any) {
      toast.error(err?.message || t('ops:mgmt_i18n.ban_wave_preview_error'))
    } finally {
      setIsBanWavePreviewing(false)
    }
  }

  const handleConfirmBanWave = async () => {
    if (!banWavePreview || banWavePreview.matchedCount === 0) return
    setIsBanWaveExecuting(true)
    try {
      const res = await userService.executeBanWave({
        reliabilityThreshold: thresholdInput,
        minReviews: minReviewsInput,
        reason: banWaveReason.trim() || t('ops:mgmt_i18n.default_low_reliability_reason'),
        dryRun: false,
      })
      toast.success(t('ops:mgmt_i18n.ban_wave_success', { count: res.bannedCount }))
      setIsBanWaveModalOpen(false)
      fetchLowUsers()
      fetchUsers()
    } catch (err: any) {
      toast.error(err?.message || t('ops:mgmt_i18n.ban_wave_error'))
    } finally {
      setIsBanWaveExecuting(false)
    }
  }

  const handleConfirmSingleBan = async () => {
    if (!banTargetUser) return
    setIsSingleBanning(true)
    try {
      await userService.updateStatus(banTargetUser.id, {
        status: 'BANNED',
        reason: singleBanReason.trim() || t('ops:mgmt_i18n.default_low_reliability_reason'),
      })
      toast.success(
        t('ops:mgmt_i18n.ban_single_success', {
          name: banTargetUser.fullName || banTargetUser.email,
        })
      )
      setBanTargetUser(null)
      fetchLowUsers()
      fetchUsers()
    } catch (err: any) {
      toast.error(err?.message || t('ops:mgmt_i18n.ban_single_error'))
    } finally {
      setIsSingleBanning(false)
    }
  }

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-6 w-full animate-in fade-in duration-200">
      {/* ─── PAGE HEADER ──────────────────────────────────────────────── */}
      <PageHeader
        title={t('users.title')}
        actions={
          <button
            type="button"
            disabled={activeTab === 'all' ? isLoading : isLowLoading}
            onClick={() => {
              if (activeTab === 'all') {
                fetchUsers(true)
              } else {
                fetchLowUsers()
              }
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold text-gray-700 dark:text-gray-300 bg-white dark:bg-[#071317] border border-[#E8E4E3] dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 rounded-xl transition-all cursor-pointer disabled:opacity-50"
          >
            <ArrowsClockwise size={16} className={(activeTab === 'all' ? isLoading : isLowLoading) ? 'animate-spin' : ''} />
            <span>{t('ops:mgmt_i18n.refresh')}</span>
          </button>
        }
      />

      {/* ─── SEGMENTED TAB NAVIGATION BAR ─────────────────────────────── */}
      <div className="p-1 bg-neutral-100 dark:bg-neutral-900/80 border border-neutral-200/80 dark:border-white/10 rounded-xl inline-flex items-center gap-1 shadow-2xs max-w-full overflow-x-auto flex-nowrap scrollbar-none">
        <button
          type="button"
          onClick={() => handleTabChange('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors duration-150 whitespace-nowrap flex items-center gap-1.5 cursor-pointer shrink-0 ${activeTab === 'all'
            ? 'bg-white dark:bg-[#0A171C] text-neutral-900 dark:text-white shadow-xs border border-neutral-200/60 dark:border-white/10'
            : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/5 border border-transparent'
            }`}
        >
          <span>{t('ops:mgmt_i18n.tab_users_list')}</span>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange('low_reliability')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors duration-150 whitespace-nowrap flex items-center gap-1.5 cursor-pointer shrink-0 ${activeTab === 'low_reliability'
            ? 'bg-white dark:bg-[#0A171C] text-neutral-900 dark:text-white shadow-xs border border-neutral-200/60 dark:border-white/10'
            : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/5 border border-transparent'
            }`}
        >
          <span>{t('ops:mgmt_i18n.tab_low_reliability')}</span>
        </button>
      </div>

      {activeTab === 'all' ? (
        <>
          {/* ─── DATA FILTER BAR ───────────────────────────────────────────── */}
          <DataFilterBar
            searchQuery={searchTerm}
            onSearchChange={setSearchTerm}
            searchPlaceholder={t('ops:mgmt_i18n.users_search_placeholder')}
            sortOptions={[
              { id: 'createdAt_desc', label: t('ops:mgmt_i18n.sort_newest') },
              { id: 'createdAt_asc', label: t('ops:mgmt_i18n.sort_oldest') },
              { id: 'fullName_asc', label: t('ops:mgmt_i18n.sort_name_asc') },
              { id: 'fullName_desc', label: t('ops:mgmt_i18n.sort_name_desc') },
            ]}
            selectedSort={sortOption}
            onSelectSort={(val) => {
              setSortOption(val as 'createdAt_desc' | 'createdAt_asc' | 'fullName_asc' | 'fullName_desc')
              setCurrentPage(1)
            }}
          >
            {/* Role Filter */}
            <CustomSelect
              value={roleFilter}
              onChange={(val) => {
                setRoleFilter(val)
                setCurrentPage(1)
              }}
              size="sm"
              options={[
                { value: 'all', label: t('ops:mgmt_i18n.all_roles') },
                { value: 'ADMIN', label: t('ops:mgmt_i18n.role_admin') },
                { value: 'STAFF', label: t('ops:mgmt_i18n.role_staff') },
                { value: 'REVIEWER', label: t('ops:mgmt_i18n.role_reviewer') },
                { value: 'SURVEYOR', label: t('ops:mgmt_i18n.role_surveyor') },
                { value: 'DRIVER', label: t('ops:mgmt_i18n.role_driver') },
              ]}
              className="w-full sm:w-44"
            />

            {/* Status Filter */}
            <CustomSelect
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val)
                setCurrentPage(1)
              }}
              size="sm"
              options={[
                { value: 'ACTIVE', label: t('ops:mgmt_i18n.user_status_active') },
                { value: 'SUSPENDED', label: t('ops:mgmt_i18n.user_status_suspended') },
                { value: 'BANNED', label: t('ops:mgmt_i18n.user_status_banned') },
                { value: 'all', label: t('ops:mgmt_i18n.all_statuses') },
              ]}
              className="w-full sm:w-44"
            />
          </DataFilterBar>

          {/* ─── CLEAN, CONCISE USERS TABLE (Pure API Data, Zero Mock) ─────── */}
          <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50/80 dark:bg-white/5 text-gray-500 dark:text-gray-400 font-mono border-b border-gray-200 dark:border-white/10">
                  <tr>
                    <th className="py-3 px-3 font-semibold w-14 text-center">{t('ops:mgmt_i18n.col_avatar')}</th>
                    <th className="py-3 px-4 font-semibold">{t('ops:mgmt_i18n.col_user')}</th>
                    <th className="py-3 px-4 font-semibold">{t('ops:mgmt_i18n.col_user_id')}</th>
                    <th className="py-3 px-4 font-semibold">{t('ops:mgmt_i18n.col_role')}</th>
                    <th className="py-3 px-4 font-semibold">{t('ops:mgmt_i18n.col_status')}</th>
                    <th className="py-3 px-4 font-semibold">{t('ops:mgmt_i18n.col_joined_date')}</th>
                    <th className="py-3 px-4 font-semibold text-center">{t('ops:mgmt_i18n.col_details')}</th>
                  </tr>
                </thead>
                <tbody
                  className={`divide-y divide-gray-100 dark:divide-white/5 transition-opacity ${
                    isLoading && users.length > 0 ? 'opacity-60 pointer-events-none' : ''
                  }`}
                >
                  {isLoading && users.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-gray-400 font-medium">
                        <div className="inline-flex items-center gap-2 text-neutral-500">
                          <CircleNotch size={18} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
                          <span>{t('ops:mgmt_i18n.loading_users_list')}</span>
                        </div>
                      </td>
                    </tr>
                  ) : users.length === 0 ? (
                    <TableEmptyRow
                      colSpan={7}
                      hasFilter={
                        roleFilter !== 'all' ||
                        statusFilter !== 'ACTIVE' ||
                        Boolean(debouncedSearch.trim())
                      }
                      onReset={() => {
                        setSearchTerm('')
                        setDebouncedSearch('')
                        setRoleFilter('all')
                        setStatusFilter('ACTIVE')
                        setCurrentPage(1)
                      }}
                    />
                  ) : (
                    users.map((u) => {
                      const statusMeta = getStatusMeta(u.status, t)

                      return (
                        <tr
                          key={u.id}
                          onClick={() => navigate(`/users/${u.id}`, { state: { user: u, backTo: '/users' } })}
                          className="hover:bg-neutral-50/80 dark:hover:bg-white/[0.03] transition-colors cursor-pointer group"
                        >
                          {/* Cột hình ảnh kế bên cột Người dùng */}
                          <td className="py-3 px-3 text-center w-14">
                            <UserAvatar url={u.avatar_url} name={u.full_name} size="sm" className="mx-auto" />
                          </td>

                          {/* 1. Người dùng: Tên + Email */}
                          <td className="py-3.5 px-4">
                            <div className="space-y-0.5">
                              <p className="font-semibold text-gray-900 dark:text-gray-100">
                                {u.full_name || t('ops:mgmt_i18n.unnamed_user')}
                              </p>
                              <p className="text-[11px] text-gray-500 dark:text-gray-400 font-mono">
                                {u.email}
                              </p>
                            </div>
                          </td>

                          {/* 2. Mã ID: Rút gọn 8 ký tự, font-mono */}
                          <td className="py-3.5 px-4 font-mono font-semibold text-[#007b8b] dark:text-[#00c4de]">
                            <span className="group-hover:underline">#{u.id.slice(0, 8)}</span>
                          </td>

                          {/* 3. Vai trò: Chuỗi văn bản thuần ngăn cách bằng dấu phẩy */}
                          <td className="py-3.5 px-4 text-xs">
                            {u.roles && u.roles.length > 0 ? (
                              u.roles.map((r, i) => {
                                const isAdmin = r.toUpperCase() === 'ADMIN'
                                return (
                                  <span key={r}>
                                    {i > 0 && ', '}
                                    <span
                                      className={
                                        isAdmin
                                          ? 'font-semibold text-purple-700 dark:text-purple-400'
                                          : 'text-gray-700 dark:text-gray-300'
                                      }
                                    >
                                      {formatRoleName(r, t)}
                                    </span>
                                  </span>
                                )
                              })
                            ) : (
                              <span className="text-gray-400">—</span>
                            )}
                          </td>

                          {/* 5. Trạng thái: Chữ thuần có màu ngữ cảnh */}
                          <td className="py-3.5 px-4">
                            <span className={statusMeta.textColor}>{statusMeta.label}</span>
                          </td>

                          {/* 6. Ngày tham gia */}
                          <td className="py-3.5 px-4 text-gray-500 dark:text-gray-400 font-mono text-[11px] whitespace-nowrap">
                            {formatShortDate(u.created_at, locale)}
                          </td>

                          {/* 7. Nút xem chi tiết */}
                          <td className="py-3.5 px-4 text-center">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                navigate(`/users/${u.id}`, { state: { user: u, backTo: '/users' } })
                              }}
                              className="px-3 py-1 rounded-lg text-xs font-semibold bg-gray-100 hover:bg-[#007b8b] hover:text-white dark:bg-white/10 dark:hover:bg-[#00c4de] dark:hover:text-black transition-all cursor-pointer"
                            >
                              {t('ops:mgmt_i18n.details_btn')}
                            </button>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* ─── PAGINATION (Clean backend-paginated) ────────────────────── */}
            <div className="px-6 py-4 border-t border-gray-100 dark:border-white/5">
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
          </div>
        </>
      ) : (
        <>
          {/* ─── LOW RELIABILITY FILTER & ACTION BAR ─── */}
          <div className="p-4 bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl shadow-xs flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-gray-700 dark:text-gray-300 whitespace-nowrap">
                  {t('ops:mgmt_i18n.reliability_threshold')}
                </span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={thresholdInput}
                  onChange={(e) => setThresholdInput(Number(e.target.value))}
                  className="w-20 px-2.5 py-1.5 text-xs font-mono font-bold bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg focus:outline-hidden focus:border-[#007b8b]"
                />
                <span className="text-xs text-gray-500 font-bold">%</span>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-gray-700 dark:text-gray-300 whitespace-nowrap">
                  {t('ops:mgmt_i18n.min_reviews_label')}
                </span>
                <input
                  type="number"
                  min={0}
                  value={minReviewsInput}
                  onChange={(e) => setMinReviewsInput(Number(e.target.value))}
                  className="w-20 px-2.5 py-1.5 text-xs font-mono font-bold bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg focus:outline-hidden focus:border-[#007b8b]"
                />
              </div>

              <button
                type="button"
                disabled={isLowLoading}
                onClick={() => {
                  setLowCurrentPage(1)
                  fetchLowUsers()
                }}
                className="px-4 py-1.5 text-xs font-semibold bg-gray-100 hover:bg-gray-200 dark:bg-white/10 dark:hover:bg-white/15 text-gray-800 dark:text-gray-200 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                {t('ops:mgmt_i18n.filter_data_btn')}
              </button>
            </div>

            <button
              type="button"
              onClick={handleOpenBanWave}
              className="px-4 py-2 text-xs font-bold bg-red-600 hover:bg-red-700 text-white rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              {t('ops:mgmt_i18n.ban_wave_btn')}
            </button>
          </div>

          {/* ─── LOW RELIABILITY TABLE ─── */}
          <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50/80 dark:bg-white/5 text-gray-500 dark:text-gray-400 font-mono border-b border-gray-200 dark:border-white/10">
                  <tr>
                    <th className="py-3 px-4 font-semibold">{t('ops:mgmt_i18n.col_user')}</th>
                    <th className="py-3 px-4 font-semibold">{t('ops:mgmt_i18n.col_account_id')}</th>
                    <th className="py-3 px-4 font-semibold">{t('ops:mgmt_i18n.col_reliability_score')}</th>
                    <th className="py-3 px-4 font-semibold">{t('ops:mgmt_i18n.col_total_reviews')}</th>
                    <th className="py-3 px-4 font-semibold">{t('ops:mgmt_i18n.col_consecutive_errors')}</th>
                    <th className="py-3 px-4 font-semibold">{t('ops:mgmt_i18n.col_classification')}</th>
                    <th className="py-3 px-4 font-semibold text-center">{t('ops:mgmt_i18n.col_actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                  {isLowLoading ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-gray-400 font-medium">
                        <div className="inline-flex items-center gap-2 text-neutral-500">
                          <CircleNotch size={18} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
                          <span>{t('ops:mgmt_i18n.loading_low_rel_users')}</span>
                        </div>
                      </td>
                    </tr>
                  ) : lowUsers.length === 0 ? (
                    <TableEmptyRow
                      colSpan={7}
                      hasFilter={thresholdInput !== 50 || minReviewsInput !== 1}
                      onReset={() => {
                        setThresholdInput(50)
                        setMinReviewsInput(1)
                        setLowCurrentPage(1)
                      }}
                    />
                  ) : (
                    lowUsers.map((u) => (
                      <tr
                        key={u.id}
                        onClick={() =>
                          navigate(`/users/${u.id}`, {
                            state: { backTo: '/users?tab=low_reliability' },
                          })
                        }
                        className="hover:bg-neutral-50/80 dark:hover:bg-white/[0.03] transition-colors cursor-pointer group"
                      >
                        <td className="py-3.5 px-4">
                          <div className="space-y-0.5">
                            <p className="font-semibold text-gray-900 dark:text-gray-100">
                              {u.fullName || t('ops:mgmt_i18n.unnamed_user')}
                            </p>
                            <p className="text-[11px] text-gray-500 dark:text-gray-400 font-mono">
                              {u.email}
                            </p>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-mono font-semibold text-[#007b8b] dark:text-[#00c4de]">
                          <span className="group-hover:underline">#{u.id.slice(0, 8)}</span>
                        </td>
                        <td className="py-3.5 px-4 font-mono font-bold text-red-600 dark:text-red-400">
                          {u.reliabilityScore}%
                        </td>
                        <td className="py-3.5 px-4 font-mono text-gray-700 dark:text-gray-300">
                          {u.totalReviews}
                        </td>
                        <td className="py-3.5 px-4 font-mono">
                          <span className={u.consecutiveErrors > 0 ? 'font-bold text-amber-600 dark:text-amber-400' : 'text-gray-700 dark:text-gray-300'}>
                            {u.consecutiveErrors}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          {u.isProvisional ? (
                            <span className="px-2 py-0.5 rounded text-[11px] bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 font-medium">
                              {t('ops:mgmt_i18n.provisional_account')}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-[11px] bg-neutral-100 dark:bg-white/10 text-neutral-600 dark:text-neutral-300">
                              {t('ops:mgmt_i18n.normal_account')}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setBanTargetUser(u)
                              setSingleBanReason(t('ops:mgmt_i18n.default_low_reliability_reason'))
                            }}
                            className="px-3 py-1 rounded-lg text-xs font-semibold text-red-600 hover:text-white hover:bg-red-600 dark:text-red-400 dark:hover:bg-red-600 dark:hover:text-white border border-red-200 dark:border-red-900/40 transition-colors cursor-pointer"
                          >
                            {t('ops:mgmt_i18n.ban_account_btn')}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="px-6 py-4 border-t border-gray-100 dark:border-white/5">
              <Pagination
                currentPage={lowCurrentPage}
                totalItems={lowTotalCount}
                pageSize={lowPageSize}
                onPageChange={setLowCurrentPage}
                onPageSizeChange={(newSize) => {
                  setLowPageSize(newSize)
                  setLowCurrentPage(1)
                }}
                pageSizeOptions={STANDARD_PAGE_SIZE_OPTIONS}
              />
            </div>
          </div>
        </>
      )}

      {/* ─── BAN WAVE MODAL ────────────────────────────────────────────── */}
      {isBanWaveModalOpen && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto animate-in fade-in duration-200"
            onClick={() => !isBanWaveExecuting && setIsBanWaveModalOpen(false)}
          >
            <div
              className="bg-white dark:bg-[#0A171C] border border-gray-200 dark:border-white/15 rounded-2xl max-w-[560px] w-full shadow-2xl animate-in zoom-in-95 my-auto max-h-[92vh] flex flex-col overflow-hidden text-xs text-gray-800 dark:text-gray-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-200 dark:border-white/10 bg-gray-50/60 dark:bg-white/[0.02] shrink-0">
                <span className="font-bold text-sm text-gray-900 dark:text-white">
                  {t('ops:mgmt_i18n.ban_wave_modal_title')}
                </span>
                <button
                  type="button"
                  disabled={isBanWaveExecuting}
                  onClick={() => setIsBanWaveModalOpen(false)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                >
                  <X size={18} weight="bold" />
                </button>
              </div>

              <div className="p-5 space-y-4 overflow-y-auto text-xs">
                {isBanWavePreviewing ? (
                  <div className="py-8 text-center text-gray-500">
                    <CircleNotch size={24} className="animate-spin mx-auto mb-2 text-[#007b8b] dark:text-[#00c4de]" />
                    <p>{t('ops:mgmt_i18n.ban_wave_previewing')}</p>
                  </div>
                ) : (
                  <>
                    <div className="p-3.5 rounded-xl border border-amber-200/80 dark:border-amber-500/20 bg-amber-50/50 dark:bg-amber-500/5 space-y-1">
                      <p className="font-semibold text-amber-900 dark:text-amber-200 text-xs">
                        {t('ops:mgmt_i18n.ban_wave_summary', {
                          count: banWavePreview?.matchedCount || 0,
                          threshold: thresholdInput,
                        })}
                      </p>
                      <p className="text-[11px] text-amber-700/80 dark:text-amber-300/70">
                        {t('ops:mgmt_i18n.ban_wave_warning_desc')}
                      </p>
                    </div>

                    {banWavePreview && banWavePreview.bannedUsers.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="font-bold text-gray-900 dark:text-white">
                          {t('ops:mgmt_i18n.ban_wave_affected_list')}
                        </span>
                        <div className="max-h-48 overflow-y-auto rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02] divide-y divide-gray-200/60 dark:divide-white/5 p-2">
                          {banWavePreview.bannedUsers.map((u: any) => (
                            <div key={u.id} className="py-1.5 px-2 flex items-center justify-between">
                              <div>
                                <span className="font-semibold text-gray-900 dark:text-white mr-2">
                                  {u.fullName || t('ops:mgmt_i18n.unnamed_user')}
                                </span>
                                <span className="font-mono text-gray-500 text-[11px]">
                                  {u.email}
                                </span>
                              </div>
                              <span className="font-mono font-bold text-red-600 dark:text-red-400">
                                {u.reliabilityScore}%
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <label className="block font-bold text-gray-900 dark:text-white">
                        {t('ops:mgmt_i18n.ban_reason_label')}
                      </label>
                      <input
                        type="text"
                        value={banWaveReason}
                        onChange={(e) => setBanWaveReason(e.target.value)}
                        placeholder={t('ops:mgmt_i18n.ban_reason_placeholder')}
                        className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-white/15 bg-white dark:bg-white/5 text-xs text-gray-900 dark:text-white placeholder-gray-400 focus:outline-hidden focus:ring-1 focus:ring-[#007b8b]"
                      />
                    </div>
                  </>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 px-5 py-3 border-t border-gray-200 dark:border-white/10 bg-gray-50/60 dark:bg-white/[0.02] shrink-0">
                <button
                  type="button"
                  disabled={isBanWaveExecuting}
                  onClick={() => setIsBanWaveModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-gray-200 dark:border-white/15 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/5 font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  {t('ops:mgmt_i18n.cancel')}
                </button>
                <button
                  type="button"
                  disabled={isBanWaveExecuting || isBanWavePreviewing || !banWavePreview || banWavePreview.matchedCount === 0}
                  onClick={handleConfirmBanWave}
                  className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isBanWaveExecuting ? t('ops:mgmt_i18n.processing') : t('ops:mgmt_i18n.confirm_ban_btn')}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* ─── SINGLE USER BAN CONFIRMATION MODAL ─────────────────────────── */}
      {banTargetUser && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto animate-in fade-in duration-200"
            onClick={() => !isSingleBanning && setBanTargetUser(null)}
          >
            <div
              className="bg-white dark:bg-[#0A171C] border border-gray-200 dark:border-white/15 rounded-2xl max-w-[480px] w-full shadow-2xl animate-in zoom-in-95 my-auto flex flex-col overflow-hidden text-xs text-gray-800 dark:text-gray-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-200 dark:border-white/10 bg-gray-50/60 dark:bg-white/[0.02] shrink-0">
                <span className="font-bold text-sm text-gray-900 dark:text-white">
                  {t('ops:mgmt_i18n.ban_account_btn')}
                </span>
                <button
                  type="button"
                  disabled={isSingleBanning}
                  onClick={() => setBanTargetUser(null)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                >
                  <X size={18} weight="bold" />
                </button>
              </div>

              <div className="p-5 space-y-4 text-xs">
                <p>
                  {t('ops:mgmt_i18n.confirm_ban_single_msg', {
                    name: banTargetUser.fullName || banTargetUser.email,
                  })}
                </p>

                <div className="space-y-1.5">
                  <label className="block font-bold text-gray-900 dark:text-white">
                    {t('ops:mgmt_i18n.ban_reason_label')}
                  </label>
                  <input
                    type="text"
                    value={singleBanReason}
                    onChange={(e) => setSingleBanReason(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-white/15 bg-white dark:bg-white/5 text-xs text-gray-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-[#007b8b]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 px-5 py-3 border-t border-gray-200 dark:border-white/10 bg-gray-50/60 dark:bg-white/[0.02] shrink-0">
                <button
                  type="button"
                  disabled={isSingleBanning}
                  onClick={() => setBanTargetUser(null)}
                  className="px-4 py-2 rounded-xl border border-gray-200 dark:border-white/15 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/5 font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  {t('ops:mgmt_i18n.cancel')}
                </button>
                <button
                  type="button"
                  disabled={isSingleBanning}
                  onClick={handleConfirmSingleBan}
                  className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isSingleBanning ? t('ops:mgmt_i18n.processing') : t('ops:mgmt_i18n.confirm_ban_btn')}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  )
}
