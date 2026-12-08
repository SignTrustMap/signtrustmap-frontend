import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CircleNotch, X } from '@phosphor-icons/react'
import { ModalPortal } from '@/components/common/ModalPortal'
import type {
  CreateTopupPackageInput,
  TopupPackageAdminItem,
  UpdateTopupPackageInput,
} from '@/api/services/economy.service'

interface TopupPackageModalProps {
  isOpen: boolean
  editingPackage: TopupPackageAdminItem | null
  isSubmitting: boolean
  onClose: () => void
  onSubmit: (payload: CreateTopupPackageInput | UpdateTopupPackageInput) => Promise<void>
  onDelete?: (pkg: TopupPackageAdminItem) => Promise<void>
}

export function TopupPackageModal({
  isOpen,
  editingPackage,
  isSubmitting,
  onClose,
  onSubmit,
  onDelete,
}: TopupPackageModalProps) {
  const { t, i18n } = useTranslation('ops')
  const isEn = i18n.language?.startsWith('en')

  const [packageName, setPackageName] = useState('')
  const [priceVnd, setPriceVnd] = useState('50000')
  const [creditAmount, setCreditAmount] = useState('100')
  const [isActive, setIsActive] = useState(true)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [validationError, setValidationError] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen) return
    setValidationError(null)
    setConfirmDelete(false)
    if (editingPackage) {
      setPackageName(editingPackage.packageName)
      setPriceVnd(String(Math.round(Number(editingPackage.priceVnd) || 0)))
      setCreditAmount(String(editingPackage.creditAmount))
      setIsActive(editingPackage.isActive)
    } else {
      setPackageName('')
      setPriceVnd('50000')
      setCreditAmount('100')
      setIsActive(true)
    }
  }, [isOpen, editingPackage])

  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) {
        if (confirmDelete) {
          setConfirmDelete(false)
        } else {
          onClose()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, isSubmitting, confirmDelete, onClose])

  if (!isOpen) return null

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    const trimmedName = packageName.trim()
    const parsedPrice = Number(priceVnd)
    const parsedCredits = Number(creditAmount)

    if (!trimmedName) {
      setValidationError('Vui lòng nhập tên gói.')
      return
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 1000 || parsedPrice > 999999999) {
      setValidationError('Giá phải từ 1.000 đến 999.999.999 ₫.')
      return
    }
    if (!Number.isInteger(parsedCredits) || parsedCredits < 1 || parsedCredits > 1000000) {
      setValidationError('Số credit phải là số nguyên từ 1 đến 1.000.000.')
      return
    }

    await onSubmit({
      packageName: trimmedName,
      priceVnd: parsedPrice,
      creditAmount: parsedCredits,
      isActive,
    })
  }

  return (
    <ModalPortal>
      {confirmDelete && editingPackage && onDelete ? (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => !isSubmitting && setConfirmDelete(false)}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl max-w-sm w-full shadow-xl overflow-hidden text-left"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100 dark:border-white/10">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                {isEn ? 'Confirm package deletion' : 'Xác nhận xóa gói'}
              </h3>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setConfirmDelete(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
                aria-label={isEn ? 'Close' : 'Đóng'}
              >
                <X size={16} weight="bold" />
              </button>
            </div>

            <div className="px-5 py-4 text-xs sm:text-sm text-gray-700 dark:text-gray-300">
              {isEn ? (
                <>
                  Are you sure you want to delete package{' '}
                  <span className="font-semibold text-gray-900 dark:text-white">
                    {editingPackage.packageName}
                  </span>
                  ?
                </>
              ) : (
                <>
                  Bạn có chắc chắn muốn xóa gói{' '}
                  <span className="font-semibold text-gray-900 dark:text-white">
                    {editingPackage.packageName}
                  </span>{' '}
                  không?
                </>
              )}
            </div>

            <div className="px-5 py-3 border-t border-gray-100 dark:border-white/10 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setConfirmDelete(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
              >
                {t('economy.btn_cancel')}
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void onDelete(editingPackage)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                {isSubmitting && <CircleNotch size={14} className="animate-spin" />}
                <span>{t('economy.btn_confirm_delete')}</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => {
            if (!isSubmitting) onClose()
          }}
        >
        <div
          className="w-full max-w-md rounded-2xl border border-[#E8E4E3] dark:border-white/10 bg-white dark:bg-[#0A171C] shadow-xl overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="px-6 py-4 border-b border-[#E8E4E3] dark:border-white/10">
            <h3 className="text-base font-semibold text-gray-900 dark:text-white">
              {editingPackage ? t('economy.modal_edit_pkg_title') : t('economy.modal_add_pkg_title')}
            </h3>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-200">
                {t('economy.lbl_pkg_name')}
              </label>
              <input
                type="text"
                maxLength={100}
                value={packageName}
                onChange={(e) => setPackageName(e.target.value)}
                placeholder={t('economy.ph_pkg_name')}
                disabled={isSubmitting}
                className="w-full rounded-xl border border-[#E8E4E3] dark:border-white/15 bg-white dark:bg-[#081115] px-3.5 py-2.5 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007b8b]/40 focus:border-[#007b8b]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-200">
                  {t('economy.lbl_price_vnd')}
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min={1000}
                    max={999999999}
                    step={1}
                    value={priceVnd}
                    onChange={(e) => setPriceVnd(e.target.value)}
                    disabled={isSubmitting}
                    className="w-full rounded-xl border border-[#E8E4E3] dark:border-white/15 bg-white dark:bg-[#081115] px-3.5 py-2.5 pr-9 text-sm font-medium tabular-nums text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007b8b]/40 focus:border-[#007b8b]"
                  />
                  <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-gray-400">
                    ₫
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-200">
                  {t('economy.lbl_credit_amount')}
                </label>
                <input
                  type="number"
                  min={1}
                  max={1000000}
                  step={1}
                  value={creditAmount}
                  onChange={(e) => setCreditAmount(e.target.value)}
                  disabled={isSubmitting}
                  className="w-full rounded-xl border border-[#E8E4E3] dark:border-white/15 bg-white dark:bg-[#081115] px-3.5 py-2.5 text-sm font-medium tabular-nums text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007b8b]/40 focus:border-[#007b8b]"
                />
              </div>
            </div>

            <label className="flex items-center justify-between rounded-xl border border-[#E8E4E3] dark:border-white/10 px-3.5 py-2.5 cursor-pointer">
              <span className="text-sm font-medium text-gray-700 dark:text-gray-200">
                {t('economy.lbl_pkg_active_toggle')}
              </span>
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                disabled={isSubmitting}
                className="h-4 w-4 rounded border-gray-300 text-[#007b8b] focus:ring-[#007b8b]"
              />
            </label>

            {validationError && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">{validationError}</p>
            )}

            <div className="flex items-center justify-between gap-3 pt-2">
              <div>
                {editingPackage && onDelete && (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setConfirmDelete(true)}
                    className="px-3 py-2 rounded-xl text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {t('economy.btn_delete')}
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl border border-[#E8E4E3] dark:border-white/15 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors disabled:opacity-50"
                >
                  {t('economy.btn_cancel')}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#007b8b] hover:bg-[#006977] text-sm font-medium text-white transition-colors disabled:opacity-60"
                >
                  {isSubmitting && <CircleNotch className="h-4 w-4 animate-spin" />}
                  <span>{t('economy.btn_confirm')}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
        </div>
      )}
    </ModalPortal>
  )
}
