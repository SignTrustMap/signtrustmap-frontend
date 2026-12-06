import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { X } from '@phosphor-icons/react'
import { useToast } from '@/context/ToastContext'
import { extractApiErrorMessage } from '@/api/client'
import { Pagination } from '@/components/common/Pagination'
import { usePersistedPageSize, STANDARD_PAGE_SIZE_OPTIONS } from '@shared/ui'
import { ModalPortal } from '@/components/common/ModalPortal'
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
  const { i18n } = useTranslation('ops')
  const isEn = i18n.language?.startsWith('en')
  const toast = useToast()

  const [orders, setOrders] = useState<AdminPaymentOrderItem[]>([])
  const [summary, setSummary] = useState<PaymentOrdersSummaryResponse | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = usePersistedPageSize('ops:payment-orders')
  const [totalCount, setTotalCount] = useState(0)
  const [isExpiring, setIsExpiring] = useState(false)

  const [selectedOrder, setSelectedOrder] = useState<(AdminPaymentOrderItem & Record<string, any>) | null>(null)
  const [nextStatus, setNextStatus] = useState<'SUCCESS' | 'FAILED' | 'EXPIRED'>('SUCCESS')
  const [statusReason, setStatusReason] = useState('')
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false)

  const fetchOrders = useCallback(async () => {
    setIsLoading(true)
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

      if (ordersRes.status === 'fulfilled' && ordersRes.value) {
        setOrders(Array.isArray(ordersRes.value.items) ? ordersRes.value.items : [])
        setTotalCount(ordersRes.value.total ?? 0)
      }
      if (summaryRes.status === 'fulfilled' && summaryRes.value) {
        setSummary(summaryRes.value)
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

  const handleOpenOrder = async (order: AdminPaymentOrderItem) => {
    setSelectedOrder(order)
    setNextStatus('SUCCESS')
    setStatusReason('')
    try {
      const detail = await economyService.getPaymentOrderDetail(order.id)
      if (detail) setSelectedOrder(detail)
    } catch {
      // Keep list row data if detail lookup fails
    }
  }

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedOrder) return
    if (!statusReason.trim()) {
      toast.warning(isEn ? 'Please enter a reason' : 'Vui lòng nhập lý do')
      return
    }
    setIsUpdatingStatus(true)
    try {
      await economyService.updatePaymentOrderStatus(selectedOrder.id, {
        status: nextStatus,
        reason: statusReason.trim(),
      })
      toast.success(isEn ? 'Order status updated' : 'Đã cập nhật trạng thái đơn')
      setSelectedOrder(null)
      await fetchOrders()
    } catch (err: any) {
      toast.error(extractApiErrorMessage(err) || (isEn ? 'Update failed' : 'Cập nhật thất bại'))
    } finally {
      setIsUpdatingStatus(false)
    }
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
      <div className="flex flex-wrap items-center justify-between gap-2.5 bg-white dark:bg-[#0A171C] border border-gray-200 dark:border-white/10 rounded-xl p-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            placeholder={isEn ? 'Search order code, email, name...' : 'Tìm mã đơn, email, tên...'}
            className="w-full sm:w-64 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#061115] text-xs focus:outline-none focus:border-[#007b8b]"
          />
          <div className="w-40">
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
            />
          </div>
        </div>

        <button
          type="button"
          onClick={handleExpireStale}
          disabled={isExpiring}
          className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/5 text-xs font-semibold text-gray-700 dark:text-gray-200 cursor-pointer disabled:opacity-50"
        >
          {isExpiring
            ? isEn
              ? 'Expiring...'
              : 'Đang xử lý...'
            : isEn
              ? 'Expire stale orders'
              : 'Hủy đơn quá hạn'}
        </button>
      </div>

      {/* Orders Table */}
      <div className="bg-white dark:bg-[#0A171C] border border-gray-200 dark:border-white/10 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-gray-200 dark:border-white/10 bg-gray-50/70 dark:bg-white/[0.02] text-gray-500 dark:text-gray-400">
                <th className="py-3 px-4 font-semibold">{isEn ? 'Order Code' : 'Mã đơn'}</th>
                <th className="py-3 px-4 font-semibold">{isEn ? 'User' : 'Người dùng'}</th>
                <th className="py-3 px-4 font-semibold">{isEn ? 'Package' : 'Gói nạp'}</th>
                <th className="py-3 px-4 font-semibold">{isEn ? 'Amount' : 'Số tiền'}</th>
                <th className="py-3 px-4 font-semibold">Credits</th>
                <th className="py-3 px-4 font-semibold">{isEn ? 'Gateway' : 'Cổng'}</th>
                <th className="py-3 px-4 font-semibold">{isEn ? 'Status' : 'Trạng thái'}</th>
                <th className="py-3 px-4 font-semibold">{isEn ? 'Created' : 'Thời gian'}</th>
                <th className="py-3 px-4 font-semibold text-right">{isEn ? 'Action' : 'Thao tác'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-white/5">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-gray-400 font-mono">
                    {isEn ? 'Loading...' : 'Đang tải...'}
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
                    className="hover:bg-gray-50/80 dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-4 font-mono font-semibold text-[#007b8b] dark:text-[#00c4de]">
                      {order.orderCode}
                    </td>
                    <td className="py-3 px-4 text-gray-800 dark:text-gray-200">
                      {order.user?.fullName || order.user?.email || order.userId.slice(0, 8)}
                    </td>
                    <td className="py-3 px-4 text-gray-600 dark:text-gray-300">
                      {order.package?.packageName || `#${order.packageId ?? '—'}`}
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold text-gray-900 dark:text-white">
                      {formatVnd(order.amountVnd)}
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                      +{order.creditAmount}
                    </td>
                    <td className="py-3 px-4 font-mono text-gray-500 dark:text-gray-400">
                      {order.gateway}
                    </td>
                    <td className="py-3 px-4">{getStatusBadge(order.status, isEn)}</td>
                    <td className="py-3 px-4 font-mono text-[11px] text-gray-500 dark:text-gray-400 whitespace-nowrap">
                      {formatDateTime(order.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          void handleOpenOrder(order)
                        }}
                        className="px-2.5 py-1 rounded-lg bg-gray-100 hover:bg-[#007b8b] hover:text-white dark:bg-white/10 dark:hover:bg-[#00c4de] dark:hover:text-black font-semibold transition-colors cursor-pointer"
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

      {/* Order Detail & Status Update Modal */}
      {selectedOrder && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-[1000] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setSelectedOrder(null)}
          >
            <div
              className="bg-white dark:bg-[#0A171C] border border-gray-200 dark:border-white/10 rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden text-xs"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-200 dark:border-white/10">
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                  {isEn ? 'Payment Order Details' : 'Chi tiết đơn thanh toán'}
                </h3>
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="p-1 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-white cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="p-5 space-y-4">
                <div className="rounded-xl border border-gray-200 dark:border-white/10 divide-y divide-gray-100 dark:divide-white/5 bg-gray-50/50 dark:bg-white/[0.02]">
                  <div className="flex justify-between py-2 px-3">
                    <span className="text-gray-500">{isEn ? 'Order Code' : 'Mã đơn'}</span>
                    <span className="font-mono font-semibold text-gray-900 dark:text-white">
                      {selectedOrder.orderCode}
                    </span>
                  </div>
                  <div className="flex justify-between py-2 px-3">
                    <span className="text-gray-500">{isEn ? 'User' : 'Người dùng'}</span>
                    <span className="font-medium text-gray-900 dark:text-white">
                      {selectedOrder.user?.fullName || selectedOrder.user?.email || selectedOrder.userId}
                    </span>
                  </div>
                  <div className="flex justify-between py-2 px-3">
                    <span className="text-gray-500">{isEn ? 'Amount' : 'Số tiền'}</span>
                    <span className="font-mono font-semibold text-gray-900 dark:text-white">
                      {formatVnd(selectedOrder.amountVnd)}
                    </span>
                  </div>
                  <div className="flex justify-between py-2 px-3">
                    <span className="text-gray-500">Credits</span>
                    <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                      +{selectedOrder.creditAmount}
                    </span>
                  </div>
                  <div className="flex justify-between py-2 px-3">
                    <span className="text-gray-500">{isEn ? 'Status' : 'Trạng thái'}</span>
                    {getStatusBadge(selectedOrder.status, isEn)}
                  </div>
                  <div className="flex justify-between py-2 px-3">
                    <span className="text-gray-500">{isEn ? 'Created at' : 'Thời gian tạo'}</span>
                    <span className="font-mono text-gray-700 dark:text-gray-300">
                      {formatDateTime(selectedOrder.createdAt)}
                    </span>
                  </div>
                </div>

                {String(selectedOrder.status).toUpperCase() !== 'SUCCESS' && (
                  <form onSubmit={handleUpdateStatus} className="space-y-3 pt-1">
                    <div>
                      <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
                        {isEn ? 'Update status' : 'Cập nhật trạng thái'}
                      </label>
                      <CustomSelect
                        value={nextStatus}
                        onChange={(val) => setNextStatus(val as 'SUCCESS' | 'FAILED' | 'EXPIRED')}
                        size="sm"
                        portal
                        options={[
                          { value: 'SUCCESS', label: isEn ? 'Success' : 'Thành công' },
                          { value: 'FAILED', label: isEn ? 'Failed' : 'Thất bại' },
                          { value: 'EXPIRED', label: isEn ? 'Expired' : 'Hết hạn' },
                        ]}
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1">
                        {isEn ? 'Reason' : 'Lý do'}
                      </label>
                      <input
                        type="text"
                        value={statusReason}
                        onChange={(e) => setStatusReason(e.target.value)}
                        placeholder={isEn ? 'Enter reason...' : 'Nhập lý do cập nhật...'}
                        className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#061115] text-xs focus:outline-none focus:border-[#007b8b]"
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={isUpdatingStatus}
                        className="px-4 py-2 rounded-lg bg-[#007b8b] hover:bg-[#00606d] text-white font-bold cursor-pointer disabled:opacity-50"
                      >
                        {isUpdatingStatus
                          ? isEn
                            ? 'Updating...'
                            : 'Đang cập nhật...'
                          : isEn
                            ? 'Confirm'
                            : 'Xác nhận'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  )
}
