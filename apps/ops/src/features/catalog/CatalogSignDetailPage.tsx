import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { CircleNotch, X } from '@phosphor-icons/react'
import { ModalPortal } from '@/components/common/ModalPortal'
import { useToast } from '@/context/ToastContext'
import { useAuth } from '@/features/auth/AuthContext'
import CustomSelect from '@/components/common/CustomSelect'
import type { CatalogCategory, CatalogEntry } from '@/data/catalogData'
import {
  catalogService,
  type CatalogSignTypeItem,
  type SignCategoryItem,
  type VehicleType,
} from '@/api/services/catalog.service'
import { resolveImageUrl, normalizeSignCodeCase } from '@/features/map/utils/signUrlHelpers'
import { TrafficSignGraphic } from './components/TrafficSignGraphic'
import { CatalogSupportShotsSection } from './components/CatalogSupportShotsSection'
import {
  CATALOG_RETURN_STORAGE_KEY,
  CATEGORY_OPTIONS,
  VEHICLE_OPTIONS,
  extractNumericSignId,
  getPrefixForCatalogCategory,
  mapBackendSignTypeToEntry,
  resolveCategoryId,
  splitSignCode,
  upsertCatalogCacheEntry,
} from './catalogUtils'

function getSavedReturnUrl(stateBackTo?: string): string {
  if (stateBackTo) return stateBackTo
  try {
    return sessionStorage.getItem(CATALOG_RETURN_STORAGE_KEY) || '/catalog'
  } catch {
    return '/catalog'
  }
}

/**
 * Full-page view and editor for a single traffic sign catalog record.
 */
export default function CatalogSignDetailPage() {
  const { signId } = useParams<{ signId: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'
  const toast = useToast()

  const backUrl = getSavedReturnUrl((location.state as { backTo?: string } | null)?.backTo)

  const [sign, setSign] = useState<CatalogEntry | null>(null)
  const [categories, setCategories] = useState<SignCategoryItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [codePrefix, setCodePrefix] = useState('P.')
  const [codeNumber, setCodeNumber] = useState('')
  const [newNameVi, setNewNameVi] = useState('')
  const [newNameEn, setNewNameEn] = useState('')
  const [newCategory, setNewCategory] = useState<CatalogCategory>('prohibitory')
  const [allowedVehicles, setAllowedVehicles] = useState<VehicleType[]>([])
  const [editStatus, setEditStatus] = useState<'Active' | 'Inactive'>('Active')

  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imageUrl, setImageUrl] = useState('')
  const [imagePreview, setImagePreview] = useState('')
  const [showUrlInput, setShowUrlInput] = useState(false)
  const [imageError, setImageError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const objectUrlRef = useRef<string | null>(null)

  const fetchSignDetail = useCallback(async () => {
    if (!signId) {
      setLoadError('Không tìm thấy mã biển báo')
      setIsLoading(false)
      return
    }

    setIsLoading(true)
    setLoadError(null)
    try {
      const parsedId = extractNumericSignId(signId)
      const [catsRes, rawSign] = await Promise.all([
        catalogService.getCategories(),
        !Number.isNaN(parsedId)
          ? catalogService.getSignTypeById(parsedId)
          : catalogService.getAllSignTypes({ search: signId }).then((res) => {
              const target = normalizeSignCodeCase(signId)
              const found = res.items.find((item) => normalizeSignCodeCase(item.signCode) === target)
              if (!found) {
                throw new Error('Không tìm thấy biển báo trong danh mục')
              }
              return found
            }),
      ])

      setCategories(catsRes || [])
      setSign(mapBackendSignTypeToEntry(rawSign))
    } catch (err: any) {
      console.error('[CatalogSignDetailPage] Failed to load sign detail:', err)
      setLoadError(err?.response?.data?.message || err?.message || 'Không thể tải thông tin biển báo')
      setSign(null)
    } finally {
      setIsLoading(false)
    }
  }, [signId])

  useEffect(() => {
    fetchSignDetail()
  }, [fetchSignDetail])

  useEffect(() => {
    if (!isDeleteModalOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isDeleting) {
        setIsDeleteModalOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isDeleteModalOpen, isDeleting])

  const handleConfirmDelete = async () => {
    if (!sign || Number.isNaN(numericId)) return
    setIsDeleting(true)
    try {
      await catalogService.deleteSignType(numericId)
      upsertCatalogCacheEntry({ ...sign, status: 'Inactive' })
      toast.success(`Đã xóa biển báo ${sign.code} thành công`)
      setIsDeleteModalOpen(false)
      navigate('/catalog', { replace: true })
    } catch (err: any) {
      toast.error(err?.message || 'Không thể xóa biển báo')
    } finally {
      setIsDeleting(false)
    }
  }

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current)
      }
    }
  }, [])

  const numericId = useMemo(() => extractNumericSignId(sign?.id), [sign?.id])

  const initialAllowedVehicles = useMemo<VehicleType[]>(() => {
    if (Array.isArray(sign?.allowedVehicles) && sign.allowedVehicles.length > 0) {
      return [...sign.allowedVehicles]
    }
    return VEHICLE_OPTIONS.map((v) => v.value)
  }, [sign])

  const initialImg = useMemo(() => {
    if (!sign) return ''
    return resolveImageUrl(sign.representativeImageKey || sign.imageUrl, sign.code)
  }, [sign])

  const syncFormWithSign = useCallback(
    (targetSign: CatalogEntry) => {
      const { prefix, number } = splitSignCode(targetSign.code)
      setCodePrefix(prefix)
      setCodeNumber(number)
      setNewNameVi(targetSign.nameVi || targetSign.name || '')
      setNewNameEn(targetSign.nameEn || '')
      setNewCategory((targetSign.category as CatalogCategory) || 'prohibitory')
      setAllowedVehicles(initialAllowedVehicles)
      setEditStatus(targetSign.status === 'Active' ? 'Active' : 'Inactive')

      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current)
        objectUrlRef.current = null
      }
      setImageFile(null)
      setImageUrl('')
      setShowUrlInput(false)
      setImageError('')
      setImagePreview(resolveImageUrl(targetSign.representativeImageKey || targetSign.imageUrl, targetSign.code))
      if (fileInputRef.current) fileInputRef.current.value = ''
    },
    [initialAllowedVehicles]
  )

  useEffect(() => {
    if (!sign) return
    syncFormWithSign(sign)
  }, [sign, syncFormWithSign])

  const sanitizedNumber = codeNumber.trim().replace(/^[A-Za-z]+\./, '')
  const rawFullCode = `${codePrefix}${sanitizedNumber}`
  const cleanCode = normalizeSignCodeCase(rawFullCode)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      if (file.size > 20 * 1024 * 1024) {
        toast.error('Dung lượng tệp vượt quá giới hạn tối đa 20MB')
        return
      }
      setImageFile(file)
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current)
      }
      const newUrl = URL.createObjectURL(file)
      objectUrlRef.current = newUrl
      setImagePreview(newUrl)
      setImageUrl('')
      setImageError('')
    }
  }

  const handleUrlChange = (val: string) => {
    setImageUrl(val)
    setImagePreview(val.trim())
    if (val.trim()) setImageError('')
  }

  const handleClearImage = () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current)
      objectUrlRef.current = null
    }
    setImageFile(null)
    setImageUrl('')
    if (sign) {
      setImagePreview(resolveImageUrl(sign.representativeImageKey || sign.imageUrl, sign.code))
    } else {
      setImagePreview('')
    }
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const isDirty = useMemo(() => {
    if (!sign) return false

    const initialCode = normalizeSignCodeCase(sign.code || '')
    if (cleanCode !== initialCode) return true

    const initialNameVi = (sign.nameVi || sign.name || '').trim()
    if (newNameVi.trim() !== initialNameVi) return true

    const initialNameEn = (sign.nameEn || '').trim()
    if (newNameEn.trim() !== initialNameEn) return true

    const initialCat = (sign.category as CatalogCategory) || 'prohibitory'
    if (newCategory !== initialCat) return true

    const initialStatus = sign.status === 'Active' ? 'Active' : 'Inactive'
    if (editStatus !== initialStatus) return true

    if (imageFile !== null) return true
    if (imageUrl.trim() !== '' && imageUrl.trim() !== (sign.representativeImageKey || sign.imageUrl || '').trim()) {
      return true
    }

    const sortedCurrent = [...allowedVehicles].sort()
    const sortedInitial = [...initialAllowedVehicles].sort()
    if (
      sortedCurrent.length !== sortedInitial.length ||
      !sortedCurrent.every((v, i) => v === sortedInitial[i])
    ) {
      return true
    }

    return false
  }, [
    sign,
    cleanCode,
    newNameVi,
    newNameEn,
    newCategory,
    editStatus,
    imageFile,
    imageUrl,
    allowedVehicles,
    initialAllowedVehicles,
  ])

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!sign) return

    if (!codeNumber.trim()) {
      toast.error('Vui lòng nhập số hiệu biển')
      return
    }
    if (!newNameVi.trim()) {
      toast.error('Vui lòng điền tên tiếng Việt')
      return
    }
    if (allowedVehicles.length === 0) {
      toast.error('Vui lòng chọn ít nhất một loại phương tiện áp dụng')
      return
    }

    setIsSubmitting(true)
    try {
      let updatedSignBackend: CatalogSignTypeItem | undefined
      const categoryId =
        newCategory !== sign.category
          ? resolveCategoryId(newCategory, categories)
          : sign.categoryId || resolveCategoryId(newCategory, categories)
      const isCodeChanged = cleanCode !== normalizeSignCodeCase(sign.code || '')

      if (!Number.isNaN(numericId)) {
        if (imageFile) {
          const formData = new FormData()
          if (isCodeChanged) {
            formData.append('signCode', cleanCode)
          }
          formData.append('nameVi', newNameVi.trim())
          formData.append('nameEn', newNameEn.trim())
          formData.append('categoryId', String(categoryId))
          formData.append('shape', sign.shape || 'Circle')
          formData.append('colorScheme', sign.color || 'Red-White')
          formData.append('isActive', String(editStatus === 'Active'))
          formData.append('allowedVehicles', JSON.stringify(allowedVehicles))
          if (sign.descriptionVi || sign.description) {
            formData.append('description', (sign.descriptionVi || sign.description || '').trim())
          }
          if (sign.aiPrompt) {
            formData.append('aiLabelPrompt', sign.aiPrompt.trim())
          }
          if (sign.osmMapping) {
            formData.append('osmMapping', sign.osmMapping.trim())
          }
          formData.append('file', imageFile)

          updatedSignBackend = await catalogService.updateSignType(numericId, formData)
        } else {
          const updatePayload: any = {
            nameVi: newNameVi.trim(),
            nameEn: newNameEn.trim(),
            categoryId,
            shape: sign.shape || 'Circle',
            colorScheme: sign.color || 'Red-White',
            isActive: editStatus === 'Active',
            allowedVehicles,
            description: sign.descriptionVi || sign.description,
            aiLabelPrompt: sign.aiPrompt,
            osmMapping: sign.osmMapping,
            representativeImageKey: imageUrl.trim() || undefined,
          }
          if (isCodeChanged) {
            updatePayload.signCode = cleanCode
          }
          updatedSignBackend = await catalogService.updateSignType(numericId, updatePayload)
        }
      }

      const updatedEntry: CatalogEntry = updatedSignBackend
        ? mapBackendSignTypeToEntry(updatedSignBackend)
        : {
            ...sign,
            code: cleanCode,
            name: newNameVi.trim() || newNameEn.trim(),
            nameVi: newNameVi.trim() || cleanCode,
            nameEn: newNameEn.trim() || newNameVi.trim(),
            category: newCategory,
            categoryId,
            status: editStatus,
            allowedVehicles,
            imageUrl: (imageUrl.trim() ? imageUrl.trim() : undefined) || imagePreview || sign.imageUrl,
            representativeImageKey: (imageUrl.trim() ? imageUrl.trim() : undefined) || imagePreview || sign.imageUrl,
          }

      setSign(updatedEntry)
      upsertCatalogCacheEntry(updatedEntry)
      toast.success('Đã cập nhật thông tin biển báo thành công')
    } catch (err: any) {
      console.error('Failed to update traffic sign:', err)
      toast.error(err?.response?.data?.message || err?.message || 'Không thể cập nhật thông tin biển báo')
    } finally {
      setIsSubmitting(false)
    }
  }

  const isSignActive = sign ? sign.status === 'Active' : editStatus === 'Active'

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto w-full text-left">
      <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl shadow-xs overflow-hidden text-xs text-gray-800 dark:text-gray-200 text-left">
        <div className="px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 dark:border-white/10">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => navigate(backUrl)}
              className="px-2.5 py-1 rounded-lg border border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 text-xs font-bold text-gray-700 dark:text-gray-300 transition-colors cursor-pointer"
            >
              ← Quay lại
            </button>

            <h1 className="text-base sm:text-lg font-extrabold text-gray-900 dark:text-white truncate">
              Chi tiết biển báo
            </h1>

            {sign && (
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border shrink-0 ${
                  isSignActive
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20'
                    : 'bg-gray-100 text-gray-600 dark:bg-white/5 dark:text-gray-400 border-gray-200 dark:border-white/10'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${isSignActive ? 'bg-emerald-500' : 'bg-gray-400'}`} />
                {isSignActive ? 'Đang hoạt động' : 'Không hoạt động'}
              </span>
            )}
          </div>

          {isAdmin && !isLoading && !loadError && sign && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isSubmitting || isDeleting}
                onClick={() => setIsDeleteModalOpen(true)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/50 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer disabled:opacity-50"
              >
                Xóa vĩnh viễn
              </button>
              {isDirty && (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => syncFormWithSign(sign)}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-gray-700 dark:text-gray-300 bg-gray-100 hover:bg-gray-200 dark:bg-white/10 dark:hover:bg-white/15 transition-colors cursor-pointer disabled:opacity-50"
                >
                  Hủy thay đổi
                </button>
              )}
              <button
                type="submit"
                form="catalog-sign-form"
                disabled={!isDirty || isSubmitting || !codeNumber.trim() || !newNameVi.trim() || allowedVehicles.length === 0}
                className="px-4 py-1.5 rounded-lg text-xs font-bold bg-[#007b8b] hover:bg-[#00606d] text-white flex items-center justify-center min-w-[104px] shadow-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? <CircleNotch size={14} className="animate-spin" /> : 'Lưu thay đổi'}
              </button>
            </div>
          )}
        </div>

        {isLoading ? (
          <div className="py-16 px-6 text-center space-y-3">
            <CircleNotch size={28} className="animate-spin text-[#007b8b] dark:text-[#00c4de] mx-auto" />
            <p className="text-xs text-neutral-500 font-medium">Đang tải thông tin biển báo...</p>
          </div>
        ) : loadError || !sign ? (
          <div className="py-12 px-6 text-center space-y-3">
            <h3 className="text-base font-extrabold text-gray-900 dark:text-white">
              Không thể tải thông tin biển báo
            </h3>
            <p className="text-xs text-gray-600 dark:text-gray-400 max-w-md mx-auto">
              {loadError || 'Biển báo không tồn tại trong danh mục.'}
            </p>
            <div className="flex items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => navigate(backUrl)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-white/10 border border-gray-200 dark:border-white/15 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-white/15 cursor-pointer"
              >
                Quay lại danh mục
              </button>
              <button
                type="button"
                onClick={fetchSignDetail}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-[#007b8b] hover:bg-[#00606d] text-white cursor-pointer"
              >
                Thử lại
              </button>
            </div>
          </div>
        ) : (
          <>
            <form id="catalog-sign-form" onSubmit={handleUpdate} className="p-5 sm:p-6 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                <div className="md:col-span-4 flex flex-col gap-3">
                  <div className="text-[11px] font-bold text-gray-700 dark:text-gray-300">
                    Ảnh đại diện biển báo <span className="text-red-500">*</span>
                  </div>

                  <div className="relative aspect-square max-h-[240px] w-full rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50/50 dark:bg-black/30 overflow-hidden flex items-center justify-center">
                    {imageFile ? (
                      <img
                        src={imagePreview}
                        alt="Ảnh mới tải lên"
                        className="w-full h-full object-contain p-3"
                      />
                    ) : imageUrl.trim() ? (
                      <img
                        src={imageUrl.trim()}
                        alt="Ảnh từ URL"
                        className="w-full h-full object-contain p-3"
                        onError={() => setImageError('Không thể tải ảnh từ URL đã nhập')}
                      />
                    ) : (
                      <TrafficSignGraphic
                        sign={{
                          code: sign.code,
                          nameVi: sign.nameVi || sign.name,
                          name: sign.nameEn,
                          imageUrl: initialImg,
                          shape: sign.shape,
                          color: sign.color,
                        }}
                        className="w-full h-full object-contain p-3"
                      />
                    )}

                    {imageFile && (
                      <div className="absolute top-2 left-2 pointer-events-none">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-600 text-white shadow-xs">
                          Ảnh mới tải lên
                        </span>
                      </div>
                    )}
                  </div>

                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleFileChange}
                      accept=".svg,.png,image/svg+xml,image/png,image/jpeg,image/webp"
                      className="hidden"
                    />

                    {isAdmin && (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="flex-1 px-3 py-1.5 rounded-lg border border-gray-300 dark:border-white/15 bg-white dark:bg-black/30 hover:bg-gray-100 dark:hover:bg-white/5 text-[11px] font-semibold text-gray-800 dark:text-gray-200 transition-colors cursor-pointer text-center shadow-2xs"
                          >
                            {imageFile || imageUrl ? 'Đổi ảnh khác' : 'Tải ảnh từ máy'}
                          </button>

                          {(imageFile || imageUrl) && (
                            <button
                              type="button"
                              onClick={handleClearImage}
                              className="px-3 py-1.5 rounded-lg border border-red-300 dark:border-red-800/60 bg-red-50 dark:bg-red-950/30 hover:bg-red-100/90 dark:hover:bg-red-900/40 hover:border-red-400 text-[11px] font-semibold text-red-600 dark:text-red-400 transition-colors cursor-pointer text-center shrink-0 shadow-2xs"
                            >
                              Dùng lại ảnh gốc
                            </button>
                          )}
                        </div>

                        <div className="flex items-center justify-between">
                          <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-normal">
                            Hỗ trợ định dạng SVG hoặc PNG, tối đa 20MB
                          </p>
                          <button
                            type="button"
                            onClick={() => setShowUrlInput((prev) => !prev)}
                            className="text-[11px] text-[#007b8b] dark:text-[#00c4de] hover:underline cursor-pointer shrink-0 ml-1"
                          >
                            {showUrlInput ? 'Ẩn URL' : 'Dùng URL'}
                          </button>
                        </div>

                        {showUrlInput && (
                          <input
                            type="url"
                            placeholder="https://s3.signmap.site/stm-catalog-images/representative/..."
                            value={imageUrl}
                            onChange={(e) => handleUrlChange(e.target.value)}
                            className="w-full px-3 py-1.5 bg-white dark:bg-black/30 border border-gray-200 dark:border-white/10 rounded-lg text-xs text-gray-900 dark:text-white outline-none focus:border-[#007b8b]"
                          />
                        )}

                        {imageError && (
                          <p className="text-xs text-red-500 font-semibold mt-1">{imageError}</p>
                        )}
                      </div>
                    )}
                </div>

                <div className="md:col-span-8 flex flex-col gap-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 block">
                        Nhóm biển <span className="text-red-500">*</span>
                      </label>
                      {isAdmin ? (
                        <CustomSelect
                          value={newCategory}
                          onChange={(val) => {
                            const nextCat = val as CatalogCategory
                            setNewCategory(nextCat)
                            setCodePrefix(getPrefixForCatalogCategory(nextCat))
                          }}
                          className="w-full"
                          buttonClassName="w-full text-xs font-semibold"
                          options={CATEGORY_OPTIONS}
                        />
                      ) : (
                        <input
                          type="text"
                          readOnly
                          value={CATEGORY_OPTIONS.find((c) => c.value === newCategory)?.label || newCategory}
                          className="w-full px-2.5 py-2 bg-gray-100 dark:bg-white/5 border border-gray-300 dark:border-white/15 rounded-lg text-xs font-semibold text-gray-700 dark:text-gray-300"
                        />
                      )}
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 block">
                        Mã biển <span className="text-red-500">*</span>
                      </label>

                      <div className="flex items-center gap-2">
                        <div className="relative shrink-0">
                          <input
                            type="text"
                            readOnly
                            tabIndex={-1}
                            value={codePrefix}
                            title="Tiền tố tự động gán theo nhóm biển"
                            className="w-16 sm:w-20 px-2.5 py-2 rounded-lg border text-center font-mono font-bold text-xs select-none outline-none transition-colors cursor-not-allowed border-gray-300 dark:border-white/15 bg-gray-100 dark:bg-white/5 text-gray-700 dark:text-gray-300"
                          />
                        </div>

                        <div className="flex-1">
                          <input
                            type="text"
                            required
                            disabled={!isAdmin}
                            value={codeNumber}
                            onChange={(e) => setCodeNumber(e.target.value)}
                            placeholder="127a hoặc 130"
                            className="w-full px-3 py-2 rounded-lg border bg-white dark:bg-black/50 text-gray-900 dark:text-white font-mono text-xs placeholder:text-gray-400 outline-none transition-colors border-gray-300 dark:border-white/15 focus:border-[#007b8b] dark:focus:border-[#00c4de] focus:ring-1 focus:ring-[#007b8b]/20 disabled:opacity-60"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 block">
                      Tên tiếng Việt <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      disabled={!isAdmin}
                      value={newNameVi}
                      onChange={(e) => setNewNameVi(e.target.value)}
                      placeholder="Cấm dừng xe và đỗ xe"
                      className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/15 bg-white dark:bg-black/50 text-gray-900 dark:text-white text-xs placeholder:text-gray-400 outline-none focus:border-[#007b8b] dark:focus:border-[#00c4de] focus:ring-1 focus:ring-[#007b8b]/20 disabled:opacity-60"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 block">
                      Tên tiếng Anh
                    </label>
                    <input
                      type="text"
                      disabled={!isAdmin}
                      value={newNameEn}
                      onChange={(e) => setNewNameEn(e.target.value)}
                      placeholder="No Stopping and Parking"
                      className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/15 bg-white dark:bg-black/50 text-gray-900 dark:text-white text-xs placeholder:text-gray-400 outline-none focus:border-[#007b8b] dark:focus:border-[#00c4de] focus:ring-1 focus:ring-[#007b8b]/20 disabled:opacity-60"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 block">
                        Phương tiện áp dụng <span className="text-red-500">*</span>
                      </label>
                      {isAdmin && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setAllowedVehicles(VEHICLE_OPTIONS.map((v) => v.value))}
                            className="text-[10px] text-[#007b8b] dark:text-[#00c4de] hover:underline cursor-pointer font-medium"
                          >
                            Chọn tất cả
                          </button>
                          <span className="text-gray-300 dark:text-white/20">•</span>
                          <button
                            type="button"
                            onClick={() => setAllowedVehicles([])}
                            className="text-[10px] text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 hover:underline cursor-pointer font-medium"
                          >
                            Bỏ chọn
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {VEHICLE_OPTIONS.map((v) => {
                        const selected = allowedVehicles.includes(v.value)
                        return (
                          <button
                            key={v.value}
                            type="button"
                            disabled={!isAdmin}
                            onClick={() => {
                              if (!isAdmin) return
                              if (selected) {
                                setAllowedVehicles(allowedVehicles.filter((item) => item !== v.value))
                              } else {
                                setAllowedVehicles([...allowedVehicles, v.value])
                              }
                            }}
                            className={`flex items-center justify-center px-2.5 py-2 rounded-lg border text-xs font-semibold transition-all ${
                              isAdmin ? 'cursor-pointer' : 'cursor-default'
                            } ${
                              selected
                                ? 'bg-[#007b8b]/10 border-[#007b8b] text-[#007b8b] dark:bg-[#00c4de]/15 dark:border-[#00c4de] dark:text-[#00c4de]'
                                : 'bg-white dark:bg-black/30 border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-400 hover:border-gray-300'
                            }`}
                          >
                            <span className="truncate">{v.labelVi}</span>
                          </button>
                        )
                      })}
                    </div>

                    <div className="min-h-[16px] flex items-center">
                      {allowedVehicles.length === 0 ? (
                        <p className="text-[10px] text-red-500 font-medium animate-in fade-in">
                          Vui lòng chọn ít nhất 1 loại phương tiện áp dụng
                        </p>
                      ) : (
                        <p className="text-[10px] text-gray-400 dark:text-gray-500">
                          Các loại phương tiện tuân thủ theo quy định của biển báo
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 block">
                      Trạng thái áp dụng
                    </label>
                    {isAdmin ? (
                      <div className="inline-flex p-1 rounded-xl bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10">
                        <button
                          type="button"
                          onClick={() => setEditStatus('Active')}
                          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                            editStatus === 'Active'
                              ? 'bg-white dark:bg-[#007b8b] text-emerald-700 dark:text-white shadow-2xs'
                              : 'text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
                          }`}
                        >
                          Đang hoạt động
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditStatus('Inactive')}
                          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                            editStatus === 'Inactive'
                              ? 'bg-white dark:bg-amber-600 text-amber-800 dark:text-white shadow-2xs'
                              : 'text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
                          }`}
                        >
                          Không hoạt động
                        </button>
                      </div>
                    ) : (
                      <span
                        className={`inline-block px-3 py-1.5 rounded-lg text-xs font-bold border ${
                          editStatus === 'Active'
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                            : 'bg-gray-500/10 text-gray-600 dark:text-gray-400 border-gray-500/30'
                        }`}
                      >
                        {editStatus === 'Active' ? 'Đang hoạt động' : 'Không hoạt động'}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </form>

            <CatalogSupportShotsSection
              signCode={sign.code}
              numericId={numericId}
              isAdmin={isAdmin}
            />
          </>
        )}
      </div>

      {isAdmin && isDeleteModalOpen && sign && (
        <ModalPortal>
          <div
            role="dialog"
            aria-modal="true"
            onClick={() => !isDeleting && setIsDeleteModalOpen(false)}
            className="fixed inset-0 z-[2000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-[#0A171C] border border-gray-200 dark:border-white/15 rounded-2xl max-w-sm w-full shadow-2xl overflow-hidden text-left"
            >
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100 dark:border-white/10">
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                  Xác nhận xóa biển báo
                </h3>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setIsDeleteModalOpen(false)}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
                  aria-label="Đóng"
                >
                  <X size={16} weight="bold" />
                </button>
              </div>

              <div className="px-5 py-4 text-xs sm:text-sm text-gray-700 dark:text-gray-300">
                Bạn có chắc chắn muốn xóa biển báo{' '}
                <span className="font-mono font-bold text-gray-900 dark:text-white">
                  {sign.code}
                </span>{' '}
                không?
              </div>

              <div className="px-5 py-3 border-t border-gray-100 dark:border-white/10 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setIsDeleteModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={handleConfirmDelete}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isDeleting && <CircleNotch size={14} className="animate-spin" />}
                  <span>{isDeleting ? 'Đang xóa...' : 'Xóa vĩnh viễn'}</span>
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  )
}
