import { useTranslation } from 'react-i18next'
import type { OverallMetricDiffItem } from '@/api/services/aiops.service'

interface OverallMetricsDiffStripProps {
  items: OverallMetricDiffItem[]
  loading?: boolean
}

const DEFAULT_PLACEHOLDER_ITEMS: OverallMetricDiffItem[] = [
  { key: 'top1_accuracy', label: 'Top-1 Accuracy', before: Number.NaN, after: Number.NaN, delta: Number.NaN, unit: '%' },
  { key: 'top5_accuracy', label: 'Top-5 Accuracy', before: Number.NaN, after: Number.NaN, delta: Number.NaN, unit: '%' },
]

function formatStatValue(val: number, unit?: string | null): string {
  if (val === undefined || val === null || Number.isNaN(val)) return '-'
  if (unit === '%') return `${val.toFixed(2)}%`
  if (unit === 'ms') return `${val.toFixed(val < 1 ? 4 : 2)} ms`
  return val.toFixed(4)
}

function formatDeltaValue(delta: number, unit?: string | null): string {
  if (delta === undefined || delta === null || Number.isNaN(delta)) return '-'
  const prefix = delta > 0 ? '+' : ''
  if (unit === '%') return `${prefix}${delta.toFixed(2)}%`
  if (unit === 'ms') return `${prefix}${delta.toFixed(Math.abs(delta) < 1 ? 4 : 2)} ms`
  return `${prefix}${delta.toFixed(4)}`
}

export function OverallMetricsDiffStrip({
  items,
  loading,
}: OverallMetricsDiffStripProps) {
  const { t } = useTranslation()

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-gray-100 dark:divide-white/10">
        {[0, 1].map((i) => (
          <div key={i} className="p-4 space-y-2 animate-pulse">
            <div className="h-3 w-24 rounded bg-gray-100 dark:bg-white/10" />
            <div className="h-6 w-20 rounded bg-gray-100 dark:bg-white/10" />
          </div>
        ))}
      </div>
    )
  }

  const rawItems = items && items.length > 0 ? items : DEFAULT_PLACEHOLDER_ITEMS
  const displayItems = rawItems.filter((item) => {
    const keyLower = item.key.toLowerCase()
    const labelLower = item.label.toLowerCase()
    return (
      keyLower !== 'macro_f1' &&
      !keyLower.includes('latency') &&
      !labelLower.includes('macro f1') &&
      !labelLower.includes('eval latency')
    )
  })

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-gray-100 dark:divide-white/10 text-left">
      {displayItems.map((item) => {
        const isLatency = item.key.toLowerCase().includes('latency')
        const hasDelta = item.delta !== undefined && item.delta !== null && !Number.isNaN(item.delta)
        const isZero = !hasDelta || Math.abs(item.delta) < 1e-6
        const isGood = isLatency ? item.delta < 0 : item.delta > 0

        const deltaColorClass = isZero
          ? 'text-gray-400'
          : isGood
          ? 'text-emerald-600 dark:text-emerald-400'
          : 'text-rose-600 dark:text-rose-400'

        const shortLabel =
          item.key === 'latency_ms' ? t('ops:aiops_life.eval_latency_label') : item.label

        return (
          <div key={item.key} className="px-4 py-3.5 space-y-1">
            <div className="text-[11px] font-mono font-semibold text-gray-500 dark:text-gray-400 truncate">
              {shortLabel}
            </div>

            <div className="flex items-baseline gap-2 font-mono">
              <span className="text-xl font-extrabold text-gray-900 dark:text-white">
                {formatStatValue(item.after, item.unit)}
              </span>
              {hasDelta && (
                <span className={`text-xs font-bold ${deltaColorClass}`}>
                  {formatDeltaValue(item.delta, item.unit)}
                </span>
              )}
            </div>

            <div className="text-[11px] font-mono text-gray-400">
              {t('ops:aiops_life.baseline_value', { value: formatStatValue(item.before, item.unit) })}
            </div>
          </div>
        )
      })}
    </div>
  )
}
