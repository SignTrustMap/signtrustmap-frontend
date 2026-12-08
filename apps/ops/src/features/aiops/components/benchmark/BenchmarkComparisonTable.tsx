import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type {
  ALBenchmarkBaselineMetrics,
  ALBenchmarkRoundPoint,
} from '@/api/services/aiops.service'

interface BenchmarkComparisonTableProps {
  baseline?: ALBenchmarkBaselineMetrics | null
  strategies: Record<string, ALBenchmarkRoundPoint[]>
}

type SortKey =
  | 'name'
  | 'top1'
  | 'delta'
  | 'top5'
  | 'macro_f1'
  | 'coverage'
  | 'latency'

const HYBRID_STRATEGY_NAME = 'Hybrid FDAL + R3-CEC'

interface ComparisonRow {
  name: string
  isHybrid: boolean
  isDeterministic: boolean
  top1Mean: number
  top1Std: number
  deltaVsBase: number
  top5Mean: number
  top5Std: number
  macroF1Mean: number
  macroF1Std: number
  classCoverage: number
  selectionLatencyMs: number
}

export function BenchmarkComparisonTable({
  baseline,
  strategies,
}: BenchmarkComparisonTableProps) {
  const { t } = useTranslation('ops')
  const [sortKey, setSortKey] = useState<SortKey>('top1')
  const [sortAsc, setSortAsc] = useState(false)

  const baseTop1 = baseline?.top1_accuracy ?? 0

  const rows: ComparisonRow[] = useMemo(() => {
    return Object.entries(strategies).map(([name, points]) => {
      const sortedPts = [...points].sort((a, b) => a.round - b.round)
      const finalPt = sortedPts[sortedPts.length - 1]
      const r0Top1 = sortedPts[0]?.top1_acc_mean ?? baseTop1
      const effBaseTop1 = baseline?.top1_accuracy ?? r0Top1
      const top1Mean = finalPt?.top1_acc_mean ?? 0
      const top1Std = finalPt?.top1_acc_std ?? 0
      const top5Std = finalPt?.top5_acc_std ?? 0
      const f1Std = finalPt?.macro_f1_std ?? 0

      return {
        name,
        isHybrid: name === HYBRID_STRATEGY_NAME,
        isDeterministic: top1Std === 0 && top5Std === 0 && f1Std === 0,
        top1Mean,
        top1Std,
        deltaVsBase: top1Mean - effBaseTop1,
        top5Mean: finalPt?.top5_acc_mean ?? 0,
        top5Std,
        macroF1Mean: finalPt?.macro_f1_mean ?? 0,
        macroF1Std: f1Std,
        classCoverage: finalPt?.class_coverage_mean ?? 0,
        selectionLatencyMs: finalPt?.selection_latency_ms ?? 0,
      }
    })
  }, [strategies, baseline, baseTop1])

  const bestValues = useMemo(() => {
    if (rows.length === 0) return null
    return {
      top1: Math.max(...rows.map((r) => r.top1Mean)),
      top5: Math.max(...rows.map((r) => r.top5Mean)),
      macroF1: Math.max(...rows.map((r) => r.macroF1Mean)),
      coverage: Math.max(...rows.map((r) => r.classCoverage)),
    }
  }, [rows])

  const sortedRows = useMemo(() => {
    const copy = [...rows]
    copy.sort((a, b) => {
      let cmp = 0
      if (sortKey === 'name') cmp = a.name.localeCompare(b.name)
      else if (sortKey === 'top1') cmp = a.top1Mean - b.top1Mean
      else if (sortKey === 'delta') cmp = a.deltaVsBase - b.deltaVsBase
      else if (sortKey === 'top5') cmp = a.top5Mean - b.top5Mean
      else if (sortKey === 'macro_f1') cmp = a.macroF1Mean - b.macroF1Mean
      else if (sortKey === 'coverage') cmp = a.classCoverage - b.classCoverage
      else if (sortKey === 'latency') cmp = a.selectionLatencyMs - b.selectionLatencyMs
      return sortAsc ? cmp : -cmp
    })
    return copy
  }, [rows, sortKey, sortAsc])

  function handleSort(key: SortKey) {
    if (sortKey === key) {
      setSortAsc((prev) => !prev)
    } else {
      setSortKey(key)
      setSortAsc(key === 'name' || key === 'latency')
    }
  }

  const columns: Array<{ key: SortKey; label: string; alignRight?: boolean }> = [
    { key: 'name', label: t('mlops.al_benchmark.col_strategy') },
    { key: 'top1', label: t('ops:aiops_core.al_col_top1'), alignRight: true },
    { key: 'delta', label: t('ops:aiops_core.al_col_delta'), alignRight: true },
    { key: 'top5', label: t('ops:aiops_core.al_col_top5'), alignRight: true },
    { key: 'macro_f1', label: t('ops:aiops_core.al_col_macro_f1'), alignRight: true },
    { key: 'coverage', label: t('ops:aiops_core.al_col_coverage'), alignRight: true },
    { key: 'latency', label: t('ops:aiops_core.al_col_latency'), alignRight: true },
  ]

  return (
    <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-xl shadow-xs overflow-hidden">
      <div className="px-4 sm:px-5 py-3.5 border-b border-gray-100 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-gray-900 dark:text-white">
          {t('mlops.al_benchmark.table_title')}
        </h3>
        {baseline && (
          <div className="text-xs font-mono text-gray-500 dark:text-gray-400">
            {t('mlops.al_benchmark.baseline_r0')}:{' '}
            <strong className="text-gray-900 dark:text-white">
              {baseline.top1_accuracy.toFixed(2)}%
            </strong>
          </div>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-gray-100 dark:border-white/10 bg-gray-50/70 dark:bg-[#061115] text-[11px] font-mono uppercase text-gray-500 dark:text-gray-400">
              {columns.map((col) => (
                <th
                  key={col.key}
                  onClick={() => handleSort(col.key)}
                  className={`px-4 py-2.5 font-bold cursor-pointer select-none hover:text-gray-900 dark:hover:text-white whitespace-nowrap ${
                    col.alignRight ? 'text-right' : 'text-left'
                  }`}
                >
                  {col.label}
                  {sortKey === col.key ? (sortAsc ? ' ↑' : ' ↓') : ''}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100 dark:divide-white/5 font-mono">
            {baseline && (
              <tr className="bg-gray-50/40 dark:bg-white/[0.02] text-gray-500 dark:text-gray-400">
                <td className="px-4 py-2.5 font-sans font-semibold whitespace-nowrap">
                  {t('mlops.al_benchmark.baseline_r0')}
                </td>
                <td className="px-4 py-2.5 text-right">{baseline.top1_accuracy.toFixed(2)}%</td>
                <td className="px-4 py-2.5 text-right">0.00%</td>
                <td className="px-4 py-2.5 text-right">{baseline.top5_accuracy.toFixed(2)}%</td>
                <td className="px-4 py-2.5 text-right">{baseline.macro_f1.toFixed(4)}</td>
                <td className="px-4 py-2.5 text-right">0.0</td>
                <td className="px-4 py-2.5 text-right">{baseline.latency_ms.toFixed(2)} ms</td>
              </tr>
            )}

            {sortedRows.map((row) => (
              <tr
                key={row.name}
                className={
                  row.isHybrid
                    ? 'bg-[#007b8b]/5 dark:bg-[#00c4de]/10'
                    : 'hover:bg-gray-50/60 dark:hover:bg-white/[0.02]'
                }
              >
                <td className="px-4 py-2.5 font-sans whitespace-nowrap">
                  <div className="flex items-center gap-2">
                    <span
                      className={
                        row.isHybrid
                          ? 'font-bold text-[#007b8b] dark:text-[#00c4de]'
                          : 'font-semibold text-gray-900 dark:text-white'
                      }
                    >
                      {row.name}
                    </span>
                    {row.isDeterministic && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-gray-100 dark:bg-white/10 text-gray-500 dark:text-gray-400">
                        {t('mlops.al_benchmark.deterministic_tag')}
                      </span>
                    )}
                  </div>
                </td>

                <td
                  className={`px-4 py-2.5 text-right whitespace-nowrap ${
                    bestValues && row.top1Mean === bestValues.top1
                      ? 'font-bold text-gray-900 dark:text-white'
                      : 'text-gray-700 dark:text-gray-300'
                  }`}
                >
                  {row.top1Mean.toFixed(2)}% ± {row.top1Std.toFixed(2)}%
                </td>

                <td
                  className={`px-4 py-2.5 text-right font-bold whitespace-nowrap ${
                    row.deltaVsBase > 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : row.deltaVsBase < 0
                        ? 'text-red-500'
                        : 'text-gray-500'
                  }`}
                >
                  {row.deltaVsBase >= 0 ? `+${row.deltaVsBase.toFixed(2)}%` : `${row.deltaVsBase.toFixed(2)}%`}
                </td>

                <td
                  className={`px-4 py-2.5 text-right whitespace-nowrap ${
                    bestValues && row.top5Mean === bestValues.top5
                      ? 'font-bold text-gray-900 dark:text-white'
                      : 'text-gray-700 dark:text-gray-300'
                  }`}
                >
                  {row.top5Mean.toFixed(2)}% ± {row.top5Std.toFixed(2)}%
                </td>

                <td
                  className={`px-4 py-2.5 text-right whitespace-nowrap ${
                    bestValues && row.macroF1Mean === bestValues.macroF1
                      ? 'font-bold text-gray-900 dark:text-white'
                      : 'text-gray-700 dark:text-gray-300'
                  }`}
                >
                  {row.macroF1Mean.toFixed(4)} ± {row.macroF1Std.toFixed(4)}
                </td>

                <td
                  className={`px-4 py-2.5 text-right whitespace-nowrap ${
                    bestValues && row.classCoverage === bestValues.coverage
                      ? 'font-bold text-gray-900 dark:text-white'
                      : 'text-gray-700 dark:text-gray-300'
                  }`}
                >
                  {row.classCoverage.toFixed(1)}
                </td>

                <td className="px-4 py-2.5 text-right text-gray-600 dark:text-gray-400 whitespace-nowrap">
                  {row.selectionLatencyMs.toFixed(2)} ms
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
