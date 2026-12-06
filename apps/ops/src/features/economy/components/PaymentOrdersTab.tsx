import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { CircleNotch } from '@phosphor-icons/react'
import { useToast } from '@/context/ToastContext'
import { extractApiErrorMessage } from '@/api/client'
import { Pagination } from '@/components/common/Pagination'
import { DataFilterBar } from '@/components/common/DataFilterBar'
import { usePersistedPageSize, STANDARD_PAGE_SIZE_OPTIONS } from '@shared/ui'
import { useUrlPage } from '@/hooks/useUrlPage'
import { getListCache, setListCache } from '@/utils/listCache'
import CustomSelect from '@/components/common/CustomSelect'
import {
  economyService,
  type AdminPaymentOrderItem,
  type PaymentOrdersSummaryResponse,
} from '@/api/services/economy.service'

function formatVnd(amount: string | number | undefined): string {
  const num = Math.round(Number(amount) || 0)
  return `${new Intl.NumberFormat('vi-VN').format(num)} ₫`
}

function formatDateTime(dateStr?: string): string {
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

function getStatusBadge(status: string, isEn: boolean) {
  const s = (status || '').toUpperCase()
  if (s === 'SUCCESS') {
    return (
      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400">
        {isEn ? 'Success' : 'Thành công'}
      </span>
    )
  }
  if (s === 'PENDING') {
    return (
      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400">
        {isEn ? 'Pending' : 'Đang chờ'}
      </span>
    )
  }
  if (s === 'FAILED') {
    return (
      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400">
        {isEn ? 'Failed' : 'Thất bại'}
      </span>
    )
  }
  return (
    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-300">
      {s === 'EXPIRED' ? (isEn ? 'Expired' : 'Hết hạn') : status}
    </span>
  )
}

export function PaymentOrdersTab() {
  const navigate = useNavigate()
  const location = useLocation()
  const { i18n } = useTranslation('ops')
  const isEn = i18n.language?.startsWith('en')
  const toast = useToast()

  const [orders, setOrders] = useState<AdminPaymentOrderItem[]>([])
  const [summary, setSummary] = useState<PaymentOrdersSummaryResponse | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [page, setPage] = useUrlPage()
  const [pageSize, setPageSize] = usePersistedPageSize('ops:payment-orders')
  const [totalCount, setTotalCount] = useState(0)
  const [isExpiring, setIsExpiring] = useState(false)

  const fetchOrders = useCallback(async (force = false) => {
    const cacheKey = `payment-orders:${page}:${pageSize}:${statusFilter}:${search.trim()}`
    const cached = !force
      ? getListCache<{
          items: AdminPaymentOrderItem[]
          total: number
          summary: PaymentOrdersSummaryResponse | null
        }>(cacheKey)
      : null
    if (cached) {
      setOrders(cached.items)
      setTotalCount(cached.total)
      if (cached.summary) setSummary(cached.summary)
      setIsLoading(false)
    } else {
      setIsLoading(true)
    }
    try {
      const [ordersRes, summaryRes] = await Promise.allSettled([
        economyService.getPaymentOrders({
          page,
          pageSize,
          status: statusFilter !== 'all' ? statusFilter : undefined,
          search: search.trim() || undefined,
        }),
        economyService.getPaymentOrdersSummary(),
      ])

      const nextOrders =
        ordersRes.status === 'fulfilled' && ordersRes.value && Array.isArray(ordersRes.value.items)
          ? ordersRes.value.items
          : null
      const nextTotal =
        ordersRes.status === 'fulfilled' && ordersRes.value ? (ordersRes.value.total ?? 0) : null
      const nextSummary =
        summaryRes.status === 'fulfilled' && summaryRes.value ? summaryRes.value : null

      if (nextOrders !== null && nextTotal !== null) {
        setOrders(nextOrders)
        setTotalCount(nextTotal)
        setListCache(cacheKey, { items: nextOrders, total: nextTotal, summary: nextSummary })
      }
      if (nextSummary) {
        setSummary(nextSummary)
      }
    } catch (err: any) {
      toast.error(extractApiErrorMessage(err) || (isEn ? 'Failed to load orders' : 'Không thể tải đơn thanh toán'))
    } finally {
      setIsLoading(false)
    }
  }, [page, pageSize, statusFilter, search, toast, isEn])

  useEffect(() => {
    void fetchOrders()
  }, [fetchOrders])

  const handleOpenOrder = (order: AdminPaymentOrderItem) => {
    navigate(`/credits/orders/${order.id}`, {
      state: {
        order,
        backTo: `${location.pathname}${location.search}`,
      },
    })
  }

  const handleExpireStale = async () => {
    setIsExpiring(true)
    try {
      const res = await economyService.expireStalePaymentOrders(60)
      toast.success(
        isEn
          ? `Expired ${res?.expiredCount ?? 0} pending orders`
          : `Đã hủy ${res?.expiredCount ?? 0} đơn quá hạn`
      )
      await fetchOrders()
    } catch (err: any) {
      toast.error(extractApiErrorMessage(err) || (isEn ? 'Action failed' : 'Thao tác thất bại'))
    } finally {
      setIsExpiring(false)
    }
  }

  return (
    <div className="space-y-4">
      {/* Compact Summary Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-[#0A171C] border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3">
          <div className="text-[11px] text-gray-500 dark:text-gray-400">
            {isEn ? 'Total Orders' : 'Tổng đơn'}
          </div>
          <div className="text-lg font-bold text-gray-900 dark:text-white font-mono mt-0.5">
            {summary?.totalOrders ?? totalCount}
          </div>
        </div>
        <div className="bg-white dark:bg-[#0A171C] border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3">
          <div className="text-[11px] text-gray-500 dark:text-gray-400">
            {isEn ? 'Success' : 'Thành công'}
          </div>
          <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400 font-mono mt-0.5">
            {summary?.byStatus?.SUCCESS?.count ?? 0}
          </div>
        </div>
        <div className="bg-white dark:bg-[#0A171C] border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3">
          <div className="text-[11px] text-gray-500 dark:text-gray-400">
            {isEn ? 'Pending' : 'Đang chờ'}
          </div>
          <div className="text-lg font-bold text-amber-600 dark:text-amber-400 font-mono mt-0.5">
            {summary?.byStatus?.PENDING?.count ?? 0}
          </div>
        </div>
        <div className="bg-white dark:bg-[#0A171C] border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3">
          <div className="text-[11px] text-gray-500 dark:text-gray-400">
            {isEn ? 'Revenue' : 'Doanh thu'}
          </div>
          <div className="text-lg font-bold text-[#007b8b] dark:text-[#00c4de] font-mono mt-0.5">
            {formatVnd(summary?.totalSettledAmountVnd ?? summary?.byStatus?.SUCCESS?.amountVnd)}
          </div>
        </div>
      </div>

      {/* Filters & Bulk Expire */}
      <DataFilterBar
        searchQuery={search}
        onSearchChange={(val) => {
          setSearch(val)
          setPage(1)
        }}
        searchPlaceholder={isEn ? 'Search order code, email, name...' : 'Tìm mã đơn, email, tên...'}
      >
        <CustomSelect
          value={statusFilter}
          onChange={(val) => {
            setStatusFilter(val)
            setPage(1)
          }}
          size="sm"
          options={[
            { value: 'all', label: isEn ? 'All statuses' : 'Tất cả trạng thái' },
            { value: 'PENDING', label: isEn ? 'Pending' : 'Đang chờ' },
            { value: 'SUCCESS', label: isEn ? 'Success' : 'Thành công' },
            { value: 'FAILED', label: isEn ? 'Failed' : 'Thất bại' },
            { value: 'EXPIRED', label: isEn ? 'Expired' : 'Hết hạn' },
          ]}
          className="w-full sm:w-44"
        />

        <button
          type="button"
          onClick={handleExpireStale}
          disabled={isExpiring}
          className="px-3.5 py-2 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#071317] hover:bg-gray-50 dark:hover:bg-white/5 text-xs font-semibold text-gray-700 dark:text-gray-200 cursor-pointer disabled:opacity-50 whitespace-nowrap"
        >
          {isExpiring
            ? isEn
              ? 'Expiring...'
              : 'Đang xử lý...'
            : isEn
              ? 'Expire stale orders'
              : 'Hủy đơn quá hạn'}
        </button>
      </DataFilterBar>

      {/* Orders Table */}
      <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50/80 dark:bg-white/5 text-gray-500 dark:text-gray-400 font-mono border-b border-gray-200 dark:border-white/10">
              <tr>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">{isEn ? 'Order Code' : 'Mã đơn'}</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">{isEn ? 'User' : 'Người dùng'}</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">{isEn ? 'Package' : 'Gói nạp'}</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">{isEn ? 'Amount' : 'Số tiền'}</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">Credits</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">{isEn ? 'Gateway' : 'Cổng'}</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">{isEn ? 'Status' : 'Trạng thái'}</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">{isEn ? 'Created' : 'Thời gian'}</th>
                <th className="py-3 px-4 font-semibold text-center whitespace-nowrap">{isEn ? 'Details' : 'Chi tiết'}</th>
              </tr>
            </thead>
            <tbody
              className={`divide-y divide-gray-100 dark:divide-white/5 transition-opacity ${
                isLoading && orders.length > 0 ? 'opacity-60 pointer-events-none' : ''
              }`}
            >
              {isLoading && orders.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-gray-400 font-medium">
                    <div className="inline-flex items-center gap-2 text-neutral-500">
                      <CircleNotch size={18} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
                      <span>{isEn ? 'Loading payment orders...' : 'Đang tải danh sách đơn thanh toán...'}</span>
                    </div>
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-gray-400">
                    {isEn ? 'No payment orders found.' : 'Chưa có đơn thanh toán nào.'}
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <tr
                    key={order.id}
                    onClick={() => void handleOpenOrder(order)}
                    className="hover:bg-neutral-50/80 dark:hover:bg-white/[0.03] transition-colors cursor-pointer group"
                  >
                    <td className="py-3.5 px-4 font-mono font-semibold text-[#007b8b] dark:text-[#00c4de] whitespace-nowrap">
                      <span className="group-hover:underline">{order.orderCode}</span>
                    </td>
                    <td className="py-3.5 px-4 text-gray-800 dark:text-gray-200">
                      {order.user?.fullName || order.user?.email || order.userId.slice(0, 8)}
                    </td>
                    <td className="py-3.5 px-4 text-gray-600 dark:text-gray-300">
                      {order.package?.packageName || `#${order.packageId ?? '—'}`}
                    </td>
                    <td className="py-3.5 px-4 font-mono font-semibold text-gray-900 dark:text-white whitespace-nowrap">
                      {formatVnd(order.amountVnd)}
                    </td>
                    <td className="py-3.5 px-4 font-mono font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                      +{order.creditAmount}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-gray-500 dark:text-gray-400 whitespace-nowrap">
                      {order.gateway}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">{getStatusBadge(order.status, isEn)}</td>
                    <td className="py-3.5 px-4 font-mono text-[11px] text-gray-500 dark:text-gray-400 whitespace-nowrap">
                      {formatDateTime(order.createdAt)}
                    </td>
                    <td
                      className="py-3.5 px-4 text-center whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => void handleOpenOrder(order)}
                        className="px-3 py-1 rounded-lg text-xs font-semibold bg-gray-100 hover:bg-[#007b8b] hover:text-white dark:bg-white/10 dark:hover:bg-[#00c4de] dark:hover:text-black transition-all cursor-pointer"
                      >
                        {isEn ? 'Details' : 'Chi tiết'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-6 py-4 border-t border-gray-100 dark:border-white/5">
          <Pagination
            currentPage={page}
            totalItems={totalCount}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(nextSize) => {
              setPageSize(nextSize)
              setPage(1)
            }}
            pageSizeOptions={STANDARD_PAGE_SIZE_OPTIONS}
          />
        </div>
      </div>
    </div>
  )
}
