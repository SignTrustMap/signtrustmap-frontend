import { CircleNotch } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import type { PaymentGatewayOption } from '@/api/services/wallet.service'

export type GatewayId = PaymentGatewayOption['id']

export interface PaymentMethodItem {
  id: GatewayId
  labelKey: string
  logoSrc: string
}

interface PaymentMethodSelectorProps {
  isDark: boolean
  methods: PaymentMethodItem[]
  selectedGateway: GatewayId
  effectivePriceVnd: number
  isCreatingOrder: boolean
  onSelectGateway: (gateway: GatewayId) => void
  onContinue: () => void
}

/**
 * Step 1 of PaymentCheckoutModal: gateway selection and order creation trigger.
 */
export function PaymentMethodSelector({
  isDark,
  methods,
  selectedGateway,
  effectivePriceVnd,
  isCreatingOrder,
  onSelectGateway,
  onContinue,
}: PaymentMethodSelectorProps) {
  const { t } = useTranslation('common')

  return (
    <div className="p-6 space-y-5">
      <div className="space-y-2.5">
        {methods.map((method) => {
          const isSelected = selectedGateway === method.id
          const methodLabel = t(method.labelKey)
          return (
            <button
              key={method.id}
              type="button"
              disabled={isCreatingOrder}
              onClick={() => onSelectGateway(method.id)}
              className={`w-full px-4 py-3.5 rounded-xl border flex items-center justify-between gap-3 transition-all cursor-pointer text-left ${
                isSelected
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
                  className={`text-sm font-mono font-bold ${
                    isDark ? 'text-[#00c4de]' : 'text-[#007b8b]'
                  }`}
                >
                  {t('wallet.currency_vnd', { amount: effectivePriceVnd.toLocaleString('vi-VN') })}
                </span>
                <span
                  className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                    isSelected
                      ? isDark
                        ? 'border-[#00c4de]'
                        : 'border-[#007b8b]'
                      : 'border-gray-400'
                  }`}
                >
                  {isSelected && (
                    <span
                      className={`w-2 h-2 rounded-full ${isDark ? 'bg-[#00c4de]' : 'bg-[#007b8b]'}`}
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
          onClick={onContinue}
          className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer disabled:opacity-50 ${
            isDark
              ? 'bg-[#00c4de] hover:bg-[#38dbf1] text-black'
              : 'bg-[#007b8b] hover:bg-[#00606d] text-white'
          }`}
        >
          {isCreatingOrder && <CircleNotch size={14} className="animate-spin" />}
          <span>{t('wallet.btn_continue_payment')}</span>
        </button>
      </div>
    </div>
  )
}
