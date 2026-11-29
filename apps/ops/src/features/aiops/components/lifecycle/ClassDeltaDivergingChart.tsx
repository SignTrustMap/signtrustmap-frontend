import { useState, useMemo } from 'react'
import type { ClassEvaluationDeltaItem } from '@/api/services/aiops.service'

interface ClassDeltaDivergingChartProps {
  classDeltas: ClassEvaluationDeltaItem[]
  loading?: boolean
  selectedClassIndex?: number
  onSelectClass: (item: ClassEvaluationDeltaItem, changeType: 'improved' | 'regressed') => void
}

type MetricKey = 'delta_acc' | 'delta_f1'

export function ClassDeltaDivergingChart({
  classDeltas,
  loading = false,
  selectedClassIndex,
  onSelectClass,
}: ClassDeltaDivergingChartProps) {
  const [metricKey, setMetricKey] = useState<MetricKey>('delta_acc')
  const [topLimit, setTopLimit] = useState<number>(15)

  const changedRows = useMemo(() => {
    return classDeltas
      .filter((item) => Math.abs(item[metricKey]) > 1e-6)
      .sort((a, b) => Math.abs(b[metricKey]) - Math.abs(a[metricKey]))
  }, [classDeltas, metricKey])

  const visibleRows = useMemo(() => {
    const sliced = topLimit > 0 ? changedRows.slice(0, topLimit) : changedRows
    return [...sliced].sort((a, b) => b[metricKey] - a[metricKey])
  }, [changedRows, topLimit, metricKey])

  const maxAbs = useMemo(() => {
    if (visibleRows.length === 0) return 1
    return Math.max(...visibleRows.map((r) => Math.abs(r[metricKey])), 0.0001)
  }, [visibleRows, metricKey])

  const formatDelta = (val: number) => {
    const prefix = val > 0 ? '+' : ''
    return metricKey === 'delta_acc' ? `${prefix}${val.toFixed(2)}%` : `${prefix}${val.toFixed(4)}`
  }

  const formatScore = (val: number) => {
    return metricKey === 'delta_acc' ? `${val.toFixed(1)}%` : val.toFixed(3)
  }

  return (
    <div className="h-full p-4 sm:p-5 rounded-xl border border-[#E8E4E3] dark:border-white/10 bg-white dark:bg-[#0A171C] shadow-xs space-y-3 text-left flex flex-col">
      {/* Row 1: Title & Controls */}
      <div className="min-h-[32px] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h4 className="text-sm font-bold text-gray-900 dark:text-white">
            Per-Class Delta
          </h4>
          <span className="px-1.5 py-0.5 rounded text-[11px] font-mono font-bold bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-300">
            {changedRows.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex items-center p-0.5 rounded-lg bg-gray-100 dark:bg-white/5 border border-gray-200/80 dark:border-white/10 text-[11px] font-mono">
            <button
              type="button"
              onClick={() => setMetricKey('delta_acc')}
              className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                metricKey === 'delta_acc'
                  ? 'bg-white dark:bg-[#0A171C] text-[#007b8b] dark:text-[#00c4de] font-bold shadow-2xs'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              Accuracy
            </button>
            <button
              type="button"
              onClick={() => setMetricKey('delta_f1')}
              className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                metricKey === 'delta_f1'
                  ? 'bg-white dark:bg-[#0A171C] text-[#007b8b] dark:text-[#00c4de] font-bold shadow-2xs'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              F1
            </button>
          </div>

          <div className="inline-flex items-center p-0.5 rounded-lg bg-gray-100 dark:bg-white/5 border border-gray-200/80 dark:border-white/10 text-[11px] font-mono">
            {[15, 20].map((lim) => (
              <button
                key={lim}
                type="button"
                onClick={() => setTopLimit(lim)}
                className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                  topLimit === lim
                    ? 'bg-white dark:bg-[#0A171C] text-gray-900 dark:text-white font-bold shadow-2xs'
                    : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                {lim}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Loading Skeleton / Empty State / Chart */}
      {loading ? (
        <div className="flex-1 flex flex-col space-y-2 animate-pulse">
          <div className="h-7 border-b border-gray-100 dark:border-white/10" />
          <div className="space-y-2 pt-1">
            {Array.from({ length: 10 }).map((_, idx) => (
              <div
                key={idx}
                className="grid grid-cols-[minmax(100px,1fr)_1.5fr_108px] items-center gap-2.5 px-2 py-1.5"
              >
                <div className="space-y-1.5">
                  <div className="h-3 w-14 rounded bg-gray-100 dark:bg-white/10" />
                  <div className="h-2.5 w-24 rounded bg-gray-100 dark:bg-white/5" />
                </div>
                <div className="h-3 rounded bg-gray-100 dark:bg-white/10" />
                <div className="space-y-1 flex flex-col items-end">
                  <div className="h-3 w-14 rounded bg-gray-100 dark:bg-white/10" />
                  <div className="h-2.5 w-20 rounded bg-gray-100 dark:bg-white/5" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : visibleRows.length === 0 ? (
        <div className="flex-1 min-h-[260px] flex items-center justify-center p-8 rounded-lg border border-dashed border-gray-200 dark:border-white/10 text-xs font-mono text-gray-400 text-center">
          Không có dữ liệu
        </div>
      ) : (
        <div className="flex-1 flex flex-col space-y-1.5">
          {/* Row 2: Aligned Sub-Header */}
          <div className="h-7 grid grid-cols-[minmax(100px,1fr)_1.5fr_108px] items-center gap-2.5 px-2 text-[11px] font-mono text-gray-500 dark:text-gray-400 border-b border-gray-100 dark:border-white/10">
            <span>Class</span>
            <div className="relative flex items-center justify-center">
              <span className="text-gray-400">0</span>
            </div>
            <span className="text-right">Delta</span>
          </div>

          {/* Bars (no artificial height clipping so it stretches cleanly alongside Confusion Matrix) */}
          <div className="space-y-0.5">
            {visibleRows.map((item) => {
              const delta = item[metricKey]
              const isPos = delta > 0
              const widthPct = Math.min(100, (Math.abs(delta) / maxAbs) * 100)
              const beforeVal = metricKey === 'delta_acc' ? item.before_acc : item.before_f1
              const afterVal = metricKey === 'delta_acc' ? item.after_acc : item.after_f1
              const isSelected = selectedClassIndex === item.class_index

              return (
                <button
                  key={item.class_index}
                  type="button"
                  onClick={() => onSelectClass(item, isPos ? 'improved' : 'regressed')}
                  title={`${item.sign_code} - ${item.class_name} | ${formatScore(beforeVal)} -> ${formatScore(afterVal)} | n=${item.test_sample_count}`}
                  className={`w-full grid grid-cols-[minmax(100px,1fr)_1.5fr_108px] items-center gap-2.5 px-2 py-1 rounded-lg text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#007b8b]/10 dark:bg-[#00c4de]/15 ring-1 ring-[#007b8b]/40 dark:ring-[#00c4de]/40'
                      : 'hover:bg-gray-50 dark:hover:bg-white/[0.03]'
                  }`}
                >
                  <div className="min-w-0 leading-tight">
                    <div className="text-xs font-mono font-bold text-gray-900 dark:text-white truncate">
                      {item.sign_code}
                    </div>
                    <div className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                      {item.class_name}
                    </div>
                  </div>

                  <div className="relative h-4 flex items-center">
                    <div className="absolute left-1/2 top-0 bottom-0 w-px bg-gray-300 dark:bg-white/20" />
                    <div className="w-1/2 h-3 flex justify-end pr-0.5">
                      {!isPos && (
                        <div
                          style={{ width: `${widthPct}%` }}
                          className="h-full rounded-l bg-rose-500/85 dark:bg-rose-500 transition-all"
                        />
                      )}
                    </div>
                    <div className="w-1/2 h-3 flex justify-start pl-0.5">
                      {isPos && (
                        <div
                          style={{ width: `${widthPct}%` }}
                          className="h-full rounded-r bg-emerald-500/85 dark:bg-emerald-500 transition-all"
                        />
                      )}
                    </div>
                  </div>

                  <div className="text-right font-mono shrink-0">
                    <div
                      className={`text-xs font-bold leading-tight ${
                        isPos
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {formatDelta(delta)}
                    </div>
                    <div className="text-[10px] text-gray-400 leading-tight whitespace-nowrap">
                      {formatScore(beforeVal)} <span className="mx-0.5">→</span> {formatScore(afterVal)}
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
