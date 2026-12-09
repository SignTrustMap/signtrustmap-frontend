import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, CircleNotch, Copy, Hash, MapPin, Signpost, Tag, X } from '@phosphor-icons/react'
import { useTheme } from '@/context/ThemeContext'
import { useToast } from '@/context/ToastContext'
import { extractApiErrorMessage } from '@/api/client'
import { signsService } from '@/api/services/signs.service'
import { ModalPortal } from '@/components/common/ModalPortal'
import { ErrorBoundary } from '@shared/ui'
import type { RouteSign } from '@shared/types'
import {
  CropImagePreviewModal,
  DestinationSearchBar,
  ProductMapFloatingControls,
} from '@/features/map/components'
import { useProductMap } from '@/features/map/hooks/useProductMap'

const PRESERVED_FRESHNESS_FALLBACK = 1

export function DemoSignsMapSection() {
  const { isDark } = useTheme()
  const { t } = useTranslation(['product', 'ops'])
  const toast = useToast()

  const [freshnessTarget, setFreshnessTarget] = useState<RouteSign | null>(null)
  const [copiedSignId, setCopiedSignId] = useState(false)
  const [initialFreshness, setInitialFreshness] = useState<number>(PRESERVED_FRESHNESS_FALLBACK)
  const [freshnessLocationText, setFreshnessLocationText] = useState<string>('')
  const [freshnessValue, setFreshnessValue] = useState<number>(PRESERVED_FRESHNESS_FALLBACK)
  const [freshnessReason, setFreshnessReason] = useState<string>('')
  const [isLoadingCurrentFreshness, setIsLoadingCurrentFreshness] = useState(false)
  const [isUpdatingFreshness, setIsUpdatingFreshness] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState<RouteSign | null>(null)
  const [isDeletingSign, setIsDeletingSign] = useState(false)

  const handleOpenFreshness = useCallback(async (sign: RouteSign) => {
    setDeleteTarget(null)
    setCopiedSignId(false)
    setFreshnessTarget(sign)
    setInitialFreshness(PRESERVED_FRESHNESS_FALLBACK)
    setFreshnessValue(PRESERVED_FRESHNESS_FALLBACK)
    setFreshnessReason('')
    setFreshnessLocationText(`${sign.coordinate[1].toFixed(5)}, ${sign.coordinate[0].toFixed(5)}`)
    setIsLoadingCurrentFreshness(true)
    try {
      const historyRes = await signsService.getSignHistory(sign.id)
      const score = historyRes?.currentSign?.freshnessScore
      if (typeof score === 'number' && Number.isFinite(score)) {
        const rounded = Math.round(score * 10000) / 10000
        setInitialFreshness(rounded)
        setFreshnessValue(rounded)
      }
      const addr = historyRes?.currentSign?.displayAddress || historyRes?.currentSign?.roadName
      if (typeof addr === 'string' && addr.trim()) {
        setFreshnessLocationText(addr.trim())
      }
    } catch {
      // Keep default fallback if history lookup fails
    } finally {
      setIsLoadingCurrentFreshness(false)
    }
  }, [])

  const handleOpenDelete = useCallback((sign: RouteSign) => {
    setFreshnessTarget(null)
    setDeleteTarget(sign)
  }, [])

  const {
    mapContainerRef,
    userCoordinate,
    selectedDestination,
    activeRoute,
    previewCropUrl,
    setPreviewCropUrl,
    handleSelectDestination,
    handleClearRoute,
    handleRecenter,
    handleCenterOnUser,
    handleZoomIn,
    handleZoomOut,
    removeSignById,
    refreshViewportSigns,
  } = useProductMap({
    isDark,
    t,
    showDemoActions: true,
    onDemoAdjustFreshness: handleOpenFreshness,
    onDemoDeleteSign: handleOpenDelete,
  })

  useEffect(() => {
    if (!freshnessTarget && !deleteTarget) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (freshnessTarget && !isUpdatingFreshness) setFreshnessTarget(null)
      if (deleteTarget && !isDeletingSign) setDeleteTarget(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [freshnessTarget, deleteTarget, isUpdatingFreshness, isDeletingSign])

  const handleConfirmFreshness = async () => {
    if (!freshnessTarget) return
    const clampedScore = Math.min(1, Math.max(0, Number(freshnessValue)))
    if (!Number.isFinite(clampedScore)) {
      toast.error(t('ops:settings_i18n.err_freshness_range'))
      return
    }

    setIsUpdatingFreshness(true)
    try {
      await signsService.updateVerifiedSignFreshness(freshnessTarget.id, {
        freshnessScore: clampedScore,
        reason: freshnessReason.trim() || undefined,
      })
      toast.success(
        t('ops:settings_i18n.toast_freshness_updated', {
          code: freshnessTarget.signCode || t('ops:settings_i18n.sign_fallback'),
          score: clampedScore,
        })
      )
      setFreshnessTarget(null)
      refreshViewportSigns()
    } catch (err: any) {
      toast.error(
        extractApiErrorMessage(err) || t('ops:settings_i18n.err_freshness_update_failed')
      )
    } finally {
      setIsUpdatingFreshness(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setIsDeletingSign(true)
    try {
      await signsService.deleteVerifiedSign(deleteTarget.id)
      removeSignById(deleteTarget.id)
      toast.success(
        t('ops:settings_i18n.toast_sign_deleted', {
          code: deleteTarget.signCode || t('ops:settings_i18n.sign_fallback'),
        })
      )
      setDeleteTarget(null)
    } catch (err: any) {
      toast.error(
        extractApiErrorMessage(err) || t('ops:settings_i18n.err_sign_delete_failed')
      )
    } finally {
      setIsDeletingSign(false)
    }
  }

  const hasFreshnessChanges =
    Math.abs(freshnessValue - initialFreshness) > 1e-6 || freshnessReason.trim().length > 0

  const handleResetFreshness = () => {
    setFreshnessValue(initialFreshness)
    setFreshnessReason('')
  }

  return (
    <section className="bg-white dark:bg-[#0A171C] rounded-2xl border border-[#E8E4E3] dark:border-white/10 p-6 shadow-xs space-y-4">
      <div>
        <h2 className="text-base font-bold text-gray-900 dark:text-white">
          {t('ops:settings_i18n.demo_map_title')}
        </h2>
      </div>

      <div className="w-full h-[560px] relative isolate overflow-hidden rounded-xl border border-[#E8E4E3] dark:border-white/10">
        <ErrorBoundary
          variant="card"
          title={t('map_page.error_boundary_title')}
          description={t('map_page.error_boundary_desc')}
        >
          <div ref={mapContainerRef} className="w-full h-full z-0" />

          <div className="absolute top-4 left-4 z-[1000] w-[calc(100%-2rem)] max-w-md">
            <DestinationSearchBar
              selectedDestination={selectedDestination}
              onSelectDestination={handleSelectDestination}
              onClearDestination={handleClearRoute}
              isDark={isDark}
            />
          </div>

          <ProductMapFloatingControls
            onRecenter={handleRecenter}
            onCenterOnUser={handleCenterOnUser}
            onZoomIn={handleZoomIn}
            onZoomOut={handleZoomOut}
            hasUserLocation={Boolean(userCoordinate)}
            hasActiveRoute={Boolean(activeRoute)}
            isDark={isDark}
          />
        </ErrorBoundary>
      </div>

      {/* Adjust Freshness Modal */}
      {freshnessTarget && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
            onClick={() => !isUpdatingFreshness && setFreshnessTarget(null)}
          >
            <div
              className="w-full max-w-md rounded-2xl border border-gray-200 dark:border-white/15 bg-white dark:bg-[#0A171C] shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-4 border-b border-gray-200 dark:border-white/10 flex items-center justify-between">
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                  {t('ops:settings_i18n.adjust_freshness_title')}
                </h3>
                <button
                  type="button"
                  disabled={isUpdatingFreshness}
                  onClick={() => setFreshnessTarget(null)}
                  aria-label={t('ops:settings_i18n.btn_close')}
                  className="p-1.5 rounded-lg text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <X size={16} weight="bold" />
                </button>
              </div>

              <div className="p-5 space-y-4 text-xs">
                <div className="rounded-xl border border-gray-200/80 dark:border-white/10 bg-gray-50/50 dark:bg-white/[0.02] divide-y divide-gray-200/60 dark:divide-white/5 text-xs">
                  <div className="flex items-center justify-between py-2 px-3 text-gray-500 dark:text-gray-400 text-[11px] font-mono">
                    <span className="flex items-center gap-1.5 text-gray-500 dark:text-gray-400 shrink-0">
                      <Hash size={12} className="text-[#007b8b] dark:text-[#00c4de] shrink-0" />
                      <span>{t('ops:settings_i18n.lbl_sign_id')}</span>
                    </span>
                    <div className="flex items-center gap-1.5 min-w-0 font-mono">
                      <span className="font-semibold text-[#007b8b] dark:text-[#00c4de] select-all truncate">
                        #{freshnessTarget.id}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(freshnessTarget.id)
                          setCopiedSignId(true)
                          setTimeout(() => setCopiedSignId(false), 2000)
                        }}
                        className="p-0.5 rounded text-gray-400 hover:text-[#007b8b] dark:hover:text-[#00c4de] cursor-pointer shrink-0 transition-colors"
                        title={t('ops:settings_i18n.copy_sign_id')}
                      >
                        {copiedSignId ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between py-2 px-3 text-gray-500 dark:text-gray-400 text-[11px] font-mono">
                    <span className="flex items-center gap-1.5 text-gray-500 dark:text-gray-400 shrink-0">
                      <Tag size={12} className="text-gray-400 shrink-0" />
                      <span>{t('ops:settings_i18n.lbl_sign_code')}</span>
                    </span>
                    <span className="text-gray-700 dark:text-gray-300 font-semibold select-all truncate">
                      {freshnessTarget.signCode || '—'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between py-2 px-3 text-gray-500 dark:text-gray-400 text-[11px] font-mono gap-3">
                    <span className="flex items-center gap-1.5 text-gray-500 dark:text-gray-400 shrink-0">
                      <Signpost size={12} className="text-gray-400 shrink-0" />
                      <span>{t('ops:settings_i18n.lbl_sign_name')}</span>
                    </span>
                    <span className="text-gray-700 dark:text-gray-300 text-right truncate">
                      {freshnessTarget.name || t('ops:settings_i18n.traffic_sign_fallback')}
                    </span>
                  </div>

                  <div className="flex items-center justify-between py-2 px-3 text-gray-500 dark:text-gray-400 text-[11px] font-mono gap-3">
                    <span className="flex items-center gap-1.5 text-gray-500 dark:text-gray-400 shrink-0">
                      <MapPin size={12} className="text-gray-400 shrink-0" />
                      <span>{t('ops:settings_i18n.lbl_location')}</span>
                    </span>
                    <span className="text-gray-700 dark:text-gray-300 select-all truncate">
                      {freshnessLocationText}
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-gray-700 dark:text-gray-200">
                      {t('ops:settings_i18n.lbl_sign_freshness')}
                    </label>
                  </div>

                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.0001}
                      value={isLoadingCurrentFreshness ? 0 : freshnessValue}
                      onChange={(e) => setFreshnessValue(Number(e.target.value))}
                      disabled={isUpdatingFreshness || isLoadingCurrentFreshness}
                      className="flex-1 accent-[#007b8b] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    />
                    <div className="relative w-28 shrink-0">
                      <input
                        type="number"
                        min={0}
                        max={1}
                        step={0.0001}
                        value={isLoadingCurrentFreshness ? '' : freshnessValue}
                        onChange={(e) => {
                          const val = Number(e.target.value)
                          if (Number.isFinite(val)) {
                            setFreshnessValue(Math.min(1, Math.max(0, val)))
                          }
                        }}
                        disabled={isUpdatingFreshness || isLoadingCurrentFreshness}
                        className="w-full px-3 py-1.5 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-black/30 text-center text-gray-900 dark:text-white font-mono font-bold outline-none focus:border-[#007b8b] dark:focus:border-[#00c4de] disabled:opacity-70 disabled:cursor-not-allowed"
                      />
                      {isLoadingCurrentFreshness && (
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                          <CircleNotch size={14} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-gray-700 dark:text-gray-200">
                    {t('ops:settings_i18n.lbl_edit_reason')}
                  </label>
                  <input
                    type="text"
                    value={freshnessReason}
                    onChange={(e) => setFreshnessReason(e.target.value)}
                    disabled={isUpdatingFreshness || isLoadingCurrentFreshness}
                    placeholder={t('ops:settings_i18n.placeholder_optional_note')}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-black/30 text-gray-900 dark:text-white placeholder:text-gray-400 outline-none focus:border-[#007b8b] dark:focus:border-[#00c4de] disabled:opacity-60 disabled:cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-gray-200 dark:border-white/10 bg-gray-50/70 dark:bg-white/[0.02] flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={!hasFreshnessChanges || isUpdatingFreshness || isLoadingCurrentFreshness}
                  onClick={handleResetFreshness}
                  className="px-4 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-white dark:bg-white/5 hover:bg-gray-50 dark:hover:bg-white/10 text-xs font-semibold text-gray-700 dark:text-gray-200 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  {t('ops:settings_i18n.btn_reset')}
                </button>
                <button
                  type="button"
                  disabled={!hasFreshnessChanges || isUpdatingFreshness || isLoadingCurrentFreshness}
                  onClick={handleConfirmFreshness}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#007b8b] hover:bg-[#006876] text-xs font-bold text-white shadow-xs transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  {isUpdatingFreshness && <CircleNotch size={14} className="animate-spin" />}
                  <span>{t('ops:settings_i18n.btn_update')}</span>
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
            onClick={() => !isDeletingSign && setDeleteTarget(null)}
          >
            <div
              className="w-full max-w-md rounded-2xl border border-[#E8E4E3] dark:border-white/10 bg-white dark:bg-[#0A171C] shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-4 border-b border-gray-100 dark:border-white/10 flex items-center justify-between gap-3">
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                  {t('ops:settings_i18n.confirm_delete_title')}
                </h3>
                <button
                  type="button"
                  disabled={isDeletingSign}
                  onClick={() => setDeleteTarget(null)}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
                  aria-label={t('ops:settings_i18n.btn_close')}
                >
                  <X size={16} weight="bold" />
                </button>
              </div>

              <div className="px-5 py-4 text-xs sm:text-sm text-gray-700 dark:text-gray-300">
                {t('ops:settings_i18n.confirm_delete_sign_prefix')}{' '}
                <span className="font-mono font-bold text-gray-900 dark:text-white">
                  {deleteTarget.signCode ? `${deleteTarget.signCode} · ` : ''}
                  {deleteTarget.name || t('ops:settings_i18n.this_sign_fallback')}
                </span>
                {t('ops:settings_i18n.confirm_delete_sign_suffix')}
              </div>

              <div className="px-5 py-3 border-t border-gray-100 dark:border-white/10 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isDeletingSign}
                  onClick={() => setDeleteTarget(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {t('ops:settings_i18n.btn_cancel')}
                </button>
                <button
                  type="button"
                  disabled={isDeletingSign}
                  onClick={handleConfirmDelete}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isDeletingSign && <CircleNotch size={14} className="animate-spin" />}
                  <span>
                    {isDeletingSign
                      ? t('ops:settings_i18n.btn_deleting')
                      : t('ops:settings_i18n.btn_delete_sign')}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Crop image preview modal when clicking field thumbnail in popup */}
      <CropImagePreviewModal
        imageUrl={previewCropUrl}
        onClose={() => setPreviewCropUrl(null)}
        isDark={isDark}
      />
    </section>
  )
}
