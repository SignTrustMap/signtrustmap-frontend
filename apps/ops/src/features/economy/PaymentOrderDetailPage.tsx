import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, CircleNotch } from '@phosphor-icons/react'
import { useToast } from '@/context/ToastContext'
import { extractApiErrorMessage } from '@/api/client'
import CustomSelect from '@/components/common/CustomSelect'
import {
  economyService,
  type AdminPaymentOrderItem,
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
      <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400">
        {isEn ? 'Success' : 'Thành công'}
      </span>
    )
  }
  if (s === 'PENDING') {
    return (
      <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400">
        {isEn ? 'Pending' : 'Đang chờ'}
      </span>
    )
  }
  if (s === 'FAILED') {
    return (
      <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400">
        {isEn ? 'Failed' : 'Thất bại'}
      </span>
    )
  }
  return (
    <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-300">
      {s === 'EXPIRED' ? (isEn ? 'Expired' : 'Hết hạn') : status}
    </span>
  )
}

export default function PaymentOrderDetailPage() {
  const { orderId } = useParams<{ orderId: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const { i18n } = useTranslation('ops')
  const isEn = i18n.language?.startsWith('en')
  const toast = useToast()

  const locationState = location.state as {
    order?: AdminPaymentOrderItem
    backTo?: string
  } | null
  const backUrl =
    locationState?.backTo && locationState.backTo.startsWith('/credits')
      ? locationState.backTo
      : '/credits?tab=orders'

  const [order, setOrder] = useState<(AdminPaymentOrderItem & Record<string, any>) | null>(
    locationState?.order ?? null
  )
  const [isLoading, setIsLoading] = useState(!locationState?.order)
  const [nextStatus, setNextStatus] = useState<'SUCCESS' | 'FAILED' | 'EXPIRED'>('SUCCESS')
  const [statusReason, setStatusReason] = useState('')
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false)

  const fetchOrder = useCallback(async () => {
    if (!orderId) return
    if (!order) setIsLoading(true)
    try {
      const detail = await economyService.getPaymentOrderDetail(orderId)
      if (detail) {
        setOrder(detail)
      }
    } catch (err: any) {
      if (!order) {
        toast.error(
          extractApiErrorMessage(err) ||
            (isEn ? 'Could not load payment order' : 'Không thể tải chi tiết hóa đơn')
        )
      }
    } finally {
      setIsLoading(false)
    }
  }, [orderId, order, toast, isEn])

  useEffect(() => {
    void fetchOrder()
  }, [orderId])

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!order) return
    if (!statusReason.trim()) {
      toast.warning(isEn ? 'Please enter a reason' : 'Vui lòng nhập lý do')
      return
    }
    setIsUpdatingStatus(true)
    try {
      const updated = await economyService.updatePaymentOrderStatus(order.id, {
        status: nextStatus,
        reason: statusReason.trim(),
      })
      toast.success(isEn ? 'Order status updated' : 'Đã cập nhật trạng thái hóa đơn')
      setStatusReason('')
      setOrder((prev) => ({ ...(prev || {}), ...updated }))
      await fetchOrder()
    } catch (err: any) {
      toast.error(extractApiErrorMessage(err) || (isEn ? 'Update failed' : 'Cập nhật thất bại'))
    } finally {
      setIsUpdatingStatus(false)
    }
  }

  return (
    <div className="p-6 sm:p-8 max-w-4xl mx-auto w-full space-y-6 animate-in fade-in duration-200">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => navigate(backUrl)}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#E8E4E3] dark:border-white/10 bg-white dark:bg-[#0A171C] hover:bg-gray-50 dark:hover:bg-white/5 text-xs font-semibold text-gray-700 dark:text-gray-200 transition-colors cursor-pointer"
        >
          <ArrowLeft size={16} />
          <span>{isEn ? 'Back' : 'Quay lại'}</span>
        </button>
      </div>

      {isLoading ? (
        <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl p-12 text-center shadow-xs">
          <div className="inline-flex items-center gap-2 text-xs text-gray-500">
            <CircleNotch size={18} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
            <span>{isEn ? 'Loading...' : 'Đang tải...'}</span>
          </div>
        </div>
      ) : !order ? (
        <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl p-12 text-center shadow-xs space-y-3">
          <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">
            {isEn ? 'Payment order not found' : 'Không tìm thấy hóa đơn'}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl p-6 shadow-xs flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-gray-500 dark:text-gray-400">
                {isEn ? 'Payment Order' : 'Chi tiết hóa đơn'}
              </div>
              <h1 className="text-xl font-bold font-mono text-gray-900 dark:text-white mt-1">
                {order.orderCode}
              </h1>
            </div>
            {getStatusBadge(order.status, isEn)}
          </div>

          <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl shadow-xs overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 dark:border-white/10">
              <h2 className="text-sm font-bold text-gray-900 dark:text-white">
                {isEn ? 'Order Information' : 'Thông tin hóa đơn'}
              </h2>
            </div>

            <div className="divide-y divide-gray-100 dark:divide-white/5 text-xs sm:text-sm">
              <div className="flex items-center justify-between px-6 py-3.5 gap-4">
                <span className="text-gray-500 dark:text-gray-400">
                  {isEn ? 'Order Code' : 'Mã đơn'}
                </span>
                <span className="font-mono font-semibold text-gray-900 dark:text-white">
                  {order.orderCode}
                </span>
              </div>

              <div className="flex items-center justify-between px-6 py-3.5 gap-4">
                <span className="text-gray-500 dark:text-gray-400">
                  {isEn ? 'User' : 'Người dùng'}
                </span>
                <span className="font-medium text-gray-900 dark:text-white text-right">
                  {order.user?.fullName || order.user?.email || order.userId}
                </span>
              </div>

              {order.user?.email && order.user?.fullName && (
                <div className="flex items-center justify-between px-6 py-3.5 gap-4">
                  <span className="text-gray-500 dark:text-gray-400">Email</span>
                  <span className="font-mono text-gray-700 dark:text-gray-300">
                    {order.user.email}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between px-6 py-3.5 gap-4">
                <span className="text-gray-500 dark:text-gray-400">
                  {isEn ? 'Package' : 'Gói nạp'}
                </span>
                <span className="font-medium text-gray-900 dark:text-white">
                  {order.package?.packageName || `#${order.packageId ?? '—'}`}
                </span>
              </div>

              <div className="flex items-center justify-between px-6 py-3.5 gap-4">
                <span className="text-gray-500 dark:text-gray-400">
                  {isEn ? 'Amount' : 'Số tiền'}
                </span>
                <span className="font-mono font-bold text-gray-900 dark:text-white">
                  {formatVnd(order.amountVnd)}
                </span>
              </div>

              <div className="flex items-center justify-between px-6 py-3.5 gap-4">
                <span className="text-gray-500 dark:text-gray-400">Credits</span>
                <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                  +{order.creditAmount}
                </span>
              </div>

              <div className="flex items-center justify-between px-6 py-3.5 gap-4">
                <span className="text-gray-500 dark:text-gray-400">
                  {isEn ? 'Gateway' : 'Cổng thanh toán'}
                </span>
                <span className="font-mono text-gray-800 dark:text-gray-200">
                  {order.gateway}
                </span>
              </div>

              <div className="flex items-center justify-between px-6 py-3.5 gap-4">
                <span className="text-gray-500 dark:text-gray-400">
                  {isEn ? 'Status' : 'Trạng thái'}
                </span>
                {getStatusBadge(order.status, isEn)}
              </div>

              <div className="flex items-center justify-between px-6 py-3.5 gap-4">
                <span className="text-gray-500 dark:text-gray-400">
                  {isEn ? 'Created at' : 'Thời gian tạo'}
                </span>
                <span className="font-mono text-gray-700 dark:text-gray-300">
                  {formatDateTime(order.createdAt)}
                </span>
              </div>

              {order.updatedAt && (
                <div className="flex items-center justify-between px-6 py-3.5 gap-4">
                  <span className="text-gray-500 dark:text-gray-400">
                    {isEn ? 'Updated at' : 'Cập nhật lần cuối'}
                  </span>
                  <span className="font-mono text-gray-700 dark:text-gray-300">
                    {formatDateTime(order.updatedAt)}
                  </span>
                </div>
              )}
            </div>
          </div>

          {String(order.status).toUpperCase() !== 'SUCCESS' && (
            <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl p-6 shadow-xs space-y-4">
              <h2 className="text-sm font-bold text-gray-900 dark:text-white">
                {isEn ? 'Update Status' : 'Cập nhật trạng thái'}
              </h2>

              <form onSubmit={handleUpdateStatus} className="space-y-4 text-xs">
                <div>
                  <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                    {isEn ? 'New status' : 'Trạng thái mới'}
                  </label>
                  <CustomSelect
                    value={nextStatus}
                    onChange={(val) => setNextStatus(val as 'SUCCESS' | 'FAILED' | 'EXPIRED')}
                    size="sm"
                    options={[
                      { value: 'SUCCESS', label: isEn ? 'Success' : 'Thành công' },
                      { value: 'FAILED', label: isEn ? 'Failed' : 'Thất bại' },
                      { value: 'EXPIRED', label: isEn ? 'Expired' : 'Hết hạn' },
                    ]}
                    className="w-full sm:w-64"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-gray-700 dark:text-gray-300 mb-1.5">
                    {isEn ? 'Reason' : 'Lý do'}
                  </label>
                  <textarea
                    rows={3}
                    value={statusReason}
                    onChange={(e) => setStatusReason(e.target.value)}
                    placeholder={isEn ? 'Enter reason...' : 'Nhập lý do cập nhật...'}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-white/15 bg-white dark:bg-black/40 text-gray-900 dark:text-white focus:outline-none focus:border-[#007b8b]"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isUpdatingStatus}
                    className="px-4 py-2 rounded-xl bg-[#007b8b] hover:bg-[#006674] text-white font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {isUpdatingStatus
                      ? isEn
                        ? 'Updating...'
                        : 'Đang cập nhật...'
                      : isEn
                        ? 'Update'
                        : 'Cập nhật'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
