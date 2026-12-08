import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ModalPortal } from '@/components/common/ModalPortal'
import { Pagination } from '@/components/common/Pagination'
import type {
  ClassifierEvaluationSamplesResponse,
  EvaluationSampleDiffItem,
} from '@/api/services/aiops.service'

export type SampleChangeTypeFilter = 'all' | 'improved' | 'regressed' | 'unchanged'

interface ClassFilterTag {
  classIndex: number
  label: string
}

interface EvaluationSamplesInspectorProps {
  data: ClassifierEvaluationSamplesResponse | null
  loading: boolean
  signNameByCode?: Record<string, string>
  changeType: SampleChangeTypeFilter
  onChangeType: (next: SampleChangeTypeFilter) => void
  trueClassFilter?: ClassFilterTag | null
  predClassFilter?: ClassFilterTag | null
  onClearTrueClass: () => void
  onClearPredClass: () => void
  onClearAllFilters: () => void
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  onPageSizeChange: (size: number) => void
}

function getChangeBadge(changeType: string, t: (key: string) => string) {
  if (changeType === 'improved') {
    return {
      text: t('ops:aiops_life.change_improved'),
      cls: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25',
    }
  }
  if (changeType === 'regressed') {
    return {
      text: t('ops:aiops_life.change_regressed'),
      cls: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/25',
    }
  }
  return {
    text: t('ops:aiops_life.change_unchanged'),
    cls: 'bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-white/10',
  }
}

function SampleImageThumb({
  url,
  alt,
  onClick,
}: {
  url?: string | null
  alt: string
  onClick: () => void
}) {
  const { t } = useTranslation()
  const [failed, setFailed] = useState(false)

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!url || failed}
      className="w-24 h-24 sm:w-28 sm:h-28 shrink-0 rounded-lg border border-gray-200 dark:border-white/10 bg-neutral-100 dark:bg-black/40 overflow-hidden flex items-center justify-center cursor-pointer disabled:cursor-default"
    >
      {!url || failed ? (
        <span className="text-[10px] font-mono text-gray-400 px-2 text-center">
          {t('ops:aiops_life.no_image')}
        </span>
      ) : (
        <img
          src={url}
          alt={alt}
          loading="lazy"
          onError={() => setFailed(true)}
          className="w-full h-full object-contain p-1 hover:scale-105 transition-transform duration-150"
        />
      )}
    </button>
  )
}

export function EvaluationSamplesInspector({
  data,
  loading,
  signNameByCode,
  changeType,
  onChangeType,
  trueClassFilter,
  predClassFilter,
  onClearTrueClass,
  onClearPredClass,
  onClearAllFilters,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: EvaluationSamplesInspectorProps) {
  const { t } = useTranslation()
  const [previewSample, setPreviewSample] = useState<EvaluationSampleDiffItem | null>(null)

  const resolveSignName = (signCode?: string | null, fallbackName?: string | null) => {
    const key = signCode?.trim().toUpperCase()
    return (key && signNameByCode?.[key]) || fallbackName || ''
  }

  const summary = data?.summary
  const items = data?.items || []
  const hasClassFilter = Boolean(trueClassFilter || predClassFilter)

  const filterTabs: Array<{ key: SampleChangeTypeFilter; label: string; count?: number }> = [
    { key: 'improved', label: t('ops:aiops_life.change_improved'), count: summary?.improved_count },
    { key: 'regressed', label: t('ops:aiops_life.change_regressed'), count: summary?.regressed_count },
    { key: 'all', label: t('ops:aiops_life.filter_all'), count: summary?.total_samples },
    { key: 'unchanged', label: t('ops:aiops_life.change_unchanged'), count: summary?.unchanged_count },
  ]

  return (
    <div className="p-4 sm:p-5 rounded-xl border border-[#E8E4E3] dark:border-white/10 bg-white dark:bg-[#0A171C] shadow-xs space-y-4 text-left">
      {/* Header & Change Type Filter Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h4 className="text-sm font-bold text-gray-900 dark:text-white">
            {t('ops:aiops_life.eval_samples_title')}
          </h4>
          {summary && (
            <span className="text-xs font-mono text-gray-500 dark:text-gray-400">
              · {summary.filtered_count.toLocaleString()}
            </span>
          )}
        </div>

        <div className="inline-flex flex-wrap items-center p-1 rounded-lg bg-gray-100 dark:bg-white/5 border border-gray-200/80 dark:border-white/10 text-xs font-mono gap-0.5 self-start lg:self-auto">
          {filterTabs.map((tab) => {
            const active = changeType === tab.key
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => onChangeType(tab.key)}
                className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer flex items-center gap-1.5 ${
                  active
                    ? 'bg-white dark:bg-[#0A171C] text-[#007b8b] dark:text-[#00c4de] font-bold shadow-2xs'
                    : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span className="text-[10px] opacity-75">
                    {tab.count.toLocaleString()}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* Active Filter Bar (matching apps/ops neutral filter surface) */}
      {hasClassFilter && (
        <div className="px-3.5 py-2 rounded-xl bg-gray-50/80 dark:bg-[#061115] border border-gray-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-gray-500 dark:text-gray-400 font-semibold">
              {t('ops:aiops_life.filter_label')}
            </span>
            {trueClassFilter && (
              <button
                type="button"
                onClick={onClearTrueClass}
                className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#0A171C] border border-gray-200 dark:border-white/10 text-gray-800 dark:text-gray-200 hover:border-gray-300 dark:hover:border-white/25 cursor-pointer inline-flex items-center gap-1.5 transition-colors shadow-2xs"
              >
                <span>
                  <span className="text-gray-400">{t('ops:aiops_life.filter_true_label')}</span>{' '}
                  <strong className="text-gray-900 dark:text-white">{trueClassFilter.label}</strong>
                </span>
                <span className="text-gray-400 hover:text-gray-700 dark:hover:text-white font-bold">×</span>
              </button>
            )}
            {predClassFilter && (
              <button
                type="button"
                onClick={onClearPredClass}
                className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#0A171C] border border-gray-200 dark:border-white/10 text-gray-800 dark:text-gray-200 hover:border-gray-300 dark:hover:border-white/25 cursor-pointer inline-flex items-center gap-1.5 transition-colors shadow-2xs"
              >
                <span>
                  <span className="text-gray-400">{t('ops:aiops_life.filter_pred_label')}</span>{' '}
                  <strong className="text-gray-900 dark:text-white">{predClassFilter.label}</strong>
                </span>
                <span className="text-gray-400 hover:text-gray-700 dark:hover:text-white font-bold">×</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onClearAllFilters}
            className="px-2.5 py-1 rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0A171C] hover:bg-gray-100 dark:hover:bg-white/10 text-gray-700 dark:text-gray-300 font-bold cursor-pointer transition-colors"
          >
            {t('ops:aiops_life.clear_filters')}
          </button>
        </div>
      )}

      {/* Content */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 animate-pulse">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="p-3.5 rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50/50 dark:bg-[#061115] space-y-3"
            >
              <div className="flex items-start gap-3">
                <div className="w-24 h-24 sm:w-28 sm:h-28 shrink-0 rounded-lg bg-gray-100 dark:bg-white/10" />
                <div className="flex-1 space-y-2 pt-1">
                  <div className="h-3 w-16 rounded bg-gray-100 dark:bg-white/10" />
                  <div className="h-3.5 w-20 rounded bg-gray-100 dark:bg-white/10" />
                  <div className="h-3 w-28 rounded bg-gray-100 dark:bg-white/5" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-gray-200/70 dark:border-white/10">
                <div className="h-14 rounded-lg bg-gray-100 dark:bg-white/5" />
                <div className="h-14 rounded-lg bg-gray-100 dark:bg-white/5" />
              </div>
            </div>
          ))}
        </div>
      ) : !data ? (
        <div className="p-12 rounded-lg border border-dashed border-gray-200 dark:border-white/10 text-center text-xs font-mono text-gray-400">
          {t('ops:aiops_life.no_data')}
        </div>
      ) : summary && summary.improved_count === 0 && summary.regressed_count === 0 && !hasClassFilter && (changeType === 'improved' || changeType === 'regressed') ? (
        <div className="p-10 rounded-lg border border-dashed border-gray-200 dark:border-white/10 text-center space-y-3">
          <div className="text-sm font-bold text-gray-900 dark:text-white">
            {t('ops:aiops_life.no_prediction_changes')}
          </div>
          <p className="text-xs font-mono text-gray-500 dark:text-gray-400">
            {t('ops:aiops_life.both_versions_same_result', {
              count: summary.total_samples.toLocaleString(),
            })}
          </p>
          <button
            type="button"
            onClick={() => onChangeType('all')}
            className="px-3.5 py-1.5 rounded-lg border border-gray-200 dark:border-white/10 text-xs font-mono font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 cursor-pointer"
          >
            {t('ops:aiops_life.view_all')}
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="p-10 rounded-lg border border-dashed border-gray-200 dark:border-white/10 text-center space-y-3">
          <div className="text-xs font-mono text-gray-500 dark:text-gray-400">
            {t('ops:aiops_life.no_matching_samples')}
          </div>
          <button
            type="button"
            onClick={onClearAllFilters}
            className="px-3.5 py-1.5 rounded-lg border border-gray-200 dark:border-white/10 text-xs font-mono font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 cursor-pointer"
          >
            {t('ops:aiops_life.clear_filters')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {items.map((item) => {
            const badge = getChangeBadge(item.change_type, t)
            const trueName = resolveSignName(item.true_class.sign_code, item.true_class.class_name)
            const beforeName = resolveSignName(item.before.sign_code, item.before.class_name)
            const afterName = resolveSignName(item.after.sign_code, item.after.class_name)
            return (
              <div
                key={item.eval_id}
                className="p-3.5 rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50/50 dark:bg-[#061115] flex flex-col gap-3"
              >
                <div className="flex items-start gap-3">
                  <SampleImageThumb
                    url={item.image_url}
                    alt={item.true_class.sign_code}
                    onClick={() => item.image_url && setPreviewSample(item)}
                  />

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono text-gray-400">
                        #{item.eval_id}
                      </span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${badge.cls}`}>
                        {badge.text}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] font-mono uppercase text-gray-400 block">
                        {t('ops:aiops_life.ground_truth')}
                      </span>
                      <div className="text-xs font-mono font-bold text-gray-900 dark:text-white">
                        {item.true_class.sign_code}
                      </div>
                      <div className="text-xs text-gray-600 dark:text-gray-300 line-clamp-2" title={trueName}>
                        {trueName}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-gray-200/70 dark:border-white/10 text-xs font-mono">
                  <div className="p-2 rounded-lg bg-white dark:bg-[#0A171C] border border-gray-200/80 dark:border-white/10 space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] text-gray-400 uppercase font-bold">
                        {t('ops:aiops_life.col_before')}
                      </span>
                      <span
                        className={`text-[10px] font-bold ${
                          item.before.is_correct
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {item.before.is_correct ? t('ops:aiops_life.correct') : t('ops:aiops_life.incorrect')}
                      </span>
                    </div>
                    <div className="font-bold text-gray-900 dark:text-white truncate" title={beforeName}>
                      {item.before.sign_code}
                    </div>
                    {beforeName && (
                      <div className="text-[11px] font-sans text-gray-600 dark:text-gray-300 line-clamp-2" title={beforeName}>
                        {beforeName}
                      </div>
                    )}
                    <div className="text-[11px] text-gray-500 dark:text-gray-400">
                      {t('ops:aiops_life.confidence_short', { pct: (item.before.confidence * 100).toFixed(1) })}
                    </div>
                  </div>

                  <div className="p-2 rounded-lg bg-white dark:bg-[#0A171C] border border-gray-200/80 dark:border-white/10 space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] text-gray-400 uppercase font-bold">
                        {t('ops:aiops_life.col_after')}
                      </span>
                      <span
                        className={`text-[10px] font-bold ${
                          item.after.is_correct
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {item.after.is_correct ? t('ops:aiops_life.correct') : t('ops:aiops_life.incorrect')}
                      </span>
                    </div>
                    <div className="font-bold text-gray-900 dark:text-white truncate" title={afterName}>
                      {item.after.sign_code}
                    </div>
                    {afterName && (
                      <div className="text-[11px] font-sans text-gray-600 dark:text-gray-300 line-clamp-2" title={afterName}>
                        {afterName}
                      </div>
                    )}
                    <div className="text-[11px] text-gray-500 dark:text-gray-400">
                      {t('ops:aiops_life.confidence_short', { pct: (item.after.confidence * 100).toFixed(1) })}
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Pagination */}
      {summary && summary.filtered_count > 0 && (
        <div className="pt-3 border-t border-gray-100 dark:border-white/10">
          <Pagination
            currentPage={page}
            totalItems={summary.filtered_count}
            pageSize={pageSize}
            onPageChange={onPageChange}
            onPageSizeChange={(sz) => {
              onPageSizeChange(sz)
              onPageChange(1)
            }}
            pageSizeOptions={[12, 24, 48]}
            itemLabel={t('ops:aiops_life.item_label_sample')}
          />
        </div>
      )}

      {/* Image Preview Modal */}
      {previewSample && previewSample.image_url && (
        <ModalPortal>
          <div
            role="dialog"
            aria-modal="true"
            onClick={() => setPreviewSample(null)}
            className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0A171C] overflow-hidden shadow-2xl text-left"
            >
              <div className="px-4 py-3 border-b border-gray-200 dark:border-white/10 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-mono font-bold text-gray-900 dark:text-white truncate">
                    {previewSample.true_class.sign_code}
                  </div>
                  <div className="text-xs text-gray-500 dark:text-gray-400 truncate">
                    {resolveSignName(previewSample.true_class.sign_code, previewSample.true_class.class_name)}
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={t('ops:aiops_life.close')}
                  onClick={() => setPreviewSample(null)}
                  className="w-7 h-7 shrink-0 rounded-lg text-base font-bold text-gray-400 hover:text-gray-800 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
                >
                  ×
                </button>
              </div>
              <div className="p-5 bg-neutral-100 dark:bg-black/50 flex items-center justify-center">
                <img
                  src={previewSample.image_url}
                  alt={previewSample.true_class.sign_code}
                  className="w-56 h-56 sm:w-64 sm:h-64 object-contain rounded-lg"
                />
              </div>
              <div className="px-4 py-3 border-t border-gray-200 dark:border-white/10 grid grid-cols-2 gap-3 text-xs font-mono">
                <div>
                  <span className="text-gray-400 block text-[10px] uppercase">{t('ops:aiops_life.col_before')}</span>
                  <span className="font-bold text-gray-900 dark:text-white block">
                    {previewSample.before.sign_code} · {(previewSample.before.confidence * 100).toFixed(1)}% · {previewSample.before.is_correct ? t('ops:aiops_life.correct') : t('ops:aiops_life.incorrect')}
                  </span>
                  <span className="text-[11px] font-sans text-gray-500 dark:text-gray-400 line-clamp-2">
                    {resolveSignName(previewSample.before.sign_code, previewSample.before.class_name)}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 block text-[10px] uppercase">{t('ops:aiops_life.col_after')}</span>
                  <span className="font-bold text-gray-900 dark:text-white block">
                    {previewSample.after.sign_code} · {(previewSample.after.confidence * 100).toFixed(1)}% · {previewSample.after.is_correct ? t('ops:aiops_life.correct') : t('ops:aiops_life.incorrect')}
                  </span>
                  <span className="text-[11px] font-sans text-gray-500 dark:text-gray-400 line-clamp-2">
                    {resolveSignName(previewSample.after.sign_code, previewSample.after.class_name)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  )
}
