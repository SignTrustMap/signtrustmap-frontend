import { useEffect, useState, useCallback, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { X, Copy, Check, CircleNotch, ArrowSquareOut, DownloadSimple } from '@phosphor-icons/react'
import { Modal } from '@/components/common/Modal'
import { useToast } from '@/context/ToastContext'
import {
  walletService,
  type TopUpPackage,
  type TopUpOrderResponse,
  type PaymentGatewayOption,
} from '@/api/services/wallet.service'

export interface PaymentCheckoutModalProps {
  isOpen: boolean
  onClose: () => void
  isDark: boolean
  packageItem: TopUpPackage | null
  isCustomMode: boolean
  customCredits: number
  effectiveCredits: number
  effectivePriceVnd: number
  onPaymentSuccess: () => Promise<void> | void
}

type ModalStep = 'SELECT_METHOD' | 'CHECKOUT'

const PAYMENT_METHODS: { id: PaymentGatewayOption['id']; labelKey: string; logoSrc: string }[] = [
  { id: 'VNPAY', labelKey: 'wallet.gateway_vnpay', logoSrc: '/images/payments/vnpay-logo.png' },
  { id: 'MOMO', labelKey: 'wallet.gateway_momo', logoSrc: '/images/payments/MoMo_Logo_App.svg' },
]

const BANK_DISPLAY_NAMES: Record<string, string> = {
  TCB: 'Techcombank',
  TECHCOMBANK: 'Techcombank',
  MB: 'MBBank',
  MBBANK: 'MBBank',
  VCB: 'Vietcombank',
  ACB: 'ACB',
  BIDV: 'BIDV',
  VTB: 'VietinBank',
}

export function PaymentCheckoutModal({
  isOpen,
  onClose,
  isDark,
  packageItem,
  isCustomMode,
  customCredits,
  effectiveCredits,
  effectivePriceVnd,
  onPaymentSuccess,
}: PaymentCheckoutModalProps) {
  const toast = useToast()
  const { t } = useTranslation('common')

  const [step, setStep] = useState<ModalStep>('SELECT_METHOD')
  const [selectedGateway, setSelectedGateway] = useState<PaymentGatewayOption['id']>('VNPAY')
  const [isCreatingOrder, setIsCreatingOrder] = useState(false)
  const [order, setOrder] = useState<TopUpOrderResponse | null>(null)
  const [copiedField, setCopiedField] = useState<string | null>(null)

  const settledOrderRef = useRef('')

  useEffect(() => {
    if (!isOpen) {
      setStep('SELECT_METHOD')
      setSelectedGateway('VNPAY')
      setIsCreatingOrder(false)
      setOrder(null)
      settledOrderRef.current = ''
    }
  }, [isOpen])

  const handleContinueToCheckout = async () => {
    if (isCreatingOrder) return
    try {
      setIsCreatingOrder(true)

      const idempotencyKey = `stm_checkout_${Date.now()}`
      let res: TopUpOrderResponse

      if (selectedGateway === 'VNPAY') {
        res = await walletService.createVnpayPayment({
          ...(isCustomMode
            ? { customAmount: customCredits }
            : packageItem
              ? { packageId: packageItem.id }
              : {}),
          returnUrl: `${window.location.origin}/wallet`,
          idempotencyKey,
        })
      } else if (isCustomMode) {
        res = await walletService.topUpCustom(customCredits, selectedGateway, idempotencyKey)
      } else if (packageItem) {
        res = await walletService.topUp(packageItem.id, selectedGateway, idempotencyKey)
      } else {
        return
      }

      if (
        selectedGateway === 'MOMO' &&
        (!res?.payUrl || res.payUrl.includes('/momo/simulate/'))
      ) {
        toast.error(t('wallet.momo_not_configured'))
        return
      }

      if (selectedGateway === 'VNPAY' && !res?.payUrl) {
        toast.error(t('wallet.vnpay_no_link'))
        return
      }

      settledOrderRef.current = ''
      setOrder(res)
      setStep('CHECKOUT')

      if (selectedGateway === 'VNPAY' && res.payUrl) {
        window.open(res.payUrl, '_blank', 'noopener,noreferrer')
      }
    } catch (err: any) {
      toast.error(err?.message || t('wallet.order_create_error'))
    } finally {
      setIsCreatingOrder(false)
    }
  }

  const pollOrderStatus = useCallback(async () => {
    const orderCode = order?.paymentOrder?.orderCode
    if (!orderCode || step !== 'CHECKOUT' || settledOrderRef.current === orderCode) return

    try {
      const detail = await walletService.getMyOrder(orderCode)
      const status = (detail?.status || '').toUpperCase()

      if (status === 'SUCCESS') {
        settledOrderRef.current = orderCode
        const credited = detail.package?.creditAmount || effectiveCredits
        toast.success(t('wallet.topup_success_credits', { credits: credited.toLocaleString('vi-VN') }))
        await onPaymentSuccess()
        onClose()
        return
      }

      if (status === 'FAILED' || status === 'EXPIRED') {
        settledOrderRef.current = orderCode
        toast.error(t('wallet.tx_failed_expired'))
      }
    } catch {
      // ignore transient polling error
    }
  }, [order?.paymentOrder?.orderCode, step, effectiveCredits, toast, onPaymentSuccess, onClose])

  useEffect(() => {
    if (!isOpen || step !== 'CHECKOUT' || !order?.paymentOrder?.orderCode) return
    const timer = window.setInterval(() => {
      void pollOrderStatus()
    }, 3000)
    return () => window.clearInterval(timer)
  }, [isOpen, step, order?.paymentOrder?.orderCode, pollOrderStatus])

  const handleCopy = (text: string, field: string) => {
    navigator.clipboard.writeText(text)
    setCopiedField(field)
    toast.success(t('wallet.copied_text', { text }))
    setTimeout(() => setCopiedField(null), 2000)
  }

  const handleDownloadQr = async (qrUrl: string, orderCode: string) => {
    try {
      const response = await fetch(qrUrl)
      const blob = await response.blob()
      const objectUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = `${orderCode || 'vietqr'}.png`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(objectUrl)
    } catch {
      window.open(qrUrl, '_blank', 'noopener,noreferrer')
    }
  }

  const packageDisplayName = isCustomMode
    ? t('wallet.custom_quantity')
    : packageItem?.packageName || t('wallet.package_default_name')

  const displayPriceVnd = order?.paymentOrder?.amountVnd
    ? Math.round(Number(order.paymentOrder.amountVnd))
    : effectivePriceVnd

  const displayCredits = order?.paymentOrder?.creditAmount || effectiveCredits

  const bankDisplayName =
    BANK_DISPLAY_NAMES[(order?.bankInfo?.bankId || '').trim().toUpperCase()] || 'Techcombank'

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth={step === 'SELECT_METHOD' ? 'max-w-lg' : 'max-w-2xl'}
      closeOnBackdropClick={false}
      closeOnEscape={false}
    >
      <div
        className={`rounded-2xl border shadow-2xl overflow-hidden transition-all text-gray-900 dark:text-white ${isDark
          ? 'bg-[#071317] border-white/10 shadow-black/80'
          : 'bg-white border-[#E8E4E3] shadow-xl'
          }`}
      >
        <div className="px-6 py-4 border-b border-gray-100 dark:border-white/10 flex items-center justify-between gap-3">
          <div>
            <h3 className="font-extrabold text-base sm:text-lg">
              {step === 'SELECT_METHOD' ? t('wallet.modal_select_method') : t('wallet.modal_checkout')}
            </h3>
            {step === 'SELECT_METHOD' && (
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                {packageDisplayName} • {effectiveCredits.toLocaleString('vi-VN')} Credit
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
            aria-label={t('catalog.btn_close')}
          >
            <X size={20} weight="bold" />
          </button>
        </div>

        {step === 'SELECT_METHOD' ? (
          <div className="p-6 space-y-5">
            <div className="space-y-2.5">
              {PAYMENT_METHODS.map((method) => {
                const isSelected = selectedGateway === method.id
                const methodLabel = t(method.labelKey)
                return (
                  <button
                    key={method.id}
                    type="button"
                    disabled={isCreatingOrder}
                    onClick={() => setSelectedGateway(method.id)}
                    className={`w-full px-4 py-3.5 rounded-xl border flex items-center justify-between gap-3 transition-all cursor-pointer text-left ${isSelected
                      ? isDark
                        ? 'bg-[#00c4de]/10 border-2 border-[#00c4de] text-white'
                        : 'bg-teal-50/70 border-2 border-[#007b8b] text-gray-900'
                      : isDark
                        ? 'bg-white/5 border-white/10 hover:border-white/20 text-gray-300'
                        : 'bg-gray-50/70 border-gray-200 hover:border-gray-300 text-gray-800'
                      }`}
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={method.logoSrc}
                        alt={methodLabel}
                        className="w-9 h-9 rounded-lg object-contain bg-white p-1 border border-gray-100 dark:border-white/10 shrink-0"
                      />
                      <span className="text-sm font-bold">{methodLabel}</span>
                    </div>

                    <div className="flex items-center gap-3">
                      <span
                        className={`text-sm font-mono font-bold ${isDark ? 'text-[#00c4de]' : 'text-[#007b8b]'
                          }`}
                      >
                        {t('wallet.currency_vnd', { amount: effectivePriceVnd.toLocaleString('vi-VN') })}
                      </span>
                      <span
                        className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${isSelected
                          ? isDark
                            ? 'border-[#00c4de]'
                            : 'border-[#007b8b]'
                          : 'border-gray-400'
                          }`}
                      >
                        {isSelected && (
                          <span
                            className={`w-2 h-2 rounded-full ${isDark ? 'bg-[#00c4de]' : 'bg-[#007b8b]'
                              }`}
                          />
                        )}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                disabled={isCreatingOrder}
                onClick={handleContinueToCheckout}
                className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer disabled:opacity-50 ${isDark
                  ? 'bg-[#00c4de] hover:bg-[#38dbf1] text-black'
                  : 'bg-[#007b8b] hover:bg-[#00606d] text-white'
                  }`}
              >
                {isCreatingOrder && <CircleNotch size={14} className="animate-spin" />}
                <span>{t('wallet.btn_continue_payment')}</span>
              </button>
            </div>
          </div>
        ) : (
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
                      onClick={() => handleDownloadQr(order.qrCodeUrl!, order.paymentOrder.orderCode)}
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
                  {order.bankInfo && (
                    <div className="divide-y divide-gray-100 dark:divide-white/10 text-xs">
                      <div className="py-2.5 flex items-center justify-between gap-3">
                        <div>
                          <div className="text-gray-500 dark:text-gray-400">{t('wallet.bank_lbl')}</div>
                          <div className="font-bold text-sm text-gray-900 dark:text-white mt-0.5">
                            {bankDisplayName}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopy(bankDisplayName, 'bank')}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-[#007b8b] dark:hover:text-[#00c4de] hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                        >
                          {copiedField === 'bank' ? (
                            <Check size={15} className="text-emerald-500" />
                          ) : (
                            <Copy size={15} />
                          )}
                        </button>
                      </div>

                      <div className="py-2.5 flex items-center justify-between gap-3">
                        <div>
                          <div className="text-gray-500 dark:text-gray-400">{t('wallet.account_holder_lbl')}</div>
                          <div className="font-bold text-sm text-gray-900 dark:text-white uppercase mt-0.5">
                            {order.bankInfo.accountName}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopy(order.bankInfo!.accountName, 'name')}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-[#007b8b] dark:hover:text-[#00c4de] hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                        >
                          {copiedField === 'name' ? (
                            <Check size={15} className="text-emerald-500" />
                          ) : (
                            <Copy size={15} />
                          )}
                        </button>
                      </div>

                      <div className="py-2.5 flex items-center justify-between gap-3">
                        <div>
                          <div className="text-gray-500 dark:text-gray-400">{t('wallet.account_number_lbl')}</div>
                          <div className="font-mono font-bold text-sm text-gray-900 dark:text-white mt-0.5">
                            {order.bankInfo.accountNo}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopy(order.bankInfo!.accountNo, 'acc')}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-[#007b8b] dark:hover:text-[#00c4de] hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                        >
                          {copiedField === 'acc' ? (
                            <Check size={15} className="text-emerald-500" />
                          ) : (
                            <Copy size={15} />
                          )}
                        </button>
                      </div>

                      <div className="py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-gray-500 dark:text-gray-400">{t('wallet.payment_note_lbl')}</div>
                          <div
                            className={`inline-block font-mono font-bold text-sm break-all mt-1 px-2 py-0.5 rounded-md ${
                              isDark
                                ? 'bg-[#00c4de]/10 text-[#00c4de]'
                                : 'bg-[#007b8b]/[0.08] text-[#007b8b]'
                            }`}
                          >
                            {order.bankInfo.transferContent}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopy(order.bankInfo!.transferContent, 'content')}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-[#007b8b] dark:hover:text-[#00c4de] hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                        >
                          {copiedField === 'content' ? (
                            <Check size={15} className="text-emerald-500" />
                          ) : (
                            <Copy size={15} />
                          )}
                        </button>
                      </div>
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
        )}
      </div>
    </Modal>
  )
}
