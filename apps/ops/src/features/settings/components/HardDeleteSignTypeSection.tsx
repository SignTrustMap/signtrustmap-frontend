import { useEffect, useState } from 'react'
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

interface HardDeleteSignTypeSectionProps {
  isEn: boolean
}

export function HardDeleteSignTypeSection({ isEn }: HardDeleteSignTypeSectionProps) {
  const toast = useToast()

  const [catalogSigns, setCatalogSigns] = useState<CatalogSignTypeItem[]>([])
  const [selectedSignType, setSelectedSignType] = useState<CatalogSignTypeItem | null>(null)
  const [isPickerOpen, setIsPickerOpen] = useState(false)
  const [pickerRefreshKey, setPickerRefreshKey] = useState(0)
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  useEffect(() => {
    let active = true
    catalogService
      .getAllSignTypes()
      .then((res) => {
        if (active && Array.isArray(res?.items)) {
          setCatalogSigns(res.items)
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [pickerRefreshKey])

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

  const handleSelectFromPicker = async (code: string, signTypeId?: number) => {
    const matched =
      catalogSigns.find((c) => (signTypeId != null ? c.id === signTypeId : false)) ||
      catalogSigns.find((c) => c.signCode.toLowerCase() === code.toLowerCase())

    if (matched) {
      setSelectedSignType(matched)
      return
    }

    if (signTypeId != null) {
      try {
        const fetched = await catalogService.getSignTypeById(signTypeId)
        setSelectedSignType(fetched)
      } catch {
        setSelectedSignType({
          id: signTypeId,
          categoryId: 0,
          signCode: code,
          nameVi: code,
          nameEn: code,
          isActive: true,
        })
      }
    }
  }

  const handleHardDelete = async () => {
    if (!selectedSignType) return
    setIsDeleting(true)
    try {
      await catalogService.hardDeleteSignType(selectedSignType.id)
      toast.success(
        isEn
          ? `Permanently deleted ${selectedSignType.signCode}`
          : `Đã xóa vĩnh viễn loại biển ${selectedSignType.signCode}`
      )
      setSelectedSignType(null)
      setIsConfirmOpen(false)
      setPickerRefreshKey((k) => k + 1)
    } catch (err: any) {
      toast.error(
        extractApiErrorMessage(err) ||
          (isEn ? 'Could not permanently delete sign type' : 'Không thể xóa vĩnh viễn loại biển')
      )
    } finally {
      setIsDeleting(false)
    }
  }

  const selectedName = selectedSignType
    ? isEn
      ? selectedSignType.nameEn || selectedSignType.nameVi
      : selectedSignType.nameVi || selectedSignType.nameEn
    : ''

  return (
    <>
      <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl p-6 shadow-xs space-y-4">
        <h2 className="text-base font-bold text-gray-900 dark:text-white">
          {isEn ? 'Hard delete sign type' : 'Xóa vĩnh viễn loại biển'}
        </h2>

        <div
          className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl text-xs transition-colors ${
            selectedSignType
              ? 'border border-gray-200 dark:border-white/15 bg-white dark:bg-black/40'
              : 'border border-dashed border-gray-300 dark:border-white/20 bg-white/70 dark:bg-black/20 hover:border-[#007b8b]/60 dark:hover:border-[#00c4de]/60'
          }`}
        >
          <button
            type="button"
            onClick={() => setIsPickerOpen(true)}
            className="flex-1 flex items-center gap-3 min-w-0 text-left cursor-pointer"
          >
            {selectedSignType ? (
              <>
                <div className="w-8 h-8 rounded-lg bg-gray-50 dark:bg-white/5 border border-gray-100 dark:border-white/10 flex items-center justify-center p-1 shrink-0">
                  <TrafficSignGraphic
                    sign={{
                      code: selectedSignType.signCode,
                      nameVi: selectedSignType.nameVi || selectedSignType.signCode,
                      shape: (selectedSignType.shape as any) || 'Circle',
                      color: (selectedSignType.colorScheme as any) || 'Red-White',
                    }}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <span className="font-mono font-bold text-[#007b8b] dark:text-[#00c4de] mr-2">
                    {selectedSignType.signCode}
                  </span>
                  <span className="font-semibold text-gray-900 dark:text-white truncate">
                    {selectedName}
                  </span>
                </div>
              </>
            ) : (
              <>
                <MagnifyingGlass size={15} className="text-gray-400 shrink-0" />
                <span className="text-gray-500 dark:text-gray-400">
                  {isEn ? 'No sign type selected' : 'Chưa chọn loại biển'}
                </span>
              </>
            )}
          </button>

          <div className="flex items-center gap-2 shrink-0">
            {selectedSignType && (
              <button
                type="button"
                onClick={() => setSelectedSignType(null)}
                title={isEn ? 'Clear selection' : 'Bỏ chọn'}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X size={14} />
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsPickerOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-[#007b8b]/10 dark:bg-white/10 dark:hover:bg-[#00c4de]/15 text-gray-700 hover:text-[#007b8b] dark:text-gray-200 dark:hover:text-[#00c4de] font-semibold transition-colors cursor-pointer"
            >
              {selectedSignType
                ? isEn
                  ? 'Change sign'
                  : 'Đổi biển'
                : isEn
                  ? 'Browse catalog'
                  : 'Chọn từ danh mục'}
            </button>
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            disabled={!selectedSignType || isDeleting}
            onClick={() => setIsConfirmOpen(true)}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-red-600 hover:bg-red-700 text-white transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {isEn ? 'Hard delete' : 'Xóa vĩnh viễn'}
          </button>
        </div>
      </div>

      <MissingSignMergeModal
        key={pickerRefreshKey}
        isOpen={isPickerOpen}
        pickerMode
        selectedReport={null}
        onClose={() => setIsPickerOpen(false)}
        onSelectCatalogCode={handleSelectFromPicker}
      />

      {isConfirmOpen && selectedSignType && (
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
                  {isEn ? 'Confirm hard delete' : 'Xác nhận xóa vĩnh viễn'}
                </h3>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setIsConfirmOpen(false)}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
                  aria-label={isEn ? 'Close' : 'Đóng'}
                >
                  <X size={16} weight="bold" />
                </button>
              </div>

              <div className="px-5 py-4 text-xs sm:text-sm text-gray-700 dark:text-gray-300">
                {isEn ? (
                  <>
                    Are you sure you want to permanently delete{' '}
                    <span className="font-mono font-bold text-gray-900 dark:text-white">
                      {selectedSignType.signCode}
                    </span>
                    ?
                  </>
                ) : (
                  <>
                    Bạn có chắc chắn muốn xóa vĩnh viễn loại biển{' '}
                    <span className="font-mono font-bold text-gray-900 dark:text-white">
                      {selectedSignType.signCode}
                    </span>{' '}
                    không?
                  </>
                )}
              </div>

              <div className="px-5 py-3 border-t border-gray-100 dark:border-white/10 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setIsConfirmOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isEn ? 'Cancel' : 'Hủy'}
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
                      ? isEn
                        ? 'Deleting...'
                        : 'Đang xóa...'
                      : isEn
                        ? 'Hard delete'
                        : 'Xóa vĩnh viễn'}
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
