import React, { useState, useEffect, useRef, useCallback } from 'react'
import { CircleNotch, Trash, PushPin, Plus, X } from '@phosphor-icons/react'
import { ModalPortal } from '@/components/common/ModalPortal'
import { useToast } from '@/context/ToastContext'
import { catalogService } from '@/api/services/catalog.service'
import { resolveImageUrl } from '@/features/map/utils/signUrlHelpers'

export interface SupportShotItem {
  id: string
  imageUrl: string
  imageType?: string
  role?: 'ANCHOR' | 'MEDOID' | 'REPRESENTATIVE'
  isPrimary?: boolean
  isPinned?: boolean
  sharpness?: number | null
}

interface CatalogSupportShotsSectionProps {
  signCode: string
  numericId: number
  isAdmin: boolean
}

/**
 * Displays and manages AI recognition support shots inline on the sign detail page.
 */
export const CatalogSupportShotsSection: React.FC<CatalogSupportShotsSectionProps> = ({
  signCode,
  numericId,
  isAdmin,
}) => {
  const toast = useToast()

  const [supportShots, setSupportShots] = useState<SupportShotItem[]>([])
  const [isLoadingShots, setIsLoadingShots] = useState(false)

  const [previewShot, setPreviewShot] = useState<SupportShotItem | null>(null)
  const [isAddShotOpen, setIsAddShotOpen] = useState(false)
  const [shotImageUrl, setShotImageUrl] = useState('')
  const [shotImageFile, setShotImageFile] = useState<File | null>(null)
  const [shotImagePreview, setShotImagePreview] = useState('')
  const [isDraggingOver, setIsDraggingOver] = useState(false)
  const [shotShowUrlInput, setShotShowUrlInput] = useState(false)
  const [shotRole, setShotRole] = useState<'ANCHOR' | 'MEDOID'>('MEDOID')
  const [shotIsPinned, setShotIsPinned] = useState(false)
  const [isShotSubmitting, setIsShotSubmitting] = useState(false)

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [isDeletingShot, setIsDeletingShot] = useState(false)

  const shotFileInputRef = useRef<HTMLInputElement | null>(null)
  const shotObjectUrlRef = useRef<string | null>(null)

  useEffect(() => {
    return () => {
      if (shotObjectUrlRef.current) {
        URL.revokeObjectURL(shotObjectUrlRef.current)
      }
    }
  }, [])

  const fetchSupportShots = useCallback(async () => {
    if (Number.isNaN(numericId)) return
    setIsLoadingShots(true)
    try {
      const res: any = await catalogService.getSupportShots(numericId)
      const list = Array.isArray(res) ? res : Array.isArray(res?.shots) ? res.shots : []
      const rawList: SupportShotItem[] = list
        .filter((s: any) => {
          const type = String(s.imageType ?? s.image_type ?? '').toUpperCase()
          return type !== 'REPRESENTATIVE' && Boolean(s.imageUrl || s.image_url)
        })
        .map((s: any) => ({
          id: String(s.id),
          imageUrl: resolveImageUrl(s.imageUrl || s.image_url),
          imageType: s.imageType ?? s.image_type,
          role: ((s.role as string) || 'MEDOID') as SupportShotItem['role'],
          isPrimary: Boolean(s.isPrimary ?? s.is_primary),
          isPinned: Boolean(s.isPinned ?? s.is_pinned),
          sharpness: s.sharpness ?? null,
        }))
      setSupportShots(rawList)
    } catch (err) {
      console.error('Lỗi tải danh sách ảnh mẫu nhận diện:', err)
    } finally {
      setIsLoadingShots(false)
    }
  }, [numericId])

  useEffect(() => {
    if (signCode && !Number.isNaN(numericId)) {
      fetchSupportShots()
    } else {
      setSupportShots([])
    }
  }, [signCode, numericId, fetchSupportShots])

  const handleTogglePin = async (shot: SupportShotItem) => {
    if (!isAdmin || Number.isNaN(numericId)) return
    try {
      const nextPinned = !shot.isPinned
      await catalogService.togglePinSupportShot(numericId, shot.id, nextPinned)
      toast.success(nextPinned ? 'Đã ghim cố định ảnh mẫu' : 'Đã bỏ ghim ảnh mẫu')
      fetchSupportShots()
    } catch (err: any) {
      toast.error(err?.message || 'Không thể cập nhật trạng thái ghim')
    }
  }

  const handleClearShotImage = () => {
    if (shotObjectUrlRef.current) {
      URL.revokeObjectURL(shotObjectUrlRef.current)
      shotObjectUrlRef.current = null
    }
    setShotImageFile(null)
    setShotImageUrl('')
    setShotImagePreview('')
    if (shotFileInputRef.current) shotFileInputRef.current.value = ''
  }

  const handleOpenAddShot = () => {
    setPreviewShot(null)
    setConfirmDeleteId(null)
    handleClearShotImage()
    setShotShowUrlInput(false)
    setIsDraggingOver(false)
    setShotRole('MEDOID')
    setShotIsPinned(false)
    setIsAddShotOpen(true)
  }

  const handleCloseAddShot = useCallback(() => {
    if (isShotSubmitting) return
    handleClearShotImage()
    setIsDraggingOver(false)
    setIsAddShotOpen(false)
  }, [isShotSubmitting])

  useEffect(() => {
    if (!isAddShotOpen && !previewShot) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (previewShot) {
          setPreviewShot(null)
        } else if (isAddShotOpen) {
          handleCloseAddShot()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isAddShotOpen, previewShot, handleCloseAddShot])

  const processShotFile = (file: File) => {
    const isImage =
      file.type.startsWith('image/') ||
      /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)
    if (!isImage) {
      toast.error('Vui lòng chọn tệp hình ảnh (JPG, PNG, WEBP, HEIC)')
      return
    }
    if (file.size > 50 * 1024 * 1024) {
      toast.error('Dung lượng tệp vượt quá giới hạn tối đa 50MB')
      return
    }
    setShotShowUrlInput(false)
    setShotImageFile(file)
    if (shotObjectUrlRef.current) {
      URL.revokeObjectURL(shotObjectUrlRef.current)
    }
    const newUrl = URL.createObjectURL(file)
    shotObjectUrlRef.current = newUrl
    setShotImagePreview(newUrl)
    setShotImageUrl('')
  }

  const handleShotFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      processShotFile(file)
    }
  }

  const handleShotDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    if (!isDraggingOver) setIsDraggingOver(true)
  }

  const handleShotDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
    setIsDraggingOver(false)
  }

  const handleShotDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDraggingOver(false)
    const file = e.dataTransfer.files?.[0]
    if (file) {
      processShotFile(file)
    }
  }

  const handleSaveShot = async () => {
    const hasImage = Boolean(shotImageFile || shotImageUrl.trim())
    if (!hasImage) {
      toast.error('Vui lòng tải tệp ảnh từ máy hoặc nhập đường dẫn ảnh')
      return
    }
    if (Number.isNaN(numericId)) return

    setIsShotSubmitting(true)
    try {
      if (shotImageFile) {
        const formData = new FormData()
        formData.append('file', shotImageFile)
        formData.append('role', shotRole)
        formData.append('isPinned', String(shotIsPinned))
        await catalogService.addSupportShot(numericId, formData)
      } else {
        await catalogService.addSupportShot(numericId, {
          imageUrl: shotImageUrl.trim(),
          role: shotRole,
          isPinned: shotIsPinned,
        })
      }
      toast.success('Đã thêm ảnh mẫu mới thành công')
      handleClearShotImage()
      setIsAddShotOpen(false)
      fetchSupportShots()
    } catch (err: any) {
      toast.error(err?.message || 'Không thể lưu ảnh mẫu')
    } finally {
      setIsShotSubmitting(false)
    }
  }

  const handleConfirmDeleteShot = async (shotId: string) => {
    if (Number.isNaN(numericId)) return
    setIsDeletingShot(true)
    try {
      await catalogService.deleteSupportShot(numericId, shotId)
      toast.success('Đã xóa ảnh mẫu thành công')
      setConfirmDeleteId(null)
      if (previewShot?.id === shotId) setPreviewShot(null)
      fetchSupportShots()
    } catch (err: any) {
      toast.error(err?.message || 'Không thể xóa ảnh mẫu')
    } finally {
      setIsDeletingShot(false)
    }
  }

  return (
    <div className="px-5 sm:px-6 py-5 sm:py-6 border-t border-gray-100 dark:border-white/10 flex flex-col gap-4 text-xs text-gray-800 dark:text-gray-200 text-left">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <h2 className="text-sm font-bold text-gray-900 dark:text-white">
            Ảnh thực tế nhận diện AI
          </h2>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#007b8b]/10 text-[#007b8b] dark:bg-[#00c4de]/15 dark:text-[#00c4de]">
            {supportShots.length} trên 16 ảnh
          </span>
        </div>
      </div>

      {/* Preview support shot modal */}
      {previewShot && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 backdrop-blur-xs p-4"
            onClick={() => setPreviewShot(null)}
          >
            <div
              className="w-full max-w-3xl rounded-2xl border border-gray-200 dark:border-white/15 bg-white dark:bg-[#0A171C] shadow-2xl overflow-hidden flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-3.5 flex items-center justify-between border-b border-gray-200 dark:border-white/10">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm text-gray-900 dark:text-white">
                    Chi tiết ảnh mẫu
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold text-white ${
                      previewShot.role === 'ANCHOR' ? 'bg-blue-600' : 'bg-purple-600'
                    }`}
                  >
                    {previewShot.role === 'ANCHOR' ? 'Mẫu chuẩn' : 'Biến thể'}
                  </span>
                  {previewShot.isPinned && (
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500 text-white">
                      Đã ghim
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewShot(null)}
                  className="p-1.5 rounded-lg text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                  aria-label="Đóng"
                >
                  <X size={16} weight="bold" />
                </button>
              </div>

              <div className="p-4 sm:p-5 bg-gray-50/70 dark:bg-black/30 flex items-center justify-center">
                <div className="w-full max-h-[70vh] bg-white dark:bg-black/40 rounded-xl overflow-hidden flex items-center justify-center p-3 border border-gray-200 dark:border-white/10">
                  <img
                    src={previewShot.imageUrl}
                    alt="Chi tiết ảnh mẫu"
                    className="max-h-[62vh] w-auto max-w-full object-contain rounded-lg"
                  />
                </div>
              </div>

              {previewShot.sharpness !== null && previewShot.sharpness !== undefined && (
                <div className="px-5 py-2.5 border-t border-gray-200 dark:border-white/10 text-[11px] text-gray-500 dark:text-gray-400">
                  Độ nét {Math.round(previewShot.sharpness)} phần trăm
                </div>
              )}
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Add support shot modal */}
      {isAdmin && isAddShotOpen && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in"
            onClick={(e) => {
              if (e.target === e.currentTarget) handleCloseAddShot()
            }}
          >
            <div className="bg-white dark:bg-[#0A171C] border border-gray-200 dark:border-white/15 rounded-2xl p-5 sm:p-6 max-w-2xl w-full shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto text-xs text-gray-800 dark:text-gray-200 text-left">
              <div className="flex items-center justify-between border-b border-gray-100 dark:border-white/10 pb-3">
                <h4 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white">
                  Thêm ảnh mẫu mới
                </h4>
                <button
                  type="button"
                  disabled={isShotSubmitting}
                  onClick={handleCloseAddShot}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
                  aria-label="Đóng"
                >
                  <X size={18} weight="bold" />
                </button>
              </div>

          <input
            type="file"
            ref={shotFileInputRef}
            onChange={handleShotFileChange}
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            className="hidden"
          />

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-6 space-y-2.5">
              <div className="flex p-1 rounded-xl bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setShotShowUrlInput(false)}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    !shotShowUrlInput
                      ? 'bg-white dark:bg-[#007b8b] text-gray-900 dark:text-white shadow-xs'
                      : 'text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
                  }`}
                >
                  Tải tệp từ máy
                </button>
                <button
                  type="button"
                  onClick={() => setShotShowUrlInput(true)}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    shotShowUrlInput
                      ? 'bg-white dark:bg-[#007b8b] text-gray-900 dark:text-white shadow-xs'
                      : 'text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
                  }`}
                >
                  Đường dẫn URL
                </button>
              </div>

              {!shotShowUrlInput ? (
                shotImagePreview ? (
                  <div
                    onDragEnter={handleShotDragOver}
                    onDragOver={handleShotDragOver}
                    onDragLeave={handleShotDragLeave}
                    onDrop={handleShotDrop}
                    className={`rounded-xl border p-3 flex flex-col items-center justify-center gap-3 transition-colors ${
                      isDraggingOver
                        ? 'border-[#007b8b] bg-[#007b8b]/10 dark:border-[#00c4de] dark:bg-[#00c4de]/10'
                        : 'border-gray-200 dark:border-white/10 bg-white dark:bg-black/30'
                    }`}
                  >
                    <div className="relative rounded-lg overflow-hidden bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 max-h-44 flex items-center justify-center p-1">
                      <img
                        src={shotImagePreview}
                        alt="Ảnh xem trước"
                        className="max-h-40 w-auto object-contain rounded"
                      />
                    </div>
                    <div className="flex items-center gap-2 w-full">
                      <button
                        type="button"
                        onClick={() => shotFileInputRef.current?.click()}
                        className="flex-1 px-3 py-1.5 rounded-lg border border-gray-300 dark:border-white/15 bg-white dark:bg-white/5 hover:bg-gray-100 dark:hover:bg-white/10 text-[11px] font-semibold text-gray-800 dark:text-gray-200 transition-colors cursor-pointer text-center"
                      >
                        Đổi ảnh khác
                      </button>
                      <button
                        type="button"
                        onClick={handleClearShotImage}
                        className="px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-800/60 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 text-[11px] font-semibold text-red-600 dark:text-red-400 transition-colors cursor-pointer"
                      >
                        Gỡ ảnh
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    onClick={() => shotFileInputRef.current?.click()}
                    onDragEnter={handleShotDragOver}
                    onDragOver={handleShotDragOver}
                    onDragLeave={handleShotDragLeave}
                    onDrop={handleShotDrop}
                    className={`border-2 border-dashed rounded-xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
                      isDraggingOver
                        ? 'border-[#007b8b] dark:border-[#00c4de] bg-[#007b8b]/10 dark:bg-[#00c4de]/10 scale-[1.01]'
                        : 'border-gray-300 dark:border-white/20 hover:border-[#007b8b] dark:hover:border-[#00c4de] bg-white dark:bg-white/[0.02] hover:bg-[#007b8b]/5 dark:hover:bg-[#00c4de]/5'
                    }`}
                  >
                    <span className="text-xs font-bold text-gray-800 dark:text-gray-200">
                      {isDraggingOver ? 'Thả ảnh vào đây để tải lên' : 'Kéo thả ảnh hoặc nhấn để chọn tệp'}
                    </span>
                    <span className="text-[11px] text-gray-500 dark:text-gray-400 mt-1">
                      Hỗ trợ JPG, PNG, WEBP tối đa 50MB
                    </span>
                  </div>
                )
              ) : (
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 block">
                    Đường dẫn URL ảnh trực tiếp
                  </label>
                  <input
                    type="url"
                    value={shotImageUrl}
                    onChange={(e) => {
                      setShotImageUrl(e.target.value)
                      if (shotImageFile) handleClearShotImage()
                    }}
                    placeholder="https://..."
                    className="w-full px-3 py-2 bg-white dark:bg-black/30 border border-gray-300 dark:border-white/15 rounded-xl text-xs text-gray-900 dark:text-white outline-none focus:border-[#007b8b] dark:focus:border-[#00c4de] transition-colors"
                  />
                  <p className="text-[10px] text-gray-400 dark:text-gray-500">
                    Nhập đường dẫn trực tiếp đến tệp ảnh của biển báo
                  </p>
                </div>
              )}
            </div>

            <div className="md:col-span-6 flex flex-col justify-between gap-3">
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 block">
                    Phân loại vai trò
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setShotRole('MEDOID')}
                      className={`py-2.5 px-3 rounded-xl border text-center transition-all cursor-pointer ${
                        shotRole === 'MEDOID'
                          ? 'border-[#007b8b] bg-[#007b8b]/10 text-[#007b8b] dark:border-[#00c4de] dark:bg-[#00c4de]/15 dark:text-[#00c4de] font-bold shadow-2xs'
                          : 'border-gray-200 dark:border-white/10 bg-white dark:bg-black/20 text-gray-700 dark:text-gray-300 hover:border-gray-300'
                      }`}
                    >
                      <div className="text-xs">Biến thể</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShotRole('ANCHOR')}
                      className={`py-2.5 px-3 rounded-xl border text-center transition-all cursor-pointer ${
                        shotRole === 'ANCHOR'
                          ? 'border-[#007b8b] bg-[#007b8b]/10 text-[#007b8b] dark:border-[#00c4de] dark:bg-[#00c4de]/15 dark:text-[#00c4de] font-bold shadow-2xs'
                          : 'border-gray-200 dark:border-white/10 bg-white dark:bg-black/20 text-gray-700 dark:text-gray-300 hover:border-gray-300'
                      }`}
                    >
                      <div className="text-xs">Mẫu chuẩn</div>
                    </button>
                  </div>
                </div>

                <label
                  htmlFor="pinShotCheckbox"
                  className="flex items-center gap-3 p-3 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/[0.02] hover:bg-gray-100/60 dark:hover:bg-white/[0.04] transition-colors cursor-pointer select-none"
                >
                  <input
                    type="checkbox"
                    id="pinShotCheckbox"
                    checked={shotIsPinned}
                    onChange={(e) => setShotIsPinned(e.target.checked)}
                    className="w-4 h-4 rounded border-gray-300 text-[#007b8b] focus:ring-[#007b8b] cursor-pointer"
                  />
                  <div className="flex flex-col">
                    <span className="text-xs font-semibold text-gray-800 dark:text-gray-200">
                      Ghim cố định ảnh mẫu
                    </span>
                    <span className="text-[10px] text-gray-400 dark:text-gray-500">
                      Tránh bị thuật toán tự động thay thế
                    </span>
                  </div>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={isShotSubmitting}
                  onClick={handleCloseAddShot}
                  className="px-4 py-2 rounded-xl bg-gray-100 dark:bg-white/10 hover:bg-gray-200 dark:hover:bg-white/15 text-gray-700 dark:text-gray-300 font-semibold cursor-pointer transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={isShotSubmitting || (!shotImageFile && !shotImageUrl.trim())}
                  onClick={handleSaveShot}
                  className="px-5 py-2 rounded-xl bg-[#007b8b] hover:bg-[#00606d] text-white font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5 shadow-xs transition-colors"
                >
                  {isShotSubmitting && <CircleNotch size={14} className="animate-spin" />}
                  <span>Thêm ảnh</span>
                </button>
              </div>
            </div>
          </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Support shots grid */}
      <div className="relative">
        {isLoadingShots ? (
          <div className="flex items-center justify-center py-8 gap-2 text-gray-500 text-xs">
            <CircleNotch size={16} className="animate-spin text-[#007b8b]" />
            <span>Đang tải danh sách ảnh mẫu</span>
          </div>
        ) : supportShots.length === 0 && !isAdmin ? (
          <div className="py-6 px-4 rounded-xl border border-dashed border-gray-200 dark:border-white/10 text-center text-gray-400 dark:text-gray-500 text-xs">
            Chưa có ảnh thực tế nào được lưu
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 py-1 select-none">
            {supportShots.map((shot, idx) => {
              const isConfirmingDelete = confirmDeleteId === shot.id
              return (
                <div
                  key={shot.id || idx}
                  className="group relative w-full rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-black/30 overflow-hidden flex flex-col justify-between shadow-2xs hover:shadow-md hover:border-gray-300 dark:hover:border-white/25 transition-all"
                >
                  <div
                    onClick={() => setPreviewShot((prev) => (prev?.id === shot.id ? null : shot))}
                    className="relative w-full h-28 bg-gray-50 dark:bg-white/[0.03] overflow-hidden cursor-pointer flex items-center justify-center p-1.5"
                    title="Bấm để xem ảnh lớn"
                  >
                    <img
                      src={shot.imageUrl}
                      alt="Ảnh mẫu thực tế"
                      className="w-full h-full object-contain transition-transform duration-200 group-hover:scale-105"
                      onError={(e) => {
                        ;(e.target as HTMLElement).style.display = 'none'
                      }}
                    />

                    <div className="absolute top-1.5 left-1.5 pointer-events-none">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold text-white shadow-2xs ${
                          shot.role === 'ANCHOR' ? 'bg-blue-600' : 'bg-purple-600'
                        }`}
                      >
                        {shot.role === 'ANCHOR' ? 'Mẫu chuẩn' : 'Biến thể'}
                      </span>
                    </div>

                    {shot.isPinned && (
                      <div className="absolute top-1.5 right-1.5 pointer-events-none">
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500 text-white shadow-2xs">
                          Đã ghim
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="p-2 border-t border-gray-100 dark:border-white/5 flex flex-col gap-1.5 bg-gray-50/50 dark:bg-white/[0.02]">
                    {shot.sharpness !== null && shot.sharpness !== undefined && (
                      <div className="text-[10px] text-gray-500 dark:text-gray-400 truncate">
                        Độ nét {Math.round(shot.sharpness)} phần trăm
                      </div>
                    )}

                    {isAdmin &&
                      (isConfirmingDelete ? (
                        <div className="flex items-center justify-between gap-1 pt-0.5">
                          <button
                            type="button"
                            disabled={isDeletingShot}
                            onClick={() => setConfirmDeleteId(null)}
                            className="flex-1 py-1 rounded text-[10px] font-semibold bg-gray-100 dark:bg-white/10 hover:bg-gray-200 dark:hover:bg-white/15 text-gray-700 dark:text-gray-300 cursor-pointer"
                          >
                            Hủy
                          </button>
                          <button
                            type="button"
                            disabled={isDeletingShot}
                            onClick={() => handleConfirmDeleteShot(shot.id)}
                            className="flex-1 py-1 rounded text-[10px] font-bold bg-red-600 hover:bg-red-700 text-white cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1"
                          >
                            {isDeletingShot && <CircleNotch size={10} className="animate-spin" />}
                            <span>Xóa</span>
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-1 pt-0.5">
                          <button
                            type="button"
                            onClick={() => handleTogglePin(shot)}
                            className={`p-1 rounded transition-colors cursor-pointer ${
                              shot.isPinned
                                ? 'text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                                : 'text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/10'
                            }`}
                            title={shot.isPinned ? 'Bỏ ghim ảnh' : 'Ghim cố định ảnh'}
                          >
                            <PushPin size={13} weight={shot.isPinned ? 'fill' : 'bold'} />
                          </button>

                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(shot.id)}
                            className="p-1 rounded text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                            title="Xóa ảnh này"
                          >
                            <Trash size={13} weight="bold" />
                          </button>
                        </div>
                      ))}
                  </div>
                </div>
              )
            })}

            {isAdmin && supportShots.length < 16 && (
              <button
                type="button"
                onClick={handleOpenAddShot}
                className="w-full min-h-[160px] rounded-xl border-2 border-dashed border-gray-200 dark:border-white/15 hover:border-[#007b8b] dark:hover:border-[#00c4de] bg-gray-50/40 dark:bg-white/[0.01] hover:bg-[#007b8b]/5 dark:hover:bg-[#00c4de]/5 flex flex-col items-center justify-center gap-1.5 text-gray-400 hover:text-[#007b8b] dark:hover:text-[#00c4de] transition-all cursor-pointer"
              >
                <Plus size={20} weight="bold" />
                <span className="text-[11px] font-bold">Thêm ảnh</span>
                <span className="text-[9px] text-gray-400 dark:text-gray-500">Tối đa 16 ảnh</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
