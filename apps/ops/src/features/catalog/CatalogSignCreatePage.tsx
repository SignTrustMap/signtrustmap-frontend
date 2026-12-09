import React, { useState, useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { CircleNotch } from '@phosphor-icons/react'
import { useToast } from '@/context/ToastContext'
import CustomSelect from '@/components/common/CustomSelect'
import { FullScreenDropzone } from '@/components/common/FullScreenDropzone'
import type { CatalogCategory } from '@/data/catalogData'
import {
  catalogService,
  type SignCategoryItem,
  type VehicleType,
} from '@/api/services/catalog.service'
import { normalizeSignCodeCase } from '@/features/map/utils/signUrlHelpers'
import {
  CATALOG_RETURN_STORAGE_KEY,
  CATEGORY_OPTIONS,
  DEFAULT_ALLOWED_VEHICLES,
  VEHICLE_OPTIONS,
  getPrefixForCatalogCategory,
  mapBackendSignTypeToEntry,
  prependCatalogCacheEntry,
  resolveCategoryId,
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
 * Full-page form for creating a new traffic sign catalog entry.
 */
export default function CatalogSignCreatePage() {
  const { t } = useTranslation('ops')
  const navigate = useNavigate()
  const location = useLocation()
  const toast = useToast()

  const backUrl = getSavedReturnUrl((location.state as { backTo?: string } | null)?.backTo)

  const [categories, setCategories] = useState<SignCategoryItem[]>([])
  const [codePrefix, setCodePrefix] = useState('P.')
  const [codeNumber, setCodeNumber] = useState('')
  const [codeError, setCodeError] = useState('')
  const [isDuplicateCode, setIsDuplicateCode] = useState(false)
  const [isCheckingApi, setIsCheckingApi] = useState(false)
  const [newNameVi, setNewNameVi] = useState('')
  const [newNameEn, setNewNameEn] = useState('')
  const [newCategory, setNewCategory] = useState<CatalogCategory>('prohibitory')
  const [allowedVehicles, setAllowedVehicles] = useState<VehicleType[]>(DEFAULT_ALLOWED_VEHICLES)

  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imageUrl, setImageUrl] = useState('')
  const [imagePreview, setImagePreview] = useState('')
  const [showUrlInput, setShowUrlInput] = useState(false)
  const [imageError, setImageError] = useState('')
  const [isDraggingFile, setIsDraggingFile] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const objectUrlRef = useRef<string | null>(null)

  useEffect(() => {
    catalogService
      .getCategories()
      .then((res) => setCategories(res || []))
      .catch(() => {})
  }, [])

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current)
      }
    }
  }, [])

  const processSelectedFile = (file?: File | null) => {
    if (!file) return
    const validTypes = ['image/svg+xml', 'image/png', 'image/jpeg', 'image/webp']
    const ext = file.name.split('.').pop()?.toLowerCase() || ''
    const validExts = ['svg', 'png', 'jpg', 'jpeg', 'webp']
    if (!validTypes.includes(file.type) && !validExts.includes(ext)) {
      setImageError(t('ops:catalog_pages.err_invalid_image_type'))
      return
    }
    if (file.size > 20 * 1024 * 1024) {
      setImageError(t('ops:catalog_pages.err_image_too_large'))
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

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    processSelectedFile(e.target.files?.[0])
  }

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    if (!isDraggingFile) setIsDraggingFile(true)
  }

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setIsDraggingFile(false)
    }
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDraggingFile(false)
    processSelectedFile(e.dataTransfer.files?.[0])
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
    setImagePreview('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const sanitizedNumber = codeNumber.trim().replace(/^[A-Za-z]+\./, '')
  const rawFullCode = `${codePrefix}${sanitizedNumber}`
  const cleanCode = normalizeSignCodeCase(rawFullCode)
  const hasInputNumber = Boolean(sanitizedNumber)

  useEffect(() => {
    if (!hasInputNumber) {
      setIsDuplicateCode(false)
      setIsCheckingApi(false)
      return
    }

    setIsCheckingApi(true)
    let isCancelled = false

    const timer = setTimeout(async () => {
      try {
        const res = await catalogService.getSignTypes({ search: cleanCode, isActive: true, size: 20 })
        if (isCancelled) return

        const isApiDuplicate = Boolean(
          res?.items?.some(
            (item) => item.isActive !== false && normalizeSignCodeCase(item.signCode) === cleanCode
          )
        )
        setIsDuplicateCode(isApiDuplicate)
      } catch (err) {
        console.error('[CatalogSignCreatePage] Duplicate check API error:', err)
      } finally {
        if (!isCancelled) {
          setIsCheckingApi(false)
        }
      }
    }, 200)

    return () => {
      isCancelled = true
      clearTimeout(timer)
    }
  }, [cleanCode, hasInputNumber])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!codeNumber.trim()) {
      setCodeError(t('ops:catalog_pages.err_missing_code_number'))
      return
    }

    if (isDuplicateCode) {
      setCodeError(t('ops:catalog_pages.err_duplicate_code', { code: cleanCode }))
      return
    }

    if (allowedVehicles.length === 0) {
      toast.error(t('ops:catalog_pages.err_missing_vehicles'))
      return
    }

    const hasImage = Boolean(imageFile || imageUrl.trim())
    if (!hasImage) {
      setImageError(t('ops:catalog_pages.err_missing_image'))
      return
    }

    setCodeError('')
    setIsSubmitting(true)
    try {
      const categoryId = resolveCategoryId(newCategory, categories)
      const nameVi = newNameVi.trim() || cleanCode
      const nameEn = newNameEn.trim() || nameVi
      const descriptionVi = t('ops:catalog_pages.default_description')
      const aiPrompt = `road traffic sign for ${cleanCode}`
      const osmMapping = `traffic_sign=VN:${cleanCode}`

      let created
      if (imageFile) {
        const formData = new FormData()
        formData.append('categoryId', String(categoryId))
        formData.append('signCode', cleanCode)
        formData.append('nameVi', nameVi)
        formData.append('nameEn', nameEn)
        formData.append('description', descriptionVi)
        formData.append('shape', 'Circle')
        formData.append('colorScheme', 'Red-White')
        formData.append('aiLabelPrompt', aiPrompt)
        formData.append('osmMapping', osmMapping)
        formData.append('allowedVehicles', JSON.stringify(allowedVehicles))
        formData.append('isActive', 'true')
        formData.append('file', imageFile)
        created = await catalogService.createSignType(formData)
      } else {
        created = await catalogService.createSignType({
          categoryId,
          signCode: cleanCode,
          nameVi,
          nameEn,
          description: descriptionVi,
          shape: 'Circle',
          colorScheme: 'Red-White',
          aiLabelPrompt: aiPrompt,
          osmMapping,
          allowedVehicles,
          representativeImageKey: imageUrl.trim(),
          isActive: true,
        } as any)
      }

      if (created) {
        prependCatalogCacheEntry(mapBackendSignTypeToEntry(created))
      }

      toast.success(t('ops:catalog_pages.toast_published'))
      const detailPath = created?.id
        ? `/catalog/${created.id}`
        : `/catalog/${encodeURIComponent(cleanCode)}`
      navigate(detailPath, { state: { backTo: backUrl } })
    } catch (err: any) {
      console.error('Failed to publish sign to server:', err)
      const errMsg = err?.response?.data?.message || err?.message || t('ops:catalog_pages.err_create_failed')
      toast.error(Array.isArray(errMsg) ? errMsg.join(', ') : String(errMsg))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto w-full text-left">
      <FullScreenDropzone
        enabled={!isSubmitting}
        onDropFiles={(files) => {
          setShowUrlInput(false)
          processSelectedFile(files?.[0])
        }}
      />
      <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl shadow-xs overflow-hidden text-xs text-gray-800 dark:text-gray-200 text-left">
        <div className="px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 dark:border-white/10">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => navigate(backUrl)}
              className="px-2.5 py-1 rounded-lg border border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 text-xs font-bold text-gray-700 dark:text-gray-300 transition-colors cursor-pointer"
            >
              ← {t('ops:catalog_pages.back')}
            </button>

            <h1 className="text-base sm:text-lg font-extrabold text-gray-900 dark:text-white truncate">
              {t('ops:catalog_pages.create_title')}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => navigate(backUrl)}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-gray-700 dark:text-gray-300 bg-gray-100 hover:bg-gray-200 dark:bg-white/10 dark:hover:bg-white/15 transition-colors cursor-pointer disabled:opacity-50"
            >
              {t('ops:catalog_pages.cancel')}
            </button>
            <button
              type="submit"
              form="create-sign-form"
              disabled={
                isSubmitting ||
                !hasInputNumber ||
                isDuplicateCode ||
                !newNameVi.trim() ||
                allowedVehicles.length === 0 ||
                (!imageFile && !imageUrl.trim())
              }
              className="px-4 py-1.5 rounded-lg text-xs font-bold bg-[#007b8b] hover:bg-[#00606d] text-white flex items-center justify-center min-w-[110px] shadow-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? <CircleNotch size={14} className="animate-spin" /> : t('ops:catalog_pages.create_submit')}
            </button>
          </div>
        </div>

        <form id="create-sign-form" onSubmit={handleSubmit} className="p-5 sm:p-6 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            <div className="md:col-span-4 flex flex-col gap-3">
              <div className="text-[11px] font-bold text-gray-700 dark:text-gray-300">
                {t('ops:catalog_pages.representative_image_label')} <span className="text-red-500">*</span>
              </div>

              <div
                onClick={() => fileInputRef.current?.click()}
                onDragEnter={handleDragOver}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`relative aspect-square max-h-[240px] w-full rounded-xl overflow-hidden flex items-center justify-center transition-all cursor-pointer ${
                  isDraggingFile
                    ? 'border-2 border-dashed border-[#007b8b] dark:border-[#00c4de] bg-[#007b8b]/5 dark:bg-[#00c4de]/10'
                    : 'border border-dashed border-gray-300 dark:border-white/15 bg-gray-50/50 dark:bg-black/30 hover:border-[#007b8b]/60 dark:hover:border-[#00c4de]/60'
                }`}
              >
                {imagePreview ? (
                  <img
                    src={imagePreview}
                    alt={t('ops:catalog_pages.representative_image_alt')}
                    className="w-full h-full object-contain p-3 pointer-events-none"
                  />
                ) : (
                  <span className="text-gray-400 dark:text-gray-500 text-[11px] text-center p-4 leading-relaxed pointer-events-none">
                    {isDraggingFile
                      ? t('ops:catalog_pages.drop_image_here')
                      : t('ops:catalog_pages.drag_drop_or_click')}
                  </span>
                )}

                {imageFile && (
                  <div className="absolute top-2 left-2 pointer-events-none">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-600 text-white shadow-xs">
                      {t('ops:catalog_pages.newly_uploaded_image')}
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

              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 px-3 py-1.5 rounded-lg border border-gray-300 dark:border-white/15 bg-white dark:bg-black/30 hover:bg-gray-100 dark:hover:bg-white/5 text-[11px] font-semibold text-gray-800 dark:text-gray-200 transition-colors cursor-pointer text-center shadow-2xs"
                  >
                    {imagePreview ? t('ops:catalog_pages.change_image') : t('ops:catalog_pages.upload_from_device')}
                  </button>

                  {imagePreview && (
                    <button
                      type="button"
                      onClick={handleClearImage}
                      className="px-3 py-1.5 rounded-lg border border-red-300 dark:border-red-800/60 bg-red-50 dark:bg-red-950/30 hover:bg-red-100/90 dark:hover:bg-red-900/40 hover:border-red-400 text-[11px] font-semibold text-red-600 dark:text-red-400 transition-colors cursor-pointer text-center shrink-0 shadow-2xs"
                    >
                      {t('ops:catalog_pages.remove_image')}
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between">
                  <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-normal">
                    {t('ops:catalog_pages.image_format_hint')}
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowUrlInput((prev) => !prev)}
                    className="text-[11px] text-[#007b8b] dark:text-[#00c4de] hover:underline cursor-pointer shrink-0 ml-1"
                  >
                    {showUrlInput ? t('ops:catalog_pages.hide_url') : t('ops:catalog_pages.use_url')}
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
            </div>

            <div className="md:col-span-8 flex flex-col gap-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 block">
                    {t('ops:catalog_pages.sign_group_label')} <span className="text-red-500">*</span>
                  </label>
                  <CustomSelect
                    value={newCategory}
                    onChange={(val) => {
                      const nextCat = val as CatalogCategory
                      setNewCategory(nextCat)
                      setCodePrefix(getPrefixForCatalogCategory(nextCat))
                    }}
                    className="w-full"
                    buttonClassName="w-full text-xs font-semibold"
                    options={CATEGORY_OPTIONS.map((c) => ({
                      value: c.value,
                      id: c.id,
                      label: t(c.labelKey),
                    }))}
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 block">
                      {t('ops:catalog_pages.sign_code_label')} <span className="text-red-500">*</span>
                    </label>
                    {isCheckingApi ? (
                      <span className="text-[10px] font-mono text-gray-400 flex items-center gap-1">
                        <CircleNotch size={11} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
                        <span>{t('ops:catalog_pages.checking_code')}</span>
                      </span>
                    ) : isDuplicateCode ? (
                      <span className="text-[10px] font-mono text-red-500 font-bold">
                        {t('ops:catalog_pages.code_already_exists')}
                      </span>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="relative shrink-0">
                      <input
                        type="text"
                        readOnly
                        tabIndex={-1}
                        value={codePrefix}
                        title={t('ops:catalog_pages.prefix_auto_title')}
                        className={`w-16 sm:w-20 px-2.5 py-2 rounded-lg border text-center font-mono font-bold text-xs select-none outline-none transition-colors cursor-not-allowed ${
                          hasInputNumber
                            ? isDuplicateCode
                              ? 'border-red-500 bg-red-50/50 dark:bg-red-950/20 text-red-600 dark:text-red-400'
                              : 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400'
                            : 'border-gray-300 dark:border-white/15 bg-gray-100 dark:bg-white/5 text-gray-700 dark:text-gray-300'
                        }`}
                      />
                    </div>

                    <div className="flex-1">
                      <input
                        type="text"
                        required
                        value={codeNumber}
                        onChange={(e) => {
                          setCodeNumber(e.target.value)
                          if (codeError) setCodeError('')
                        }}
                        placeholder={t('ops:catalog_pages.code_number_placeholder')}
                        className={`w-full px-3 py-2 rounded-lg border bg-white dark:bg-black/50 text-gray-900 dark:text-white font-mono text-xs placeholder:text-gray-400 outline-none transition-colors ${
                          hasInputNumber
                            ? isDuplicateCode
                              ? 'border-red-500 focus:border-red-600 focus:ring-1 focus:ring-red-500/20 bg-red-50/10'
                              : 'border-emerald-500 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-500/20'
                            : 'border-gray-300 dark:border-white/15 focus:border-[#007b8b] dark:focus:border-[#00c4de] focus:ring-1 focus:ring-[#007b8b]/20'
                        }`}
                      />
                    </div>
                  </div>

                  {!isDuplicateCode && codeError && (
                    <p className="text-[11px] text-red-500 font-medium pt-0.5">{codeError}</p>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 block">
                  {t('ops:catalog_pages.name_vi_label')} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newNameVi}
                  onChange={(e) => setNewNameVi(e.target.value)}
                  placeholder={t('ops:catalog_pages.name_vi_placeholder')}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/15 bg-white dark:bg-black/50 text-gray-900 dark:text-white text-xs placeholder:text-gray-400 outline-none focus:border-[#007b8b] dark:focus:border-[#00c4de] focus:ring-1 focus:ring-[#007b8b]/20"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 block">
                  {t('ops:catalog_pages.name_en_label')}
                </label>
                <input
                  type="text"
                  value={newNameEn}
                  onChange={(e) => setNewNameEn(e.target.value)}
                  placeholder={t('ops:catalog_pages.name_en_placeholder')}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-white/15 bg-white dark:bg-black/50 text-gray-900 dark:text-white text-xs placeholder:text-gray-400 outline-none focus:border-[#007b8b] dark:focus:border-[#00c4de] focus:ring-1 focus:ring-[#007b8b]/20"
                />
              </div>

              <div className="space-y-1.5 shrink-0">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 block">
                    {t('ops:catalog_pages.applicable_vehicles_label')} <span className="text-red-500">*</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setAllowedVehicles(VEHICLE_OPTIONS.map((v) => v.value))}
                      className="text-[10px] text-[#007b8b] dark:text-[#00c4de] hover:underline cursor-pointer font-medium"
                    >
                      {t('ops:catalog_pages.select_all')}
                    </button>
                    <span className="text-gray-300 dark:text-white/20">•</span>
                    <button
                      type="button"
                      onClick={() => setAllowedVehicles([])}
                      className="text-[10px] text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 hover:underline cursor-pointer font-medium"
                    >
                      {t('ops:catalog_pages.deselect_all')}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {VEHICLE_OPTIONS.map((v) => {
                    const selected = allowedVehicles.includes(v.value)
                    return (
                      <button
                        key={v.value}
                        type="button"
                        onClick={() => {
                          if (selected) {
                            setAllowedVehicles(allowedVehicles.filter((item) => item !== v.value))
                          } else {
                            setAllowedVehicles([...allowedVehicles, v.value])
                          }
                        }}
                        className={`flex items-center justify-center px-2.5 py-2 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                          selected
                            ? 'bg-[#007b8b]/10 border-[#007b8b] text-[#007b8b] dark:bg-[#00c4de]/15 dark:border-[#00c4de] dark:text-[#00c4de]'
                            : 'bg-white dark:bg-black/30 border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-400 hover:border-gray-300'
                        }`}
                      >
                        <span className="truncate">{t(v.labelKey)}</span>
                      </button>
                    )
                  })}
                </div>

                <div className="min-h-[16px] flex items-center">
                  {allowedVehicles.length === 0 ? (
                    <p className="text-[10px] text-red-500 font-medium">
                      {t('ops:catalog_pages.err_min_one_vehicle')}
                    </p>
                  ) : (
                    <p className="text-[10px] text-gray-400 dark:text-gray-500">
                      {t('ops:catalog_pages.applicable_vehicles_hint')}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
