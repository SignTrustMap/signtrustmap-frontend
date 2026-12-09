import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { CircleNotch } from '@phosphor-icons/react'
import {
  catalogService,
  type BackendCatalogSignType,
} from '@/api/services/catalog.service'
import { resolveImageUrl } from '@/features/product/utils/signUrlHelpers'
import { TrafficSignGraphic } from './components/TrafficSignGraphic'
import { getCategoryBadgeMeta } from './categoryMeta'

const CATALOG_RETURN_STORAGE_KEY = 'stm_web_catalog_return'

const VEHICLE_KEY_MAP: Record<string, string> = {
  CAR: 'catalog.vehicles.car',
  MOTORCYCLE: 'catalog.vehicles.motorcycle',
  TRUCK: 'catalog.vehicles.truck',
  BUS: 'catalog.vehicles.bus',
  BICYCLE: 'catalog.vehicles.bicycle',
  PEDESTRIAN: 'catalog.vehicles.pedestrian',
}

function getSavedReturnUrl(stateBackTo?: string): string {
  if (stateBackTo && stateBackTo.startsWith('/catalog')) return stateBackTo
  try {
    const saved = sessionStorage.getItem(CATALOG_RETURN_STORAGE_KEY)
    if (saved && saved.startsWith('/catalog')) return saved
  } catch {
    // Ignore storage errors
  }
  return '/catalog'
}

export default function CatalogSignDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const { t, i18n } = useTranslation('common')
  const isEnglish = i18n.language.startsWith('en')

  const stateObj = location.state as { backTo?: string; sign?: BackendCatalogSignType } | null
  const backUrl = getSavedReturnUrl(stateObj?.backTo)

  const [sign, setSign] = useState<BackendCatalogSignType | null>(stateObj?.sign ?? null)
  const [isLoading, setIsLoading] = useState<boolean>(!stateObj?.sign)
  const [loadError, setLoadError] = useState<string | null>(null)

  const fetchDetail = useCallback(async () => {
    if (!id) {
      setLoadError(isEnglish ? 'Sign ID not found' : 'Không tìm thấy mã biển báo')
      setIsLoading(false)
      return
    }

    setIsLoading((prev) => (sign ? prev : true))
    setLoadError(null)
    try {
      const numericId = Number(id)
      if (!Number.isNaN(numericId) && Number.isInteger(numericId) && numericId > 0) {
        const data = await catalogService.getSignTypeById(numericId)
        setSign({
          ...data,
          representativeImageKey: resolveImageUrl(data.representativeImageKey, data.signCode),
        })
      } else {
        const res = await catalogService.getAllSignTypes()
        const decoded = decodeURIComponent(id).toLowerCase()
        const matched = (res?.items || []).find(
          (item) => item.signCode.toLowerCase() === decoded || String(item.id) === id
        )
        if (!matched) {
          throw new Error(t('catalog.not_found'))
        }
        setSign({
          ...matched,
          representativeImageKey: resolveImageUrl(matched.representativeImageKey, matched.signCode),
        })
      }
    } catch (err: any) {
      if (!sign) {
        setLoadError(err?.message || t('catalog.detail_load_error'))
      }
    } finally {
      setIsLoading(false)
    }
  }, [id, sign, t])

  useEffect(() => {
    fetchDetail()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const isSignActive = sign ? sign.isActive !== false : true
  const categoryMeta = getCategoryBadgeMeta(sign?.category?.code)
  const categoryLabel = sign?.category
    ? isEnglish
      ? sign.category.nameEn
      : sign.category.nameVi
    : '—'
  const primaryName = sign ? (isEnglish ? sign.nameEn || sign.nameVi : sign.nameVi || sign.nameEn) : ''
  const secondaryName = sign ? (isEnglish ? sign.nameVi : sign.nameEn) : ''
  const allowedVehicles = sign?.allowedVehicles || []

  return (
    <div className="w-full min-h-[calc(100vh-80px)] py-8 sm:py-10">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 w-full text-left space-y-5">
        {/* Top Back Navigation */}
        <div>
          <button
            type="button"
            onClick={() => navigate(backUrl)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 text-xs font-semibold text-gray-700 dark:text-gray-200 shadow-xs transition-colors cursor-pointer"
          >
            <span>←</span>
            <span>{t('catalog.back_to_catalog')}</span>
          </button>
        </div>

        {/* Main Showcase Card */}
        <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-3xl shadow-xs overflow-hidden">
          {isLoading ? (
            <div className="py-20 px-6 text-center space-y-3">
              <CircleNotch size={28} className="animate-spin text-[#007b8b] dark:text-[#00c4de] mx-auto" />
              <p className="text-xs text-neutral-500 font-medium">
                {t('catalog.detail_loading')}
              </p>
            </div>
          ) : loadError || !sign ? (
            <div className="py-16 px-6 text-center space-y-3">
              <h3 className="text-base font-extrabold text-gray-900 dark:text-white">
                {t('catalog.detail_load_error')}
              </h3>
              <p className="text-xs text-gray-600 dark:text-gray-400 max-w-md mx-auto">
                {loadError || t('catalog.not_found')}
              </p>
              <div className="flex items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => navigate(backUrl)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-white/10 border border-gray-200 dark:border-white/15 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-white/15 cursor-pointer"
                >
                  {t('catalog.back_to_catalog')}
                </button>
                <button
                  type="button"
                  onClick={fetchDetail}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-[#007b8b] hover:bg-[#00606d] text-white cursor-pointer"
                >
                  {t('catalog.retry')}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-12">
              {/* Left: Sign Graphic Showcase */}
              <div className="md:col-span-5 bg-[#FAF9F9] dark:bg-white/[0.02] border-b md:border-b-0 md:border-r border-[#E8E4E3] dark:border-white/10 p-8 sm:p-10 flex items-center justify-center">
                <div className="w-52 h-52 sm:w-64 sm:h-64 rounded-2xl bg-white dark:bg-black/30 border border-gray-200/80 dark:border-white/10 shadow-xs p-5 flex items-center justify-center">
                  <TrafficSignGraphic
                    sign={{
                      code: sign.signCode,
                      nameVi: sign.nameVi,
                      name: sign.nameEn,
                      imageUrl: sign.representativeImageKey || undefined,
                      shape: sign.shape || undefined,
                      color: sign.colorScheme || undefined,
                    }}
                    className="w-full h-full object-contain"
                  />
                </div>
              </div>

              {/* Right: Clean Editorial Details */}
              <div className="md:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-center gap-6">
                {/* Badges & Title */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs sm:text-sm font-bold px-3 py-1 rounded-lg bg-gray-100 dark:bg-white/10 text-gray-900 dark:text-white border border-gray-200 dark:border-white/10">
                      {sign.signCode}
                    </span>

                    {sign.category && (
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold border ${categoryMeta.badgeClass}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${categoryMeta.dot}`} />
                        {categoryLabel}
                      </span>
                    )}

                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold border ${
                        isSignActive
                          ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20'
                          : 'bg-gray-100 text-gray-600 dark:bg-white/5 dark:text-gray-400 border-gray-200 dark:border-white/10'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${isSignActive ? 'bg-emerald-500' : 'bg-gray-400'}`} />
                      {isSignActive
                        ? t('catalog.status_active')
                        : t('catalog.status_inactive')}
                    </span>
                  </div>

                  <div>
                    <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white tracking-tight leading-snug">
                      {primaryName || '—'}
                    </h1>
                    {secondaryName && secondaryName !== primaryName && (
                      <p className="text-sm sm:text-base font-medium text-gray-500 dark:text-gray-400 mt-1">
                        {secondaryName}
                      </p>
                    )}
                  </div>
                </div>

                {/* Key Specifications */}
                <div className="border-t border-gray-100 dark:border-white/10 pt-5 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4">
                  <div>
                    <div className="text-xs font-medium text-gray-500 dark:text-gray-400">
                      {t('catalog.sign_code')}
                    </div>
                    <div className="mt-1 text-sm font-mono font-bold text-gray-900 dark:text-white">
                      {sign.signCode}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-gray-500 dark:text-gray-400">
                      {t('catalog.sign_category')}
                    </div>
                    <div className="mt-1 text-sm font-semibold text-gray-900 dark:text-white">
                      {categoryLabel}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-gray-500 dark:text-gray-400">
                      {t('catalog.name_vi')}
                    </div>
                    <div className="mt-1 text-sm font-semibold text-gray-900 dark:text-white">
                      {sign.nameVi || '—'}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-gray-500 dark:text-gray-400">
                      {t('catalog.name_en')}
                    </div>
                    <div className="mt-1 text-sm font-semibold text-gray-900 dark:text-white">
                      {sign.nameEn || '—'}
                    </div>
                  </div>
                </div>

                {/* Applicable Vehicles */}
                {allowedVehicles.length > 0 && (
                  <div className="border-t border-gray-100 dark:border-white/10 pt-5 space-y-2.5">
                    <div className="text-xs font-medium text-gray-500 dark:text-gray-400">
                      {t('catalog.allowed_vehicles')}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {allowedVehicles.map((v) => {
                        const key = VEHICLE_KEY_MAP[v]
                        const label = key ? t(key) : v
                        return (
                          <span
                            key={v}
                            className="px-3 py-1.5 rounded-full bg-[#007b8b]/10 dark:bg-[#00c4de]/15 border border-[#007b8b]/20 dark:border-[#00c4de]/25 text-[#007b8b] dark:text-[#00c4de] text-xs font-semibold"
                          >
                            {label}
                          </span>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
