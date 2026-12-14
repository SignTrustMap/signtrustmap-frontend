import { CircleNotch } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import type { TopUpPackage } from '@/api/services/wallet.service'

interface WalletTopupTabProps {
  isDark: boolean
  packages: TopUpPackage[]
  isLoadingPackages: boolean
  selectedPkgId: number | null
  selectedPackage: TopUpPackage | null
  isCustomMode: boolean
  customCredits: number
  effectiveCredits: number
  effectivePriceVnd: number
  onSelectPackage: (pkgId: number) => void
  onFocusCustom: () => void
  onChangeCustomCredits: (val: number) => void
  onProceedPayment: () => void
}

/**
 * Top-up credit package selector and order summary tab for WalletPage.
 */
export function WalletTopupTab({
  isDark,
  packages,
  isLoadingPackages,
  selectedPkgId,
  selectedPackage,
  isCustomMode,
  customCredits,
  effectiveCredits,
  effectivePriceVnd,
  onSelectPackage,
  onFocusCustom,
  onChangeCustomCredits,
  onProceedPayment,
}: WalletTopupTabProps) {
  const { t } = useTranslation('common')

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Left Column (7 cols): Top-up Selector */}
      <div className="lg:col-span-7 h-full">
        <div
          className={`rounded-2xl border p-6 shadow-xs h-full flex flex-col justify-between ${
            isDark ? 'bg-[#071317] border-white/10' : 'bg-white border-[#E8E4E3]'
          }`}
        >
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-gray-900 dark:text-white">
                {t('wallet.choose_package')}
              </h3>
              {isLoadingPackages && (
                <CircleNotch
                  size={16}
                  className={`animate-spin ${isDark ? 'text-[#00c4de]' : 'text-[#007b8b]'}`}
                />
              )}
            </div>

            {/* Preset Packages Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {packages.map((pkg) => {
                const isSelected = !isCustomMode && selectedPkgId === pkg.id
                return (
                  <button
                    key={pkg.id}
                    type="button"
                    onClick={() => onSelectPackage(pkg.id)}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                      isSelected
                        ? isDark
                          ? 'bg-[#00c4de]/10 border-2 border-[#00c4de] text-white shadow-xs'
                          : 'bg-teal-50/70 border-2 border-[#007b8b] text-gray-900 shadow-xs'
                        : isDark
                        ? 'bg-white/5 border-white/10 hover:border-white/20 text-gray-300'
                        : 'bg-gray-50/70 border-gray-200 hover:border-gray-300 text-gray-700'
                    }`}
                  >
                    <span className="text-xs font-medium text-gray-500 dark:text-gray-400 block truncate">
                      {pkg.packageName}
                    </span>
                    <span className="font-mono font-extrabold text-sm block mt-1">
                      {t('wallet.currency_vnd', { amount: Math.round(Number(pkg.priceVnd)).toLocaleString('vi-VN') })}
                    </span>
                    <span className="text-xs font-bold text-amber-500 dark:text-amber-400 block mt-0.5">
                      +{pkg.creditAmount.toLocaleString('vi-VN')} Credits
                    </span>
                  </button>
                )
              })}
            </div>

            {/* Custom Credits Field */}
            <div className="pt-4 border-t border-gray-100 dark:border-white/10">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-gray-600 dark:text-gray-300">
                  {t('wallet.custom_amount_title')}
                </span>
                <span className="text-xs font-medium text-gray-400">
                  {t('wallet.custom_rate_hint')}
                </span>
              </div>

              <div className="relative">
                <input
                  type="number"
                  min={10}
                  max={10000}
                  step={10}
                  value={isCustomMode ? customCredits || '' : ''}
                  onFocus={onFocusCustom}
                  onChange={(e) => onChangeCustomCredits(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  placeholder={t('wallet.custom_placeholder')}
                  className={`w-full pl-4 pr-16 py-2.5 rounded-xl text-sm font-bold border transition-colors outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
                    isCustomMode
                      ? isDark
                        ? 'bg-black/30 border-[#00c4de] text-white'
                        : 'bg-white border-[#007b8b] text-gray-900 shadow-xs'
                      : isDark
                      ? 'bg-white/5 border-white/10 text-gray-300'
                      : 'bg-gray-50/70 border-gray-200 text-gray-700'
                  }`}
                />
                <div className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 flex items-center">
                  <span className="text-xs font-bold text-gray-400">Credit</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Column (5 cols): Order Summary & Checkout Trigger */}
      <div className="lg:col-span-5 h-full">
        <div
          className={`rounded-2xl border p-6 shadow-xs h-full flex flex-col justify-between ${
            isDark ? 'bg-[#071317] border-white/10' : 'bg-white border-[#E8E4E3]'
          }`}
        >
          <div className="space-y-4">
            <h3 className="text-base font-extrabold text-gray-900 dark:text-white pb-3 border-b border-gray-100 dark:border-white/10">
              {t('wallet.confirm_order')}
            </h3>

            {/* Order Line Items */}
            <div className="space-y-3 text-xs">
              <div className="flex justify-between items-center text-gray-600 dark:text-gray-300">
                <span>{t('wallet.selected_package_lbl')}</span>
                <span className="font-bold text-gray-900 dark:text-white">
                  {isCustomMode
                    ? t('wallet.custom_quantity')
                    : selectedPackage?.packageName || t('wallet.not_selected')}
                </span>
              </div>

              <div className="flex justify-between items-center text-gray-600 dark:text-gray-300">
                <span>{t('wallet.receive_amount')}</span>
                <span className="font-black text-amber-500 dark:text-amber-400 text-sm">
                  +{effectiveCredits.toLocaleString('vi-VN')} Credits
                </span>
              </div>

              <div className="border-t border-gray-100 dark:border-white/10 pt-3 flex justify-between items-baseline">
                <span className="text-sm font-bold text-gray-900 dark:text-white">
                  {t('wallet.total_payment')}
                </span>
                <span className="text-xl font-mono font-black text-[#007b8b] dark:text-[#00c4de]">
                  {t('wallet.currency_vnd', { amount: effectivePriceVnd.toLocaleString('vi-VN') })}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-4">
            <button
              type="button"
              disabled={
                isCustomMode
                  ? customCredits < 10 || customCredits > 10000
                  : !selectedPackage || effectiveCredits <= 0
              }
              onClick={onProceedPayment}
              className={`w-full py-3 rounded-xl font-extrabold text-sm transition-all shadow-md cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                isDark
                  ? 'bg-[#00c4de] hover:bg-[#38dbf1] text-black active:scale-98'
                  : 'bg-[#007b8b] hover:bg-[#00606d] text-white active:scale-98'
              }`}
            >
              {t('wallet.proceed_payment')}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
