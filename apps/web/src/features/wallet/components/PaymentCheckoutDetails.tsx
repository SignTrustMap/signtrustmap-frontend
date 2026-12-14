import { Copy, Check, CircleNotch, ArrowSquareOut, DownloadSimple } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import type { PaymentGatewayOption, TopUpOrderResponse } from '@/api/services/wallet.service'

interface PaymentCheckoutDetailsProps {
  isDark: boolean
  selectedGateway: PaymentGatewayOption['id']
  order: TopUpOrderResponse | null
  displayPriceVnd: number
  displayCredits: number
  bankDisplayName: string
  copiedField: string | null
  onCopy: (text: string, field: string) => void
  onDownloadQr: (qrUrl: string, orderCode: string) => void
}

/**
 * Step 2 of PaymentCheckoutModal: VietQR / MoMo / VNPay checkout instructions and status polling indicator.
 */
export function PaymentCheckoutDetails({
  isDark,
  selectedGateway,
  order,
  displayPriceVnd,
  displayCredits,
  bankDisplayName,
  copiedField,
  onCopy,
  onDownloadQr,
}: PaymentCheckoutDetailsProps) {
  const { t } = useTranslation('common')

  const bankRows = order?.bankInfo
    ? [
        {
          field: 'bank',
          label: t('wallet.bank_lbl'),
          value: bankDisplayName,
          valueClass: 'font-bold text-sm text-gray-900 dark:text-white mt-0.5',
        },
        {
          field: 'name',
          label: t('wallet.account_holder_lbl'),
          value: order.bankInfo.accountName,
          valueClass: 'font-bold text-sm text-gray-900 dark:text-white uppercase mt-0.5',
        },
        {
          field: 'acc',
          label: t('wallet.account_number_lbl'),
          value: order.bankInfo.accountNo,
          valueClass: 'font-mono font-bold text-sm text-gray-900 dark:text-white mt-0.5',
        },
        {
          field: 'content',
          label: t('wallet.payment_note_lbl'),
          value: order.bankInfo.transferContent,
          valueClass: `inline-block font-mono font-bold text-sm break-all mt-1 px-2 py-0.5 rounded-md ${
            isDark ? 'bg-[#00c4de]/10 text-[#00c4de]' : 'bg-[#007b8b]/[0.08] text-[#007b8b]'
          }`,
        },
      ]
    : []

  return (
    <div className="p-6 space-y-5">
      {order && (
        <div
          className={`p-4 rounded-xl border space-y-3 ${
            isDark
              ? 'border-[#00c4de]/20 bg-[#00c4de]/[0.04]'
              : 'border-[#007b8b]/15 bg-[#007b8b]/[0.03]'
          }`}
        >
          <div>
            <div className="text-xs text-gray-500 dark:text-gray-400">{t('wallet.total_to_pay')}</div>
            <div
              className={`text-2xl font-mono font-black mt-0.5 ${
                isDark ? 'text-[#00c4de]' : 'text-[#007b8b]'
              }`}
            >
              {t('wallet.currency_vnd', { amount: displayPriceVnd.toLocaleString('vi-VN') })}
            </div>
          </div>
          <div className="pt-2.5 border-t border-gray-200/70 dark:border-white/10 flex items-center justify-between gap-4 text-xs">
            <span className="text-gray-500 dark:text-gray-400">{t('wallet.order_lbl')}</span>
            <span className="font-mono font-semibold text-gray-900 dark:text-white">
              {order.paymentOrder.orderCode}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 text-xs">
            <span className="text-gray-500 dark:text-gray-400">{t('wallet.receive_amount')}</span>
            <span className="font-bold text-amber-600 dark:text-amber-400">
              +{displayCredits.toLocaleString('vi-VN')} Credit
            </span>
          </div>
        </div>
      )}

      {selectedGateway === 'VIETQR' && order && (
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-start">
          <div className="sm:col-span-5 flex flex-col items-center gap-3">
            <div className="w-56 h-56 p-2.5 rounded-2xl bg-white border border-gray-200 shadow-xs flex items-center justify-center">
              {order.qrCodeUrl ? (
                <img
                  src={order.qrCodeUrl}
                  alt={t('wallet.qr_alt')}
                  className="w-full h-full object-contain"
                />
              ) : (
                <CircleNotch size={28} className="animate-spin text-gray-400" />
              )}
            </div>

            {order.qrCodeUrl && (
              <button
                type="button"
                onClick={() => onDownloadQr(order.qrCodeUrl!, order.paymentOrder.orderCode)}
                className={`w-56 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                  isDark
                    ? 'border-white/15 bg-white/5 hover:border-[#00c4de]/40 hover:text-[#00c4de] text-gray-200'
                    : 'border-gray-200 bg-gray-50 hover:border-[#007b8b]/40 hover:text-[#007b8b] text-gray-700'
                }`}
              >
                <DownloadSimple size={15} />
                <span>{t('wallet.btn_download_qr')}</span>
              </button>
            )}
          </div>

          <div className="sm:col-span-7">
            {bankRows.length > 0 && (
              <div className="divide-y divide-gray-100 dark:divide-white/10 text-xs">
                {bankRows.map((row) => (
                  <div key={row.field} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-gray-500 dark:text-gray-400">{row.label}</div>
                      <div className={row.valueClass}>{row.value}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onCopy(row.value, row.field)}
                      className="p-1.5 rounded-lg text-gray-400 hover:text-[#007b8b] dark:hover:text-[#00c4de] hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                    >
                      {copiedField === row.field ? (
                        <Check size={15} className="text-emerald-500" />
                      ) : (
                        <Copy size={15} />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {selectedGateway === 'MOMO' && order && (
        <div className="p-6 rounded-xl border border-gray-100 dark:border-white/10 bg-gray-50/70 dark:bg-white/[0.03] text-center">
          {order.payUrl ? (
            <a
              href={order.payUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-bold text-xs bg-[#a50064] hover:bg-[#860051] text-white transition-all cursor-pointer"
            >
              <span>{t('wallet.btn_open_momo')}</span>
              <ArrowSquareOut size={15} />
            </a>
          ) : (
            <div className="text-xs text-gray-400">{t('wallet.momo_missing_link')}</div>
          )}
        </div>
      )}

      {selectedGateway === 'VNPAY' && order && (
        <div className="p-6 rounded-xl border border-gray-100 dark:border-white/10 bg-gray-50/70 dark:bg-white/[0.03] text-center space-y-3">
          {order.payUrl ? (
            <>
              <a
                href={order.payUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-bold text-xs bg-[#005baa] hover:bg-[#004687] text-white transition-all cursor-pointer"
              >
                <span>{t('wallet.btn_open_vnpay')}</span>
                <ArrowSquareOut size={15} />
              </a>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {t('wallet.vnpay_popup_hint')}
              </p>
            </>
          ) : (
            <div className="text-xs text-gray-400">{t('wallet.vnpay_missing_link')}</div>
          )}
        </div>
      )}

      {order?.paymentOrder?.orderCode && (
        <div className="flex items-center justify-center gap-2 pt-1 text-xs text-gray-400">
          <CircleNotch
            size={14}
            className={`animate-spin ${isDark ? 'text-[#00c4de]' : 'text-[#007b8b]'}`}
          />
          <span>{t('wallet.waiting_payment')}</span>
        </div>
      )}
    </div>
  )
}
