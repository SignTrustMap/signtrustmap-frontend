import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type {
  AddedClassItem,
  TrainingDataStatusResponse,
  ClassDistributionDiffResponse,
} from '@/api/services/aiops.service'
import { ClassDistributionDiffModal } from './ClassDistributionDiffModal'
import { CatalogDistributionModal } from './CatalogDistributionModal'

interface TrainingDataStatusCardProps {
  statusData: TrainingDataStatusResponse | null
  diffData: ClassDistributionDiffResponse | null
  loading: boolean
  onRefresh: () => void
}

export function TrainingDataStatusCard({
  statusData,
  diffData,
  loading,
  onRefresh,
}: TrainingDataStatusCardProps) {
  const { t, i18n } = useTranslation()
  const [showDiffModal, setShowDiffModal] = useState(false)
  const [showCatalogModal, setShowCatalogModal] = useState(false)
  const [showAllNewClasses, setShowAllNewClasses] = useState(false)

  const getLocalizedSourceLabel = (source?: string): string | null => {
    if (source === 'both') return t('ops:aiops_life.source_both')
    if (source === 'support_shot') return t('ops:aiops_life.source_support_shot')
    return null
  }

  const pool = statusData?.classifier_pool
  const totalVerified = statusData?.total_verified_signs_platform ?? 0
  const newCrops = pool?.new_verified_crops_since_active_model ?? 0
  const affectedClasses = pool?.affected_classes_count ?? 0
  const minThreshold = pool?.min_samples_threshold ?? 100
  const isEligible = pool?.is_eligible_for_rebuild ?? false

  const newClasses: AddedClassItem[] =
    pool?.new_classes && pool.new_classes.length > 0
      ? pool.new_classes
      : diffData?.added_classes || []
  const newClassesCount = pool?.new_classes_count ?? newClasses.length
  const changedCount = diffData?.changed_classes?.length ?? 0
  const visibleNewClasses = showAllNewClasses ? newClasses : newClasses.slice(0, 6)

  return (
    <div className="p-5 rounded-xl border bg-white dark:bg-[#0A171C] border-[#E8E4E3] dark:border-white/10 shadow-xs space-y-4 text-left">
      {/* Top row: Title and Eligibility Badge */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-bold font-mono text-gray-900 dark:text-white">
            {t('ops:aiops_life.training_data_status_title')}
          </h4>
        </div>

        <div className="flex items-center gap-2">
          {loading ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-[#007b8b]/10 text-[#007b8b] dark:text-[#00c4de] border border-[#007b8b]/20 animate-in fade-in duration-150">
              <span className="w-2.5 h-2.5 border-1.5 border-[#007b8b]/30 border-t-[#007b8b] dark:border-[#00c4de]/30 dark:border-t-[#00c4de] rounded-full animate-spin shrink-0" />
              <span>{t('ops:aiops_life.syncing')}</span>
            </span>
          ) : isEligible ? (
            <span className="px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
              {t('ops:aiops_life.eligible_for_rebuild')}
            </span>
          ) : (
            <span className="px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/25">
              {t('ops:aiops_life.not_eligible_for_rebuild')}
            </span>
          )}

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="px-2.5 py-1 rounded-md text-xs font-mono font-semibold border border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors cursor-pointer text-gray-700 dark:text-gray-300 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {t('ops:aiops_life.refresh')}
          </button>
        </div>
      </div>

      {/* Stats summary strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
        <div className="p-3 rounded-lg bg-gray-50/50 dark:bg-[#061115] border border-gray-200 dark:border-white/10">
          <span className="text-[10px] uppercase font-bold text-gray-400 block">
            {t('ops:aiops_life.total_verified_samples')}
          </span>
          <span className="text-lg font-extrabold text-gray-900 dark:text-white mt-0.5 block">
            {totalVerified.toLocaleString()}
          </span>
        </div>

        <div className="p-3 rounded-lg bg-gray-50/50 dark:bg-[#061115] border border-gray-200 dark:border-white/10">
          <span className="text-[10px] uppercase font-bold text-gray-400 block">
            {t('ops:aiops_life.accumulated_new_samples')}
          </span>
          <div className="flex items-baseline gap-1 mt-0.5">
            <span
              className={`text-lg font-extrabold ${
                newCrops >= minThreshold
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-gray-900 dark:text-white'
              }`}
            >
              {newCrops.toLocaleString()}
            </span>
            <span className="text-[10px] text-gray-400">{t('ops:aiops_life.min_threshold_suffix', { count: minThreshold })}</span>
          </div>
        </div>

        <div className="p-3 rounded-lg bg-gray-50/50 dark:bg-[#061115] border border-gray-200 dark:border-white/10">
          <span className="text-[10px] uppercase font-bold text-gray-400 block">
            {t('ops:aiops_life.affected_classes_label')}
          </span>
          <span className="text-lg font-extrabold text-[#007b8b] dark:text-[#00c4de] mt-0.5 block">
            {affectedClasses}
          </span>
        </div>

        <div className="p-3 rounded-lg bg-gray-50/50 dark:bg-[#061115] border border-gray-200 dark:border-white/10">
          <span className="text-[10px] uppercase font-bold text-gray-400 block">
            {t('ops:aiops_life.active_version_label')}
          </span>
          <span className="text-sm font-bold text-gray-900 dark:text-white mt-1 block truncate">
            {pool?.active_version_tag || t('ops:aiops_life.unknown_version')}
          </span>
        </div>
      </div>

      {/* Dedicated block: Newly discovered classes */}
      {newClasses.length > 0 && (
        <div className="p-3.5 rounded-xl bg-emerald-500/[0.03] dark:bg-emerald-500/[0.05] border border-emerald-500/20 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
              <h5 className="text-xs font-bold font-mono text-gray-900 dark:text-white">
                {t('ops:aiops_life.newly_discovered_classes')}
              </h5>
              <span className="px-1.5 py-0.5 rounded text-[11px] font-mono font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                {newClassesCount}
              </span>
            </div>

            {newClasses.length > 6 && (
              <button
                type="button"
                onClick={() => setShowAllNewClasses((prev) => !prev)}
                className="text-[11px] font-mono font-bold text-[#007b8b] dark:text-[#00c4de] hover:underline cursor-pointer"
              >
                {showAllNewClasses
                  ? t('ops:aiops_life.collapse')
                  : t('ops:aiops_life.view_all_count', { count: newClasses.length })}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {visibleNewClasses.map((cls) => {
              const sourceLabel = getLocalizedSourceLabel(cls.source)
              const shotCount = cls.support_shot_count ?? 0
              const verifiedCount = cls.current_verified_count ?? 0
              const displayName = i18n.language?.startsWith('en')
                ? cls.name_en || cls.name_vi
                : cls.name_vi || cls.name_en
              return (
                <div
                  key={cls.sign_code}
                  className="p-2.5 rounded-lg bg-white dark:bg-[#0A171C] border border-gray-200/80 dark:border-white/10 flex items-center gap-3"
                >
                  <div className="w-11 h-11 rounded-md bg-neutral-100 dark:bg-black/40 border border-gray-200 dark:border-white/10 overflow-hidden shrink-0 flex items-center justify-center">
                    {cls.preview_image_url ? (
                      <img
                        src={cls.preview_image_url}
                        alt={cls.sign_code}
                        loading="lazy"
                        className="w-full h-full object-contain p-0.5"
                      />
                    ) : (
                      <span className="text-[10px] font-mono text-gray-400">{t('ops:aiops_life.image_placeholder')}</span>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-bold text-gray-900 dark:text-white truncate">
                        {cls.sign_code}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0 text-[11px] font-mono">
                        {verifiedCount > 0 && (
                          <span className="font-bold text-emerald-600 dark:text-emerald-400">
                            {t('ops:aiops_life.plus_samples', { count: verifiedCount })}
                          </span>
                        )}
                        {shotCount > 0 && (
                          <span className="font-bold text-[#007b8b] dark:text-[#00c4de]">
                            {t('ops:aiops_life.plus_shots', { count: shotCount })}
                          </span>
                        )}
                      </div>
                    </div>

                    <div
                      className="text-xs text-gray-700 dark:text-gray-300 truncate"
                      title={displayName}
                    >
                      {displayName}
                    </div>

                    {sourceLabel && (
                      <span className="text-[10px] font-mono text-gray-400 block">
                        {sourceLabel}
                      </span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Action buttons to open Diff and Catalog modals */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-gray-100 dark:border-white/5 text-xs font-mono">
        <div className="text-[11px] text-gray-500">
          {newClasses.length > 0 ? (
            changedCount > 0 ? (
              <span>{t('ops:aiops_life.changed_classes_count', { count: changedCount })}</span>
            ) : null
          ) : changedCount > 0 ? (
            <span>{t('ops:aiops_life.detected_changed_classes_count', { count: changedCount })}</span>
          ) : (
            <span>{t('ops:aiops_life.no_class_changes_vs_active')}</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowDiffModal(true)}
            className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 text-gray-800 dark:text-gray-200 font-bold transition-colors cursor-pointer"
          >
            {t('ops:aiops_life.view_sample_diff')}
          </button>
          <button
            type="button"
            onClick={() => setShowCatalogModal(true)}
            className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 text-gray-800 dark:text-gray-200 font-bold transition-colors cursor-pointer"
          >
            {t('ops:aiops_life.view_catalog')}
          </button>
        </div>
      </div>

      {/* Modals */}
      {showDiffModal && (
        <ClassDistributionDiffModal
          diffData={diffData}
          loading={loading}
          onClose={() => setShowDiffModal(false)}
        />
      )}

      {showCatalogModal && (
        <CatalogDistributionModal onClose={() => setShowCatalogModal(false)} />
      )}
    </div>
  )
}
