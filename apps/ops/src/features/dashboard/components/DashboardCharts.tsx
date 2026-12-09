import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { formatMetricValue } from '@/features/aiops/constants/mlopsLabels'

export interface DonutSegment {
  label: string
  value: number
  color: string
}

export interface SimpleBarItem {
  label: string
  percent: number
  displayValue: string
  color?: string
}

export interface ClassifierVersionMetricPoint {
  id: number
  versionTag: string
  isActive: boolean
  top1Accuracy: number | null
  top5Accuracy: number | null
  macroF1: number | null
}

function FooterSummaryRow({
  footerItems,
  isLoading,
}: {
  footerItems?: Array<{ label: string; value: string }>
  isLoading: boolean
}) {
  if (!footerItems || footerItems.length === 0) return null

  return (
    <div className="pt-3 border-t border-gray-100 dark:border-white/10 flex flex-wrap items-center gap-x-6 gap-y-1 text-xs">
      {footerItems.map((f) => (
        <div key={f.label} className="flex items-center gap-1.5">
          <span className="text-gray-500 dark:text-gray-400">{f.label}:</span>
          {isLoading ? (
            <span className="inline-block h-3.5 w-10 rounded bg-gray-200/80 dark:bg-white/10 animate-pulse" />
          ) : (
            <span className="font-mono font-bold text-gray-900 dark:text-white">{f.value}</span>
          )}
        </div>
      ))}
    </div>
  )
}

export function DonutChartCard({
  title,
  segments,
  total,
  centerLabel,
  footerItems,
  actionLabel,
  actionTo,
  isLoading,
}: {
  title: string
  segments: DonutSegment[]
  total?: number
  centerLabel: string
  footerItems?: Array<{ label: string; value: string }>
  actionLabel?: string
  actionTo?: string
  isLoading: boolean
}) {
  const sum = segments.reduce((acc, s) => acc + Math.max(0, s.value), 0)
  const displayTotal = total && total > 0 ? total : sum

  const size = 176
  const strokeWidth = 22
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius

  let cumulative = 0
  const arcs = segments.map((seg) => {
    const val = Math.max(0, seg.value)
    const ratio = sum > 0 ? val / sum : 0
    const length = ratio * circumference
    const offset = -cumulative
    cumulative += length
    return { ...seg, length, offset, ratio }
  })

  return (
    <div className="h-full bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl p-5 shadow-xs flex flex-col justify-between gap-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-gray-900 dark:text-white">{title}</h2>
        {actionLabel && actionTo && (
          <Link
            to={actionTo}
            className="text-xs font-semibold text-[#007b8b] dark:text-[#00c4de] hover:underline shrink-0"
          >
            {actionLabel}
          </Link>
        )}
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-center gap-8 my-auto py-1">
        <div className="relative flex items-center justify-center shrink-0">
          <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            className={`-rotate-90 ${isLoading ? 'animate-pulse' : ''}`}
          >
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke="currentColor"
              className={
                isLoading
                  ? 'text-gray-200/80 dark:text-white/10'
                  : 'text-gray-100 dark:text-white/10'
              }
              strokeWidth={strokeWidth}
              fill="transparent"
            />
            {!isLoading &&
              arcs.map((arc) =>
                arc.length > 0 ? (
                  <circle
                    key={arc.label}
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    stroke={arc.color}
                    strokeWidth={strokeWidth}
                    fill="transparent"
                    strokeDasharray={`${arc.length} ${circumference}`}
                    strokeDashoffset={arc.offset}
                    strokeLinecap="butt"
                  />
                ) : null
              )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
            {isLoading ? (
              <>
                <span className="h-6 w-14 rounded-md bg-gray-200/80 dark:bg-white/10 animate-pulse" />
                <span className="mt-1.5 h-3 w-10 rounded bg-gray-100 dark:bg-white/10 animate-pulse" />
              </>
            ) : (
              <>
                <span className="text-xl font-extrabold font-mono text-gray-900 dark:text-white">
                  {displayTotal.toLocaleString('vi-VN')}
                </span>
                <span className="text-[11px] text-gray-400 font-medium">{centerLabel}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex-1 w-full max-w-xs divide-y divide-gray-100 dark:divide-white/5">
          {segments.map((seg) => {
            const pct = sum > 0 ? Math.round((Math.max(0, seg.value) / sum) * 100) : 0
            return (
              <div key={seg.label} className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-4 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                      isLoading ? 'bg-gray-200 dark:bg-white/15 animate-pulse' : ''
                    }`}
                    style={isLoading ? undefined : { backgroundColor: seg.color }}
                  />
                  <span className="text-gray-700 dark:text-gray-300 truncate">{seg.label}</span>
                </div>
                {isLoading ? (
                  <span className="h-3.5 w-16 rounded bg-gray-100 dark:bg-white/10 animate-pulse shrink-0" />
                ) : (
                  <span className="font-mono font-semibold text-gray-900 dark:text-white shrink-0">
                    {`${seg.value.toLocaleString('vi-VN')} · ${pct}%`}
                  </span>
                )}
              </div>
            )
          })}
        </div>
      </div>

      <FooterSummaryRow footerItems={footerItems} isLoading={isLoading} />
    </div>
  )
}

const SKELETON_BAR_WIDTHS = [76, 52, 88, 42, 64]

export function SimpleHorizontalBarCard({
  title,
  items,
  footerItems,
  actionLabel,
  actionTo,
  isLoading,
}: {
  title: string
  items: SimpleBarItem[]
  footerItems?: Array<{ label: string; value: string }>
  actionLabel?: string
  actionTo?: string
  isLoading: boolean
}) {
  return (
    <div className="h-full bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl p-5 shadow-xs flex flex-col justify-between gap-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-gray-900 dark:text-white">{title}</h2>
        {actionLabel && actionTo && (
          <Link
            to={actionTo}
            className="text-xs font-semibold text-[#007b8b] dark:text-[#00c4de] hover:underline shrink-0"
          >
            {actionLabel}
          </Link>
        )}
      </div>

      <div className="space-y-4 my-auto py-1">
        {items.map((item, idx) => {
          const pct = Math.min(100, Math.max(0, item.percent))
          const skeletonWidth = SKELETON_BAR_WIDTHS[idx % SKELETON_BAR_WIDTHS.length]
          const widthPct = isLoading ? skeletonWidth : pct > 0 ? Math.max(1.5, pct) : 0

          return (
            <div key={item.label} className="space-y-1.5">
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="font-medium text-gray-700 dark:text-gray-300 truncate">
                  {item.label}
                </span>
                {isLoading ? (
                  <span className="h-3.5 w-12 rounded bg-gray-100 dark:bg-white/10 animate-pulse shrink-0" />
                ) : (
                  <span className="font-mono font-bold text-gray-900 dark:text-white shrink-0">
                    {item.displayValue}
                  </span>
                )}
              </div>

              <div
                className={`h-2.5 w-full rounded-full bg-gray-100 dark:bg-white/10 overflow-hidden ${
                  isLoading ? 'animate-pulse' : ''
                }`}
              >
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    isLoading
                      ? 'bg-gray-200/90 dark:bg-white/15'
                      : item.color
                        ? ''
                        : 'bg-[#007b8b] dark:bg-[#00c4de]'
                  }`}
                  style={{
                    width: `${widthPct}%`,
                    ...(!isLoading && item.color ? { backgroundColor: item.color } : {}),
                  }}
                />
              </div>
            </div>
          )
        })}
      </div>

      <FooterSummaryRow footerItems={footerItems} isLoading={isLoading} />
    </div>
  )
}

type ClassifierMetricKey = 'top1Accuracy' | 'macroF1' | 'top5Accuracy'

function normalizeScorePct(metricKey: ClassifierMetricKey, raw: number | null): number {
  if (raw === null || Number.isNaN(raw)) return 0
  if (metricKey === 'macroF1') {
    return raw <= 1 ? raw * 100 : raw
  }
  return raw <= 1 && raw > 0 ? raw * 100 : raw
}

function formatYAxisTick(metricKey: ClassifierMetricKey, pctVal: number): string {
  if (metricKey === 'macroF1') {
    return (pctVal / 100).toFixed(2)
  }
  return `${Math.round(pctVal)}%`
}

export function ClassifierVersionsChartCard({
  title,
  versions,
  isLoading,
  error,
  actionLabel,
  actionTo,
  onSelectVersion,
  labels,
}: {
  title: string
  versions: ClassifierVersionMetricPoint[]
  isLoading: boolean
  error: boolean
  actionLabel: string
  actionTo: string
  onSelectVersion: (versionId: number) => void
  labels: {
    active: string
    loading: string
    empty: string
    unavailable: string
  }
}) {
  const { t } = useTranslation('ops')
  const [selectedMetric, setSelectedMetric] = useState<ClassifierMetricKey>('top1Accuracy')

  const metricTabs: Array<{ key: ClassifierMetricKey; label: string; apiName: string }> = [
    { key: 'top1Accuracy', label: t('ops:mgmt_i18n.metric_top1_accuracy'), apiName: 'top1_accuracy' },
    { key: 'macroF1', label: t('ops:mgmt_i18n.metric_macro_f1'), apiName: 'macro_f1' },
    { key: 'top5Accuracy', label: t('ops:mgmt_i18n.metric_top5_accuracy'), apiName: 'top5_accuracy' },
  ]

  const currentTab = metricTabs.find((m) => m.key === selectedMetric) || metricTabs[0]
  const gridSteps = [100, 75, 50, 25, 0]

  return (
    <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl p-5 shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-sm font-bold text-gray-900 dark:text-white">{title}</h2>

          <div className="inline-flex items-center p-0.5 rounded-lg bg-gray-100 dark:bg-white/5 border border-gray-200/80 dark:border-white/10">
            {metricTabs.map((tab) => {
              const active = tab.key === selectedMetric
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setSelectedMetric(tab.key)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-[#0A171C] text-[#007b8b] dark:text-[#00c4de] shadow-2xs'
                      : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
                  }`}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>
        </div>

        <Link
          to={actionTo}
          className="text-xs font-semibold text-[#007b8b] dark:text-[#00c4de] hover:underline shrink-0"
        >
          {actionLabel}
        </Link>
      </div>

      {isLoading ? (
        <div className="w-full overflow-x-auto pt-2 animate-pulse" aria-label={labels.loading}>
          <div className="min-w-[520px]">
            <div className="flex items-stretch gap-3">
              <div className="h-48 flex flex-col justify-between shrink-0 py-0.5">
                {gridSteps.map((step) => (
                  <span key={step} className="h-3 w-8 rounded bg-gray-100 dark:bg-white/10" />
                ))}
              </div>
              <div className="flex-1 flex flex-col">
                <div className="relative h-48">
                  {gridSteps.map((step) => (
                    <div
                      key={step}
                      className="absolute inset-x-0 border-t border-gray-100 dark:border-white/5"
                      style={{ top: `${100 - step}%` }}
                    />
                  ))}
                  <div className="relative h-full grid grid-cols-5 gap-4 px-4 items-end">
                    {[68, 52, 76, 61, 82].map((barHeight, idx) => (
                      <div key={idx} className="h-full flex flex-col items-center justify-end gap-1.5">
                        <span className="h-3 w-10 rounded bg-gray-100 dark:bg-white/10" />
                        <div
                          className="w-full max-w-[52px] rounded-t-md bg-gray-200/80 dark:bg-white/10"
                          style={{ height: `${barHeight}%` }}
                        />
                      </div>
                    ))}
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-5 gap-4 px-4">
                  {[0, 1, 2, 3, 4].map((idx) => (
                    <div key={idx} className="flex flex-col items-center gap-1.5">
                      <span className="h-3.5 w-20 rounded bg-gray-100 dark:bg-white/10" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : error ? (
        <div className="py-12 text-center text-xs text-gray-400">{labels.unavailable}</div>
      ) : versions.length === 0 ? (
        <div className="py-12 text-center text-xs text-gray-400">{labels.empty}</div>
      ) : (
        <div className="w-full overflow-x-auto pt-2">
          <div className="min-w-[520px]">
            <div className="flex items-stretch gap-3">
              {/* Y-Axis Ticks */}
              <div className="h-48 flex flex-col justify-between text-right text-[11px] font-mono text-gray-400 select-none shrink-0 py-0">
                {gridSteps.map((step) => (
                  <span key={step} className="leading-none">
                    {formatYAxisTick(selectedMetric, step)}
                  </span>
                ))}
              </div>

              {/* Plot Area + Columns */}
              <div className="flex-1 flex flex-col">
                <div className="relative h-48">
                  {/* Horizontal Gridlines */}
                  {gridSteps.map((step) => (
                    <div
                      key={step}
                      style={{ bottom: `${step}%` }}
                      className={`absolute left-0 right-0 border-t ${
                        step === 0
                          ? 'border-gray-200 dark:border-white/15'
                          : 'border-gray-100 dark:border-white/5'
                      }`}
                    />
                  ))}

                  {/* Columns */}
                  <div
                    className="relative z-10 h-full grid items-end gap-3 sm:gap-5 px-2 sm:px-4"
                    style={{
                      gridTemplateColumns: `repeat(${versions.length}, minmax(0, 1fr))`,
                    }}
                  >
                    {versions.map((ver) => {
                      const rawVal = ver[selectedMetric]
                      const pct = rawVal !== null ? Math.min(100, Math.max(0, normalizeScorePct(selectedMetric, rawVal))) : 0
                      const displayText =
                        rawVal !== null ? formatMetricValue(currentTab.apiName, rawVal) : '—'

                      return (
                        <button
                          key={ver.id}
                          type="button"
                          onClick={() => onSelectVersion(ver.id)}
                          className="h-full flex flex-col justify-end items-center gap-1.5 group cursor-pointer"
                        >
                          <span
                            className={`text-xs font-mono font-bold transition-colors ${
                              ver.isActive
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-gray-900 dark:text-white'
                            }`}
                          >
                            {displayText}
                          </span>
                          <div
                            className={`w-10 sm:w-12 rounded-t-lg transition-all duration-300 group-hover:opacity-85 ${
                              ver.isActive
                                ? 'bg-emerald-500'
                                : rawVal !== null
                                  ? 'bg-[#007b8b] dark:bg-[#00c4de]'
                                  : 'bg-gray-200 dark:bg-white/10'
                            }`}
                            style={{
                              height: rawVal !== null ? `${Math.max(3, pct)}%` : '2px',
                            }}
                          />
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* X-Axis Labels */}
                <div
                  className="grid gap-3 sm:gap-5 px-2 sm:px-4 pt-2.5"
                  style={{
                    gridTemplateColumns: `repeat(${versions.length}, minmax(0, 1fr))`,
                  }}
                >
                  {versions.map((ver) => (
                    <button
                      key={ver.id}
                      type="button"
                      onClick={() => onSelectVersion(ver.id)}
                      className="flex flex-col items-center gap-1 min-w-0 cursor-pointer hover:opacity-80"
                    >
                      <span
                        className={`text-xs font-mono truncate max-w-full ${
                          ver.isActive
                            ? 'font-bold text-gray-900 dark:text-white'
                            : 'font-medium text-gray-600 dark:text-gray-400'
                        }`}
                        title={ver.versionTag}
                      >
                        {ver.versionTag}
                      </span>
                      {ver.isActive && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 leading-none">
                          {labels.active}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
