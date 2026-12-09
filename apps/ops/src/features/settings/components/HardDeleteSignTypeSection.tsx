import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CircleNotch, MagnifyingGlass, X } from '@phosphor-icons/react'
import { useToast } from '@/context/ToastContext'
import { extractApiErrorMessage } from '@/api/client'
import {
  catalogService,
  type CatalogSignTypeItem,
} from '@/api/services/catalog.service'
import { ModalPortal } from '@/components/common/ModalPortal'
import { MissingSignMergeModal } from '@/features/catalog/components/MissingSignMergeModal'
import { TrafficSignGraphic } from '@/features/catalog/components/TrafficSignGraphic'

export function HardDeleteSignTypeSection() {
  const { t, i18n } = useTranslation('ops')
  const toast = useToast()

  const [selectedSignTypes, setSelectedSignTypes] = useState<CatalogSignTypeItem[]>([])
  const [isPickerOpen, setIsPickerOpen] = useState(false)
  const [pickerRefreshKey, setPickerRefreshKey] = useState(0)
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteProgress, setDeleteProgress] = useState<{ completed: number; total: number } | null>(null)

  useEffect(() => {
    if (!isConfirmOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isDeleting) {
        setIsConfirmOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isConfirmOpen, isDeleting])

  const handleHardDelete = async () => {
    if (selectedSignTypes.length === 0) return
    const targets = [...selectedSignTypes]
    setIsDeleting(true)
    setDeleteProgress({ completed: 0, total: targets.length })

    const failedItems: CatalogSignTypeItem[] = []
    let successCount = 0
    let lastErrorMsg = ''

    for (let i = 0; i < targets.length; i++) {
      const sign = targets[i]
      try {
        await catalogService.hardDeleteSignType(sign.id)
        successCount += 1
      } catch (err: any) {
        failedItems.push(sign)
        lastErrorMsg = extractApiErrorMessage(err) || ''
      }
      setDeleteProgress({ completed: i + 1, total: targets.length })
    }

    setIsDeleting(false)
    setDeleteProgress(null)
    setIsConfirmOpen(false)
    setSelectedSignTypes(failedItems)
    setPickerRefreshKey((k) => k + 1)

    if (failedItems.length === 0) {
      toast.success(
        targets.length === 1
          ? t('ops:settings_i18n.toast_sign_type_deleted_single', { code: targets[0].signCode })
          : t('ops:settings_i18n.toast_sign_type_deleted_multi', { count: successCount })
      )
    } else if (successCount > 0) {
      toast.error(
        t('ops:settings_i18n.toast_sign_type_delete_partial', {
          success: successCount,
          failed: failedItems.length,
        })
      )
    } else {
      toast.error(lastErrorMsg || t('ops:settings_i18n.err_sign_type_delete_failed'))
    }
  }

  return (
    <>
      <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-gray-900 dark:text-white">
            {t('ops:settings_i18n.hard_delete_sign_type_title')}
          </h2>
          {selectedSignTypes.length > 0 && (
            <button
              type="button"
              onClick={() => setIsPickerOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-[#007b8b]/10 dark:bg-white/10 dark:hover:bg-[#00c4de]/15 text-xs text-gray-700 hover:text-[#007b8b] dark:text-gray-200 dark:hover:text-[#00c4de] font-semibold transition-colors cursor-pointer"
            >
              {t('ops:settings_i18n.btn_change_sign_selection')}
            </button>
          )}
        </div>

        {selectedSignTypes.length === 0 ? (
          <div className="w-full flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl text-xs border border-dashed border-gray-300 dark:border-white/20 bg-white/70 dark:bg-black/20 hover:border-[#007b8b]/60 dark:hover:border-[#00c4de]/60 transition-colors">
            <button
              type="button"
              onClick={() => setIsPickerOpen(true)}
              className="flex-1 flex items-center gap-3 min-w-0 text-left cursor-pointer"
            >
              <MagnifyingGlass size={15} className="text-gray-400 shrink-0" />
              <span className="text-gray-500 dark:text-gray-400">
                {t('ops:settings_i18n.no_sign_type_selected')}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setIsPickerOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-[#007b8b]/10 dark:bg-white/10 dark:hover:bg-[#00c4de]/15 text-gray-700 hover:text-[#007b8b] dark:text-gray-200 dark:hover:text-[#00c4de] font-semibold transition-colors cursor-pointer shrink-0"
            >
              {t('ops:settings_i18n.btn_browse_catalog')}
            </button>
          </div>
        ) : (
          <div className="max-h-56 overflow-y-auto divide-y divide-gray-100 dark:divide-white/10 rounded-xl border border-gray-200 dark:border-white/15 bg-white dark:bg-black/40">
            {selectedSignTypes.map((sign) => {
              const displayName = i18n.language?.startsWith('en')
                ? sign.nameEn || sign.nameVi
                : sign.nameVi || sign.nameEn
              return (
                <div
                  key={sign.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-gray-50 dark:bg-white/5 border border-gray-100 dark:border-white/10 flex items-center justify-center p-1 shrink-0">
                      <TrafficSignGraphic
                        sign={{
                          code: sign.signCode,
                          nameVi: sign.nameVi || sign.signCode,
                          shape: (sign.shape as any) || 'Circle',
                          color: (sign.colorScheme as any) || 'Red-White',
                        }}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="min-w-0 truncate">
                      <span className="font-mono font-bold text-[#007b8b] dark:text-[#00c4de] mr-2">
                        {sign.signCode}
                      </span>
                      <span className="font-semibold text-gray-900 dark:text-white">
                        {displayName}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedSignTypes((prev) => prev.filter((item) => item.id !== sign.id))
                    }
                    title={t('ops:settings_i18n.btn_remove')}
                    className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                  >
                    <X size={14} />
                  </button>
                </div>
              )
            })}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          {selectedSignTypes.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedSignTypes([])}
              className="px-3.5 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-white dark:bg-white/5 hover:bg-gray-50 dark:hover:bg-white/10 text-xs font-semibold text-gray-700 dark:text-gray-300 transition-colors cursor-pointer"
            >
              {t('ops:settings_i18n.btn_clear_all')}
            </button>
          )}
          <button
            type="button"
            disabled={selectedSignTypes.length === 0 || isDeleting}
            onClick={() => setIsConfirmOpen(true)}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-red-600 hover:bg-red-700 text-white transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {selectedSignTypes.length > 1
              ? t('ops:settings_i18n.btn_hard_delete_signs_count', {
                  count: selectedSignTypes.length,
                })
              : t('ops:settings_i18n.btn_hard_delete')}
          </button>
        </div>
      </div>

      <MissingSignMergeModal
        key={pickerRefreshKey}
        isOpen={isPickerOpen}
        pickerMode
        multiSelect
        initialSelectedIds={selectedSignTypes.map((s) => s.id)}
        selectedReport={null}
        onClose={() => setIsPickerOpen(false)}
        onConfirmMultiple={(items) => setSelectedSignTypes(items)}
      />

      {isConfirmOpen && selectedSignTypes.length > 0 && (
        <ModalPortal>
          <div
            role="dialog"
            aria-modal="true"
            onClick={() => !isDeleting && setIsConfirmOpen(false)}
            className="fixed inset-0 z-[2000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-[#0A171C] border border-gray-200 dark:border-white/15 rounded-2xl max-w-sm w-full shadow-2xl overflow-hidden text-left"
            >
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100 dark:border-white/10">
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                  {t('ops:settings_i18n.confirm_hard_delete_title')}
                </h3>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setIsConfirmOpen(false)}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
                  aria-label={t('ops:settings_i18n.btn_close')}
                >
                  <X size={16} weight="bold" />
                </button>
              </div>

              <div className="px-5 py-4 space-y-3 text-xs sm:text-sm text-gray-700 dark:text-gray-300">
                <div>
                  {selectedSignTypes.length === 1 ? (
                    <>
                      {t('ops:settings_i18n.confirm_hard_delete_sign_single_prefix')}{' '}
                      <span className="font-mono font-bold text-gray-900 dark:text-white">
                        {selectedSignTypes[0].signCode}
                      </span>
                      {t('ops:settings_i18n.confirm_hard_delete_sign_single_suffix')}
                    </>
                  ) : (
                    t('ops:settings_i18n.confirm_hard_delete_signs_multi', {
                      count: selectedSignTypes.length,
                    })
                  )}
                </div>

                {deleteProgress && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-gray-700 dark:text-gray-300">
                      <span>
                        {t('ops:settings_i18n.deleting_signs_progress', {
                          completed: deleteProgress.completed,
                          total: deleteProgress.total,
                        })}
                      </span>
                      <span>
                        {Math.round((deleteProgress.completed / deleteProgress.total) * 100)}%
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-gray-200 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-red-600 transition-all duration-200"
                        style={{
                          width: `${Math.round((deleteProgress.completed / deleteProgress.total) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="px-5 py-3 border-t border-gray-100 dark:border-white/10 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setIsConfirmOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {t('ops:settings_i18n.btn_cancel')}
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={handleHardDelete}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isDeleting && <CircleNotch size={14} className="animate-spin" />}
                  <span>
                    {isDeleting
                      ? t('ops:settings_i18n.btn_deleting')
                      : t('ops:settings_i18n.btn_hard_delete')}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </>
  )
}
