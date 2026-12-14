import { useEffect, useState, useCallback, useRef } from 'react'
import axios from 'axios'
import { useTranslation } from 'react-i18next'
import { X } from '@phosphor-icons/react'
import { Modal } from '@/components/common/Modal'
import { useToast } from '@/context/ToastContext'
import {
  walletService,
  type TopUpPackage,
  type TopUpOrderResponse,
  type PaymentGatewayOption,
} from '@/api/services/wallet.service'
import { PaymentMethodSelector } from './PaymentMethodSelector'
import { PaymentCheckoutDetails } from './PaymentCheckoutDetails'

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
      const response = await axios.get<Blob>(qrUrl, { responseType: 'blob' })
      const blob = response.data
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
          <PaymentMethodSelector
            isDark={isDark}
            methods={PAYMENT_METHODS}
            selectedGateway={selectedGateway}
            effectivePriceVnd={effectivePriceVnd}
            isCreatingOrder={isCreatingOrder}
            onSelectGateway={setSelectedGateway}
            onContinue={handleContinueToCheckout}
          />
        ) : (
          <PaymentCheckoutDetails
            isDark={isDark}
            selectedGateway={selectedGateway}
            order={order}
            displayPriceVnd={displayPriceVnd}
            displayCredits={displayCredits}
            bankDisplayName={bankDisplayName}
            copiedField={copiedField}
            onCopy={handleCopy}
            onDownloadQr={handleDownloadQr}
          />
        )}
      </div>
    </Modal>
  )
}
