import React, { useState, useEffect, useRef, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { CircleNotch, PushPin, Plus, X, Check } from '@phosphor-icons/react'
import { ModalPortal } from '@/components/common/ModalPortal'
import { FullScreenDropzone } from '@/components/common/FullScreenDropzone'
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

interface StagedShotItem {
  id: string
  sourceType: 'file' | 'url'
  file?: File
  imageUrl?: string
  previewUrl: string
  label: string
  role: 'ANCHOR' | 'MEDOID'
  isPinned: boolean
  loadError?: boolean
}

interface BatchUploadResultItem {
  id: string
  fileName: string
  previewUrl: string
  status: 'success' | 'error'
  errorMessage?: string
  shot?: SupportShotItem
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
  const { t } = useTranslation('ops')
  const toast = useToast()

  const [supportShots, setSupportShots] = useState<SupportShotItem[]>([])
  const [isLoadingShots, setIsLoadingShots] = useState(false)

  const [isAddShotOpen, setIsAddShotOpen] = useState(false)
  const [addStep, setAddStep] = useState<'select' | 'configure'>('select')
  const [shotSourceTab, setShotSourceTab] = useState<'file' | 'url'>('file')
  const [urlInputs, setUrlInputs] = useState<string[]>([''])
  const [stagedItems, setStagedItems] = useState<StagedShotItem[]>([])
  const [activeStagedId, setActiveStagedId] = useState<string | null>(null)
  const [isDraggingOver, setIsDraggingOver] = useState(false)
  const [isShotSubmitting, setIsShotSubmitting] = useState(false)
  const [uploadProgress, setUploadProgress] = useState<{ completed: number; total: number } | null>(null)
  const [batchSummary, setBatchSummary] = useState<BatchUploadResultItem[] | null>(null)

  const [selectedShotIds, setSelectedShotIds] = useState<string[]>([])
  const [isBatchDeleteOpen, setIsBatchDeleteOpen] = useState(false)
  const [isBatchDeleting, setIsBatchDeleting] = useState(false)
  const [deleteProgress, setDeleteProgress] = useState<{ completed: number; total: number } | null>(null)

  const shotFileInputRef = useRef<HTMLInputElement | null>(null)
  const activeObjectUrlsRef = useRef<Set<string>>(new Set())

  const remainingSlots = Math.max(0, 16 - supportShots.length)
  const activeStagedItem =
    stagedItems.find((item) => item.id === activeStagedId) ?? stagedItems[0] ?? null

  const revokeUrl = useCallback((url?: string | null) => {
    if (!url) return
    if (activeObjectUrlsRef.current.has(url)) {
      URL.revokeObjectURL(url)
      activeObjectUrlsRef.current.delete(url)
    }
  }, [])

  useEffect(() => {
    return () => {
      activeObjectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url))
      activeObjectUrlsRef.current.clear()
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
      toast.success(
        nextPinned ? t('ops:catalog_comp.toast_shot_pinned') : t('ops:catalog_comp.toast_shot_unpinned')
      )
      fetchSupportShots()
    } catch (err: any) {
      toast.error(err?.message || t('ops:catalog_comp.err_toggle_pin_failed'))
    }
  }

  const handleClearAddModalState = useCallback(() => {
    setStagedItems((prev) => {
      prev.forEach((item) => {
        if (item.sourceType === 'file') revokeUrl(item.previewUrl)
      })
      return []
    })
    setUrlInputs([''])
    setActiveStagedId(null)
    if (shotFileInputRef.current) shotFileInputRef.current.value = ''
  }, [revokeUrl])

  const handleRemoveStagedItem = useCallback(
    (id: string) => {
      setStagedItems((prev) => {
        const target = prev.find((item) => item.id === id)
        if (target && target.sourceType === 'file') revokeUrl(target.previewUrl)
        const next = prev.filter((item) => item.id !== id)
        setActiveStagedId((curr) => (curr === id ? next[0]?.id ?? null : curr))
        if (next.length === 0) {
          setAddStep('select')
        }
        return next
      })
    },
    [revokeUrl]
  )

  const handleCloseBatchSummary = useCallback(() => {
    setBatchSummary((prev) => {
      prev?.forEach((item) => revokeUrl(item.previewUrl))
      return null
    })
  }, [revokeUrl])

  const handleOpenAddShot = () => {
    handleClearAddModalState()
    setUploadProgress(null)
    setAddStep('select')
    setShotSourceTab('file')
    setIsDraggingOver(false)
    setIsAddShotOpen(true)
  }

  const handleCloseAddShot = useCallback(() => {
    if (isShotSubmitting) return
    handleClearAddModalState()
    setUploadProgress(null)
    setIsDraggingOver(false)
    setIsAddShotOpen(false)
  }, [isShotSubmitting, handleClearAddModalState])

  useEffect(() => {
    if (!isAddShotOpen && !batchSummary && !isBatchDeleteOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isBatchDeleteOpen && !isBatchDeleting) {
          setIsBatchDeleteOpen(false)
        } else if (batchSummary) {
          handleCloseBatchSummary()
        } else if (isAddShotOpen) {
          handleCloseAddShot()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isAddShotOpen, batchSummary, isBatchDeleteOpen, isBatchDeleting, handleCloseAddShot, handleCloseBatchSummary])

  const processShotFiles = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList)
    if (incoming.length === 0) return

    const validItems: StagedShotItem[] = []
    let hasInvalidType = false
    let hasOversize = false

    for (const file of incoming) {
      const isImage =
        file.type.startsWith('image/') ||
        /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)
      if (!isImage) {
        hasInvalidType = true
        continue
      }
      if (file.size > 50 * 1024 * 1024) {
        hasOversize = true
        continue
      }
      const previewUrl = URL.createObjectURL(file)
      activeObjectUrlsRef.current.add(previewUrl)
      validItems.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        sourceType: 'file',
        file,
        previewUrl,
        label: file.name,
        role: 'MEDOID',
        isPinned: false,
      })
    }

    if (hasInvalidType) {
      toast.error(t('ops:catalog_comp.err_invalid_shot_type'))
    }
    if (hasOversize) {
      toast.error(t('ops:catalog_comp.err_oversize_shot'))
    }
    if (validItems.length === 0) return

    setStagedItems((prev) => {
      const allowedNewCount = Math.max(0, remainingSlots - prev.length)
      const accepted = validItems.slice(0, allowedNewCount)
      const rejected = validItems.slice(allowedNewCount)
      rejected.forEach((item) => revokeUrl(item.previewUrl))
      if (rejected.length > 0) {
        toast.error(t('ops:catalog_comp.err_max_shots_limit', { max: remainingSlots }))
      }
      const next = [...prev, ...accepted]
      if (accepted.length > 0 && !activeStagedId) {
        setActiveStagedId(accepted[0].id)
      }
      return next
    })
  }

  const handleShotFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processShotFiles(e.target.files)
    }
    e.target.value = ''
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
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processShotFiles(e.dataTransfer.files)
    }
  }

  const handleNextStep = () => {
    const cleanUrls = urlInputs.map((u) => u.trim()).filter(Boolean)
    const fileItems = stagedItems.filter((item) => item.sourceType === 'file')
    const existingUrlMap = new Map(
      stagedItems
        .filter((item) => item.sourceType === 'url' && item.imageUrl)
        .map((item) => [item.imageUrl!, item])
    )

    const urlItems: StagedShotItem[] = cleanUrls.map((url) => {
      const existing = existingUrlMap.get(url)
      if (existing) return existing
      return {
        id: `url-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        sourceType: 'url',
        imageUrl: url,
        previewUrl: url,
        label: url,
        role: 'MEDOID',
        isPinned: false,
      }
    })

    const combined = [...fileItems, ...urlItems]
    if (combined.length === 0) {
      toast.error(t('ops:catalog_comp.err_select_file_or_url'))
      return
    }
    if (combined.length > remainingSlots) {
      toast.error(t('ops:catalog_comp.err_max_shots_limit', { max: remainingSlots }))
      return
    }

    setStagedItems(combined)
    setActiveStagedId((curr) => (curr && combined.some((i) => i.id === curr) ? curr : combined[0].id))
    setAddStep('configure')
  }

  const updateStagedItem = (id: string, patch: Partial<StagedShotItem>) => {
    setStagedItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)))
  }

  const mapSavedShot = (
    res: any,
    fallbackUrl: string,
    fallbackRole: 'ANCHOR' | 'MEDOID',
    fallbackPinned: boolean
  ): SupportShotItem => {
    const raw = res?.data ?? res ?? {}
    return {
      id: String(raw.id || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`),
      imageUrl: resolveImageUrl(raw.imageUrl || raw.image_url || fallbackUrl),
      imageType: raw.imageType ?? raw.image_type ?? 'REAL_PHOTO',
      role: ((raw.role as string) || fallbackRole) as SupportShotItem['role'],
      isPrimary: Boolean(raw.isPrimary ?? raw.is_primary),
      isPinned: Boolean(raw.isPinned ?? raw.is_pinned ?? fallbackPinned),
      sharpness: raw.sharpness ?? null,
    }
  }

  const handleSaveStagedShots = async () => {
    if (stagedItems.length === 0 || Number.isNaN(numericId)) return

    setIsShotSubmitting(true)
    const itemsToUpload = [...stagedItems]
    setUploadProgress({ completed: 0, total: itemsToUpload.length })

    try {
      // Single item: keep direct single-upload feedback
      if (itemsToUpload.length === 1) {
        const item = itemsToUpload[0]
        if (item.sourceType === 'file' && item.file) {
          const formData = new FormData()
          formData.append('file', item.file)
          formData.append('role', item.role)
          formData.append('isPinned', String(item.isPinned))
          await catalogService.addSupportShot(numericId, formData)
        } else if (item.imageUrl) {
          await catalogService.addSupportShot(numericId, {
            imageUrl: item.imageUrl,
            role: item.role,
            isPinned: item.isPinned,
          })
        }
        setUploadProgress({ completed: 1, total: 1 })
        toast.success(t('ops:catalog_comp.toast_shot_added'))
        handleClearAddModalState()
        setUploadProgress(null)
        setIsAddShotOpen(false)
        fetchSupportShots()
        return
      }

      // Multiple items: upload sequentially with progress bar + summary modal
      const results: BatchUploadResultItem[] = []
      for (let i = 0; i < itemsToUpload.length; i++) {
        const item = itemsToUpload[i]
        try {
          let saved: any
          if (item.sourceType === 'file' && item.file) {
            const formData = new FormData()
            formData.append('file', item.file)
            formData.append('role', item.role)
            formData.append('isPinned', String(item.isPinned))
            saved = await catalogService.addSupportShot(numericId, formData)
          } else {
            saved = await catalogService.addSupportShot(numericId, {
              imageUrl: item.imageUrl,
              role: item.role,
              isPinned: item.isPinned,
            })
          }
          const mappedShot = mapSavedShot(saved, item.previewUrl, item.role, item.isPinned)
          results.push({
            id: item.id,
            fileName: item.label,
            previewUrl: mappedShot.imageUrl || item.previewUrl,
            status: 'success',
            shot: mappedShot,
          })
          if (item.sourceType === 'file') revokeUrl(item.previewUrl)
        } catch (err: any) {
          results.push({
            id: item.id,
            fileName: item.label,
            previewUrl: item.previewUrl,
            status: 'error',
            errorMessage: err?.message || t('ops:catalog_comp.err_upload_failed'),
          })
        }
        setUploadProgress({ completed: i + 1, total: itemsToUpload.length })
      }

      setStagedItems([])
      setUrlInputs([''])
      setActiveStagedId(null)
      if (shotFileInputRef.current) shotFileInputRef.current.value = ''
      setUploadProgress(null)
      setIsAddShotOpen(false)
      setBatchSummary(results)
      fetchSupportShots()
    } catch (err: any) {
      toast.error(err?.message || t('ops:catalog_comp.err_save_shots_failed'))
    } finally {
      setIsShotSubmitting(false)
    }
  }

  const toggleSelectShot = (shotId: string) => {
    setSelectedShotIds((prev) =>
      prev.includes(shotId) ? prev.filter((id) => id !== shotId) : [...prev, shotId]
    )
  }

  const handleConfirmBatchDelete = async () => {
    if (Number.isNaN(numericId) || selectedShotIds.length === 0) return
    const idsToDelete = [...selectedShotIds]
    setIsBatchDeleting(true)
    setDeleteProgress({ completed: 0, total: idsToDelete.length })

    let successCount = 0
    let failCount = 0
    for (let i = 0; i < idsToDelete.length; i++) {
      try {
        await catalogService.deleteSupportShot(numericId, idsToDelete[i])
        successCount += 1
      } catch {
        failCount += 1
      }
      setDeleteProgress({ completed: i + 1, total: idsToDelete.length })
    }

    setIsBatchDeleting(false)
    setDeleteProgress(null)
    setIsBatchDeleteOpen(false)
    setSelectedShotIds([])

    if (failCount === 0) {
      toast.success(t('ops:catalog_comp.toast_deleted_shots_success', { count: successCount }))
    } else if (successCount > 0) {
      toast.error(
        t('ops:catalog_comp.toast_deleted_shots_partial', {
          success: successCount,
          fail: failCount,
        })
      )
    } else {
      toast.error(t('ops:catalog_comp.err_delete_shots_failed'))
    }
    fetchSupportShots()
  }

  return (
    <div className="px-5 sm:px-6 py-5 sm:py-6 border-t border-gray-100 dark:border-white/10 flex flex-col gap-4 text-xs text-gray-800 dark:text-gray-200 text-left">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h2 className="text-sm font-bold text-gray-900 dark:text-white">
            {t('ops:catalog_comp.support_shots_title')}
          </h2>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#007b8b]/10 text-[#007b8b] dark:bg-[#00c4de]/15 dark:text-[#00c4de]">
            {t('ops:catalog_comp.shots_count_of_16', { count: supportShots.length })}
          </span>
        </div>

        {isAdmin && supportShots.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setSelectedShotIds(
                  selectedShotIds.length === supportShots.length
                    ? []
                    : supportShots.map((s) => s.id)
                )
              }
              className="px-3 py-1.5 rounded-xl border border-gray-200 dark:border-white/15 bg-white dark:bg-white/5 hover:bg-gray-50 dark:hover:bg-white/10 text-xs font-semibold text-gray-700 dark:text-gray-300 transition-colors cursor-pointer"
            >
              {selectedShotIds.length === supportShots.length
                ? t('ops:catalog_comp.btn_deselect_all')
                : t('ops:catalog_comp.btn_select_all')}
            </button>
            <button
              type="button"
              disabled={selectedShotIds.length === 0}
              onClick={() => setIsBatchDeleteOpen(true)}
              className="px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {selectedShotIds.length > 0
                ? t('ops:catalog_comp.btn_delete_n_images', { count: selectedShotIds.length })
                : t('ops:catalog_comp.btn_delete')}
            </button>
          </div>
        )}
      </div>

      {/* Batch delete confirmation & progress modal */}
      {isAdmin && isBatchDeleteOpen && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in"
            onClick={(e) => {
              if (e.target === e.currentTarget && !isBatchDeleting) {
                setIsBatchDeleteOpen(false)
              }
            }}
          >
            <div className="bg-white dark:bg-[#0A171C] border border-gray-200 dark:border-white/15 rounded-2xl p-5 sm:p-6 max-w-md w-full shadow-2xl space-y-4 text-xs text-gray-800 dark:text-gray-200 text-left">
              <div className="flex items-center justify-between border-b border-gray-100 dark:border-white/10 pb-3">
                <h4 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white">
                  {t('ops:catalog_comp.batch_delete_shots_title')}
                </h4>
                <button
                  type="button"
                  disabled={isBatchDeleting}
                  onClick={() => setIsBatchDeleteOpen(false)}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
                  aria-label={t('ops:catalog_comp.btn_close')}
                >
                  <X size={18} weight="bold" />
                </button>
              </div>

              <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300">
                {t('ops:catalog_comp.batch_delete_shots_confirm', { count: selectedShotIds.length })}
              </p>

              {deleteProgress && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-gray-700 dark:text-gray-300">
                    <span>
                      {t('ops:catalog_comp.deleting_progress', {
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

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={isBatchDeleting}
                  onClick={() => setIsBatchDeleteOpen(false)}
                  className="px-4 py-2 rounded-xl bg-gray-100 dark:bg-white/10 hover:bg-gray-200 dark:hover:bg-white/15 text-gray-700 dark:text-gray-300 font-semibold cursor-pointer transition-colors disabled:opacity-50"
                >
                  {t('ops:catalog_comp.btn_cancel')}
                </button>
                <button
                  type="button"
                  disabled={isBatchDeleting}
                  onClick={handleConfirmBatchDelete}
                  className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold cursor-pointer disabled:opacity-50 flex items-center gap-1.5 shadow-xs transition-colors"
                >
                  {isBatchDeleting && <CircleNotch size={14} className="animate-spin" />}
                  <span>{t('ops:catalog_comp.btn_confirm_delete')}</span>
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Batch upload summary modal */}
      {batchSummary && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in"
            onClick={(e) => {
              if (e.target === e.currentTarget) handleCloseBatchSummary()
            }}
          >
            <div className="bg-white dark:bg-[#0A171C] border border-gray-200 dark:border-white/15 rounded-2xl p-5 sm:p-6 max-w-3xl w-full shadow-2xl space-y-4 max-h-[90vh] flex flex-col text-xs text-gray-800 dark:text-gray-200 text-left">
              <div className="flex items-center justify-between border-b border-gray-100 dark:border-white/10 pb-3">
                <div className="flex items-center gap-3">
                  <h4 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white">
                    {t('ops:catalog_comp.upload_summary_title')}
                  </h4>
                  <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    {t('ops:catalog_comp.upload_summary_success', {
                      count: batchSummary.filter((i) => i.status === 'success').length,
                    })}
                  </span>
                  {batchSummary.some((i) => i.status === 'error') && (
                    <span className="text-xs font-semibold text-red-600 dark:text-red-400">
                      {t('ops:catalog_comp.upload_summary_fail', {
                        count: batchSummary.filter((i) => i.status === 'error').length,
                      })}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleCloseBatchSummary}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                  aria-label={t('ops:catalog_comp.btn_close')}
                >
                  <X size={18} weight="bold" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 overflow-y-auto py-1">
                {batchSummary.map((item) => {
                  const isSuccess = item.status === 'success' && item.shot
                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border overflow-hidden flex flex-col justify-between bg-white dark:bg-black/30 transition-all ${
                        isSuccess
                          ? 'border-gray-200 dark:border-white/10'
                          : 'border-red-200 dark:border-red-900/50'
                      }`}
                    >
                      <div className="relative h-28 bg-gray-50 dark:bg-white/[0.03] flex items-center justify-center p-1.5 overflow-hidden">
                        <img
                          src={item.previewUrl}
                          alt={item.fileName}
                          className={`w-full h-full object-contain ${
                            isSuccess ? 'transition-transform duration-200 group-hover:scale-105' : 'opacity-60'
                          }`}
                        />
                        {isSuccess && item.shot && (
                          <div className="absolute top-1.5 left-1.5 pointer-events-none">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-bold text-white ${
                                item.shot.role === 'ANCHOR' ? 'bg-blue-600' : 'bg-purple-600'
                              }`}
                            >
                              {item.shot.role === 'ANCHOR'
                                ? t('ops:catalog_comp.role_anchor')
                                : t('ops:catalog_comp.role_medoid')}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="p-2 border-t border-gray-100 dark:border-white/5 bg-gray-50/50 dark:bg-white/[0.02] space-y-0.5">
                        <div className="text-[11px] font-medium text-gray-800 dark:text-gray-200 truncate">
                          {item.fileName}
                        </div>
                        <div
                          className={`text-[10px] font-semibold truncate ${
                            isSuccess
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          {isSuccess
                            ? t('ops:catalog_comp.status_success')
                            : item.errorMessage || t('ops:catalog_comp.status_failed')}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Add support shot modal (2-step wizard) */}
      {isAdmin && isAddShotOpen && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in"
            onClick={(e) => {
              if (e.target === e.currentTarget) handleCloseAddShot()
            }}
          >
            <div
              className={`bg-white dark:bg-[#0A171C] border border-gray-200 dark:border-white/15 rounded-2xl p-5 sm:p-6 w-full shadow-2xl space-y-4 max-h-[90vh] flex flex-col text-xs text-gray-800 dark:text-gray-200 text-left ${
                addStep === 'configure' ? 'max-w-4xl' : 'max-w-3xl'
              }`}
            >
              <div className="flex items-center justify-between border-b border-gray-100 dark:border-white/10 pb-3">
                <h4 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white">
                  {t('ops:catalog_comp.add_shot_modal_title')}
                </h4>
                <button
                  type="button"
                  disabled={isShotSubmitting}
                  onClick={handleCloseAddShot}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
                  aria-label={t('ops:catalog_comp.btn_close')}
                >
                  <X size={18} weight="bold" />
                </button>
              </div>

              <input
                type="file"
                multiple
                ref={shotFileInputRef}
                onChange={handleShotFileChange}
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                className="hidden"
              />

              {addStep === 'select' ? (
                <>
                  <div className="flex p-1 rounded-xl bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => setShotSourceTab('file')}
                      className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        shotSourceTab === 'file'
                          ? 'bg-white dark:bg-[#007b8b] text-gray-900 dark:text-white shadow-xs'
                          : 'text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
                      }`}
                    >
                      {t('ops:catalog_comp.tab_upload_file')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShotSourceTab('url')}
                      className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        shotSourceTab === 'url'
                          ? 'bg-white dark:bg-[#007b8b] text-gray-900 dark:text-white shadow-xs'
                          : 'text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
                      }`}
                    >
                      {t('ops:catalog_comp.tab_url_path')}
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-3 py-1">
                    {shotSourceTab === 'file' ? (
                      <>
                        <div
                          onClick={() => shotFileInputRef.current?.click()}
                          onDragEnter={handleShotDragOver}
                          onDragOver={handleShotDragOver}
                          onDragLeave={handleShotDragLeave}
                          onDrop={handleShotDrop}
                          className={`border-2 border-dashed rounded-xl py-10 px-6 flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
                            isDraggingOver
                              ? 'border-[#007b8b] dark:border-[#00c4de] bg-[#007b8b]/10 dark:bg-[#00c4de]/10 scale-[1.01]'
                              : 'border-gray-300 dark:border-white/20 hover:border-[#007b8b] dark:hover:border-[#00c4de] bg-white dark:bg-white/[0.02] hover:bg-[#007b8b]/5 dark:hover:bg-[#00c4de]/5'
                          }`}
                        >
                          <span className="text-sm font-bold text-gray-800 dark:text-gray-200">
                            {isDraggingOver
                              ? t('ops:catalog_comp.dropzone_drop_here')
                              : t('ops:catalog_comp.dropzone_drag_or_click')}
                          </span>
                          <span className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                            {t('ops:catalog_comp.dropzone_formats_hint', { max: remainingSlots })}
                          </span>
                        </div>

                        {stagedItems.some((item) => item.sourceType === 'file') && (
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-[11px] font-semibold text-gray-600 dark:text-gray-400">
                              <span>
                                {t('ops:catalog_comp.selected_files_count', {
                                  count: stagedItems.filter((item) => item.sourceType === 'file').length,
                                })}
                              </span>
                              <button
                                type="button"
                                onClick={handleClearAddModalState}
                                className="text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                              >
                                {t('ops:catalog_comp.btn_remove_all')}
                              </button>
                            </div>
                            <div className="max-h-40 overflow-y-auto divide-y divide-gray-100 dark:divide-white/10 rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50/50 dark:bg-black/20">
                              {stagedItems
                                .filter((item) => item.sourceType === 'file')
                                .map((item) => (
                                  <div
                                    key={item.id}
                                    className="flex items-center justify-between px-3 py-2 gap-3"
                                  >
                                    <span className="truncate text-xs text-gray-800 dark:text-gray-200">
                                      {item.label}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveStagedItem(item.id)}
                                      className="p-1 rounded text-gray-400 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer shrink-0"
                                      aria-label={t('ops:catalog_comp.aria_remove_file')}
                                    >
                                      <X size={14} weight="bold" />
                                    </button>
                                  </div>
                                ))}
                            </div>
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="space-y-2.5">
                        <div className="space-y-2 max-h-60 overflow-y-auto pr-0.5">
                          {urlInputs.map((val, idx) => (
                            <div key={idx} className="flex items-center gap-2">
                              <input
                                type="url"
                                value={val}
                                onChange={(e) => {
                                  const nextVal = e.target.value
                                  setUrlInputs((prev) =>
                                    prev.map((item, i) => (i === idx ? nextVal : item))
                                  )
                                }}
                                placeholder="https://..."
                                className="flex-1 px-3 py-2.5 bg-white dark:bg-black/30 border border-gray-300 dark:border-white/15 rounded-xl text-xs text-gray-900 dark:text-white outline-none focus:border-[#007b8b] dark:focus:border-[#00c4de] transition-colors"
                              />
                              {urlInputs.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setUrlInputs((prev) => prev.filter((_, i) => i !== idx))
                                  }
                                  className="p-2 rounded-xl border border-gray-200 dark:border-white/15 text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors cursor-pointer"
                                  aria-label={t('ops:catalog_comp.aria_remove_url')}
                                >
                                  <X size={14} weight="bold" />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>

                        <button
                          type="button"
                          disabled={
                            stagedItems.filter((i) => i.sourceType === 'file').length +
                              urlInputs.length >=
                            remainingSlots
                          }
                          onClick={() => setUrlInputs((prev) => [...prev, ''])}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-white dark:bg-white/5 hover:bg-gray-50 dark:hover:bg-white/10 text-xs font-semibold text-[#007b8b] dark:text-[#00c4de] transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <Plus size={14} weight="bold" />
                          <span>{t('ops:catalog_comp.btn_add_url')}</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-gray-100 dark:border-white/10">
                    <button
                      type="button"
                      onClick={handleCloseAddShot}
                      className="px-4 py-2 rounded-xl bg-gray-100 dark:bg-white/10 hover:bg-gray-200 dark:hover:bg-white/15 text-gray-700 dark:text-gray-300 font-semibold cursor-pointer transition-colors"
                    >
                      {t('ops:catalog_comp.btn_cancel')}
                    </button>
                    <button
                      type="button"
                      disabled={
                        !stagedItems.some((i) => i.sourceType === 'file') &&
                        !urlInputs.some((u) => u.trim().length > 0)
                      }
                      onClick={handleNextStep}
                      className="px-5 py-2 rounded-xl bg-[#007b8b] hover:bg-[#00606d] text-white font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      {t('ops:catalog_comp.btn_next')}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-5 flex-1 overflow-y-auto py-1">
                    {/* Left: loaded image thumbnails */}
                    <div className="md:col-span-7 space-y-2">
                      <div className="text-[11px] font-semibold text-gray-600 dark:text-gray-400">
                        {t('ops:catalog_comp.click_image_to_configure')}
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
                        {stagedItems.map((item) => {
                          const isSelected = activeStagedItem?.id === item.id
                          return (
                            <div
                              key={item.id}
                              onClick={() => setActiveStagedId(item.id)}
                              className={`relative rounded-xl border overflow-hidden cursor-pointer bg-white dark:bg-black/30 transition-all ${
                                isSelected
                                  ? 'border-[#007b8b] ring-2 ring-[#007b8b]/20 dark:border-[#00c4de] dark:ring-[#00c4de]/25'
                                  : 'border-gray-200 dark:border-white/10 hover:border-gray-300 dark:hover:border-white/25'
                              }`}
                            >
                              <div className="relative h-24 bg-gray-50 dark:bg-white/[0.03] flex items-center justify-center p-1.5">
                                {item.loadError ? (
                                  <span className="text-[11px] text-red-500 text-center px-2">
                                    {t('ops:catalog_comp.err_load_image_failed')}
                                  </span>
                                ) : (
                                  <img
                                    src={item.previewUrl}
                                    alt={item.label}
                                    onError={() => updateStagedItem(item.id, { loadError: true })}
                                    className="w-full h-full object-contain rounded"
                                  />
                                )}
                                <div className="absolute top-1.5 left-1.5 pointer-events-none">
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold text-white ${
                                      item.role === 'ANCHOR' ? 'bg-blue-600' : 'bg-purple-600'
                                    }`}
                                  >
                                    {item.role === 'ANCHOR'
                                      ? t('ops:catalog_comp.role_anchor')
                                      : t('ops:catalog_comp.role_medoid')}
                                  </span>
                                </div>
                                {item.isPinned && (
                                  <div className="absolute bottom-1.5 left-1.5 pointer-events-none">
                                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500 text-white">
                                      {t('ops:catalog_comp.badge_pinned')}
                                    </span>
                                  </div>
                                )}
                                {!isShotSubmitting && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      handleRemoveStagedItem(item.id)
                                    }}
                                    className="absolute top-1 right-1 p-0.5 rounded-full bg-black/60 hover:bg-black/80 text-white transition-colors cursor-pointer"
                                    aria-label={t('ops:catalog_comp.aria_remove_image')}
                                  >
                                    <X size={11} weight="bold" />
                                  </button>
                                )}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>

                    {/* Right: settings for selected image */}
                    <div className="md:col-span-5 flex flex-col gap-3">
                      {activeStagedItem && (
                        <>
                          <div className="rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-black/30 h-40 flex items-center justify-center p-2 overflow-hidden">
                            {activeStagedItem.loadError ? (
                              <span className="text-xs text-red-500">
                                {t('ops:catalog_comp.err_load_image_failed')}
                              </span>
                            ) : (
                              <img
                                src={activeStagedItem.previewUrl}
                                alt={activeStagedItem.label}
                                className="max-h-36 w-auto max-w-full object-contain rounded"
                              />
                            )}
                          </div>

                          <div className="space-y-1.5">
                            <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 block">
                              {t('ops:catalog_comp.role_classification_label')}
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                disabled={isShotSubmitting}
                                onClick={() =>
                                  updateStagedItem(activeStagedItem.id, { role: 'MEDOID' })
                                }
                                className={`py-2.5 px-3 rounded-xl border text-center transition-all cursor-pointer disabled:opacity-50 ${
                                  activeStagedItem.role === 'MEDOID'
                                    ? 'border-[#007b8b] bg-[#007b8b]/10 text-[#007b8b] dark:border-[#00c4de] dark:bg-[#00c4de]/15 dark:text-[#00c4de] font-bold shadow-2xs'
                                    : 'border-gray-200 dark:border-white/10 bg-white dark:bg-black/20 text-gray-700 dark:text-gray-300 hover:border-gray-300'
                                }`}
                              >
                                <div className="text-xs">{t('ops:catalog_comp.role_medoid')}</div>
                              </button>

                              <button
                                type="button"
                                disabled={isShotSubmitting}
                                onClick={() =>
                                  updateStagedItem(activeStagedItem.id, { role: 'ANCHOR' })
                                }
                                className={`py-2.5 px-3 rounded-xl border text-center transition-all cursor-pointer disabled:opacity-50 ${
                                  activeStagedItem.role === 'ANCHOR'
                                    ? 'border-[#007b8b] bg-[#007b8b]/10 text-[#007b8b] dark:border-[#00c4de] dark:bg-[#00c4de]/15 dark:text-[#00c4de] font-bold shadow-2xs'
                                    : 'border-gray-200 dark:border-white/10 bg-white dark:bg-black/20 text-gray-700 dark:text-gray-300 hover:border-gray-300'
                                }`}
                              >
                                <div className="text-xs">{t('ops:catalog_comp.role_anchor')}</div>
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
                              disabled={isShotSubmitting}
                              checked={activeStagedItem.isPinned}
                              onChange={(e) =>
                                updateStagedItem(activeStagedItem.id, {
                                  isPinned: e.target.checked,
                                })
                              }
                              className="w-4 h-4 rounded border-gray-300 text-[#007b8b] focus:ring-[#007b8b] cursor-pointer"
                            />
                            <span className="text-xs font-semibold text-gray-800 dark:text-gray-200">
                              {t('ops:catalog_comp.pin_shot_checkbox_label')}
                            </span>
                          </label>
                        </>
                      )}
                    </div>
                  </div>

                  {uploadProgress && (
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-gray-700 dark:text-gray-300">
                        <span>
                          {t('ops:catalog_comp.uploading_progress', {
                            completed: uploadProgress.completed,
                            total: uploadProgress.total,
                          })}
                        </span>
                        <span>
                          {Math.round((uploadProgress.completed / uploadProgress.total) * 100)}%
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-gray-200 dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#007b8b] dark:bg-[#00c4de] transition-all duration-200"
                          style={{
                            width: `${Math.round(
                              (uploadProgress.completed / uploadProgress.total) * 100
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2.5 pt-3 border-t border-gray-100 dark:border-white/10">
                    <button
                      type="button"
                      disabled={isShotSubmitting}
                      onClick={() => setAddStep('select')}
                      className="px-4 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-white dark:bg-white/5 hover:bg-gray-50 dark:hover:bg-white/10 text-gray-700 dark:text-gray-300 font-semibold cursor-pointer transition-colors disabled:opacity-50"
                    >
                      {t('ops:catalog_comp.btn_back')}
                    </button>

                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        disabled={isShotSubmitting}
                        onClick={handleCloseAddShot}
                        className="px-4 py-2 rounded-xl bg-gray-100 dark:bg-white/10 hover:bg-gray-200 dark:hover:bg-white/15 text-gray-700 dark:text-gray-300 font-semibold cursor-pointer transition-colors disabled:opacity-50"
                      >
                        {t('ops:catalog_comp.btn_cancel')}
                      </button>
                      <button
                        type="button"
                        disabled={isShotSubmitting || stagedItems.length === 0}
                        onClick={handleSaveStagedShots}
                        className="px-5 py-2 rounded-xl bg-[#007b8b] hover:bg-[#00606d] text-white font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5 shadow-xs transition-colors"
                      >
                        {isShotSubmitting && <CircleNotch size={14} className="animate-spin" />}
                        <span>
                          {stagedItems.length > 1
                            ? t('ops:catalog_comp.btn_save_n_images', { count: stagedItems.length })
                            : t('ops:catalog_comp.btn_save_image')}
                        </span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Support shots grid */}
      <FullScreenDropzone
        enabled={isAdmin && isAddShotOpen && !isShotSubmitting}
        onDropFiles={(files) => {
          if (addStep === 'select' && shotSourceTab === 'url') {
            setShotSourceTab('file')
          }
          processShotFiles(files)
        }}
      />
      <div className="relative">
        {isLoadingShots ? (
          <div className="flex items-center justify-center py-8 gap-2 text-gray-500 text-xs">
            <CircleNotch size={16} className="animate-spin text-[#007b8b]" />
            <span>{t('ops:catalog_comp.loading_shots')}</span>
          </div>
        ) : supportShots.length === 0 && !isAdmin ? (
          <div className="py-6 px-4 rounded-xl border border-dashed border-gray-200 dark:border-white/10 text-center text-gray-400 dark:text-gray-500 text-xs">
            {t('ops:catalog_comp.no_shots_saved')}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 py-1 select-none">
            {supportShots.map((shot, idx) => {
              const isSelected = selectedShotIds.includes(shot.id)
              return (
                <div
                  key={shot.id || idx}
                  onClick={() => {
                    if (isAdmin) toggleSelectShot(shot.id)
                  }}
                  className={`group relative w-full rounded-xl border bg-white dark:bg-black/30 overflow-hidden flex flex-col justify-between shadow-2xs transition-all ${
                    isAdmin ? 'cursor-pointer' : ''
                  } ${
                    isSelected
                      ? 'border-[#007b8b] ring-2 ring-[#007b8b]/20 dark:border-[#00c4de] dark:ring-[#00c4de]/25'
                      : 'border-gray-200 dark:border-white/10 hover:shadow-md hover:border-gray-300 dark:hover:border-white/25'
                  }`}
                >
                  <div className="relative w-full h-28 bg-gray-50 dark:bg-white/[0.03] overflow-hidden flex items-center justify-center p-1.5">
                    <img
                      src={shot.imageUrl}
                      alt={t('ops:catalog_comp.support_shot_alt')}
                      className="w-full h-full object-contain transition-transform duration-200 group-hover:scale-105"
                      onError={(e) => {
                        ;(e.target as HTMLElement).style.display = 'none'
                      }}
                    />

                    <div className="absolute top-1.5 left-1.5 flex items-center gap-1 pointer-events-none">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold text-white shadow-2xs ${
                          shot.role === 'ANCHOR' ? 'bg-blue-600' : 'bg-purple-600'
                        }`}
                      >
                        {shot.role === 'ANCHOR'
                          ? t('ops:catalog_comp.role_anchor')
                          : t('ops:catalog_comp.role_medoid')}
                      </span>
                      {shot.isPinned && (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500 text-white shadow-2xs">
                          {t('ops:catalog_comp.badge_pinned')}
                        </span>
                      )}
                    </div>

                    {isAdmin && isSelected && (
                      <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-md flex items-center justify-center bg-[#007b8b] dark:bg-[#00c4de] text-white shadow-xs pointer-events-none">
                        <Check size={12} weight="bold" />
                      </div>
                    )}
                  </div>

                  {(shot.sharpness !== null && shot.sharpness !== undefined) || isAdmin ? (
                    <div className="p-2 border-t border-gray-100 dark:border-white/5 flex items-center justify-between gap-2 bg-gray-50/50 dark:bg-white/[0.02]">
                      {shot.sharpness !== null && shot.sharpness !== undefined ? (
                        <span className="text-[10px] text-gray-500 dark:text-gray-400 truncate">
                          {t('ops:catalog_comp.sharpness_percent', {
                            value: Math.round(shot.sharpness),
                          })}
                        </span>
                      ) : (
                        <span />
                      )}

                      {isAdmin && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleTogglePin(shot)
                          }}
                          className={`p-1 rounded transition-colors cursor-pointer shrink-0 ${
                            shot.isPinned
                              ? 'text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                              : 'text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/10'
                          }`}
                          title={
                            shot.isPinned
                              ? t('ops:catalog_comp.tooltip_unpin_shot')
                              : t('ops:catalog_comp.tooltip_pin_shot')
                          }
                        >
                          <PushPin size={13} weight={shot.isPinned ? 'fill' : 'bold'} />
                        </button>
                      )}
                    </div>
                  ) : null}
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
                <span className="text-[11px] font-bold">{t('ops:catalog_comp.btn_add_image')}</span>
                <span className="text-[9px] text-gray-400 dark:text-gray-500">
                  {t('ops:catalog_comp.max_16_images_hint')}
                </span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
