import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ALBenchmarkRoundPoint } from '@/api/services/aiops.service'

type CurveMetricKey = 'top1' | 'top5' | 'macro_f1'

interface BenchmarkLearningCurveChartProps {
  strategies: Record<string, ALBenchmarkRoundPoint[]>
}

const HYBRID_STRATEGY_NAME = 'Hybrid FDAL + R3-CEC'

const STRATEGY_COLORS: Record<string, string> = {
  'Hybrid FDAL + R3-CEC': '#00c4de',
  'FDAL + TIMO': '#10b981',
  'R3-CEC + TIMO': '#8b5cf6',
  Coreset: '#f59e0b',
  'Entropy Sampling': '#ec4899',
  'Least Confidence': '#6366f1',
  'Random Sampling': '#94a3b8',
}

const FALLBACK_PALETTE = ['#0ea5e9', '#14b8a6', '#f97316', '#a855f7', '#ef4444', '#64748b']

function getStrategyColor(name: string, idx: number): string {
  return STRATEGY_COLORS[name] || FALLBACK_PALETTE[idx % FALLBACK_PALETTE.length]
}

function getMetricMean(point: ALBenchmarkRoundPoint, metric: CurveMetricKey): number {
  if (metric === 'top1') return point.top1_acc_mean
  if (metric === 'top5') return point.top5_acc_mean
  return point.macro_f1_mean
}

function getMetricStd(point: ALBenchmarkRoundPoint, metric: CurveMetricKey): number {
  if (metric === 'top1') return point.top1_acc_std
  if (metric === 'top5') return point.top5_acc_std
  return point.macro_f1_std
}

function formatMetricVal(val: number, metric: CurveMetricKey): string {
  if (metric === 'macro_f1') return val.toFixed(4)
  return `${val.toFixed(2)}%`
}

export function BenchmarkLearningCurveChart({
  strategies,
}: BenchmarkLearningCurveChartProps) {
  const { t } = useTranslation('ops')
  const [selectedMetric, setSelectedMetric] = useState<CurveMetricKey>('top1')
  const [hiddenStrategies, setHiddenStrategies] = useState<Record<string, boolean>>({})
  const [hoveredBudget, setHoveredBudget] = useState<number | null>(null)

  const strategyNames = useMemo(() => {
    const names = Object.keys(strategies)
    return names.sort((a, b) => {
      if (a === HYBRID_STRATEGY_NAME) return -1
      if (b === HYBRID_STRATEGY_NAME) return 1
      return 0
    })
  }, [strategies])

  const budgets = useMemo(() => {
    const set = new Set<number>()
    for (const name of strategyNames) {
      for (const pt of strategies[name] || []) {
        set.add(pt.cumulative_budget)
      }
    }
    return Array.from(set).sort((a, b) => a - b)
  }, [strategies, strategyNames])

  const visibleNames = useMemo(
    () => strategyNames.filter((n) => !hiddenStrategies[n]),
    [strategyNames, hiddenStrategies]
  )

  const yDomain = useMemo(() => {
    let minVal = Infinity
    let maxVal = -Infinity
    const activeNames = visibleNames.length > 0 ? visibleNames : strategyNames

    for (const name of activeNames) {
      for (const pt of strategies[name] || []) {
        const mean = getMetricMean(pt, selectedMetric)
        const std = getMetricStd(pt, selectedMetric)
        minVal = Math.min(minVal, mean - std)
        maxVal = Math.max(maxVal, mean + std)
      }
    }

    if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
      return { min: 0, max: selectedMetric === 'macro_f1' ? 1 : 100 }
    }

    const span = Math.max(maxVal - minVal, selectedMetric === 'macro_f1' ? 0.02 : 2)
    const pad = span * 0.12
    const min = Math.max(0, minVal - pad)
    const upperCap = selectedMetric === 'macro_f1' ? 1 : 100
    const max = Math.min(upperCap, maxVal + pad)
    return { min, max: max > min ? max : min + 1 }
  }, [strategies, strategyNames, visibleNames, selectedMetric])

  const width = 760
  const height = 300
  const padLeft = 56
  const padRight = 20
  const padTop = 18
  const padBottom = 36
  const plotW = width - padLeft - padRight
  const plotH = height - padTop - padBottom

  const minBudget = budgets[0] ?? 0
  const maxBudget = budgets[budgets.length - 1] ?? 100
  const budgetSpan = Math.max(1, maxBudget - minBudget)

  const xScale = (budget: number) =>
    budgets.length <= 1
      ? padLeft + plotW / 2
      : padLeft + ((budget - minBudget) / budgetSpan) * plotW

  const yScale = (val: number) => {
    const ratio = (val - yDomain.min) / (yDomain.max - yDomain.min)
    return padTop + plotH - ratio * plotH
  }

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map(
    (ratio) => yDomain.min + ratio * (yDomain.max - yDomain.min)
  )

  function toggleStrategy(name: string) {
    setHiddenStrategies((prev) => ({
      ...prev,
      [name]: !prev[name],
    }))
  }

  const activeHoverBudget = hoveredBudget ?? (budgets.length > 0 ? budgets[budgets.length - 1] : null)

  const hoverRows = useMemo(() => {
    if (activeHoverBudget === null) return []
    return visibleNames
      .map((name, idx) => {
        const pt = (strategies[name] || []).find((p) => p.cumulative_budget === activeHoverBudget)
        if (!pt) return null
        return {
          name,
          color: getStrategyColor(name, idx),
          mean: getMetricMean(pt, selectedMetric),
          std: getMetricStd(pt, selectedMetric),
          round: pt.round,
        }
      })
      .filter((r): r is NonNullable<typeof r> => r !== null)
      .sort((a, b) => b.mean - a.mean)
  }, [activeHoverBudget, visibleNames, strategies, selectedMetric])

  const metricTabs: Array<{ key: CurveMetricKey; label: string }> = [
    { key: 'top1', label: t('ops:aiops_core.al_col_top1') },
    { key: 'top5', label: t('ops:aiops_core.al_col_top5') },
    { key: 'macro_f1', label: t('ops:aiops_core.al_col_macro_f1') },
  ]

  return (
    <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-xl p-4 sm:p-5 shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-bold text-gray-900 dark:text-white">
          {t('mlops.al_benchmark.chart_title')}
        </h3>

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
                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* SVG Plot */}
      <div className="w-full overflow-x-auto">
        <div className="min-w-[600px]">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto select-none overflow-visible"
            onMouseLeave={() => setHoveredBudget(null)}
          >
            {/* Horizontal Grid & Y Ticks */}
            {yTicks.map((tick, idx) => {
              const y = yScale(tick)
              return (
                <g key={idx}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={padLeft + plotW}
                    y2={y}
                    stroke="currentColor"
                    className="text-gray-100 dark:text-white/10"
                    strokeWidth={1}
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 3}
                    textAnchor="end"
                    className="fill-gray-400 dark:fill-gray-500 text-[10px] font-mono"
                  >
                    {selectedMetric === 'macro_f1' ? tick.toFixed(2) : `${tick.toFixed(1)}%`}
                  </text>
                </g>
              )
            })}

            {/* X-Axis Grid & Labels */}
            {budgets.map((b) => {
              const x = xScale(b)
              const isHovered = activeHoverBudget === b
              const roundPoint = (strategies[strategyNames[0]] || []).find(
                (p) => p.cumulative_budget === b
              )
              return (
                <g key={b}>
                  <line
                    x1={x}
                    y1={padTop}
                    x2={x}
                    y2={padTop + plotH}
                    stroke="currentColor"
                    className={
                      isHovered
                        ? 'text-[#007b8b]/40 dark:text-[#00c4de]/40'
                        : 'text-gray-100 dark:text-white/5'
                    }
                    strokeDasharray={isHovered ? '3 3' : undefined}
                    strokeWidth={1}
                  />
                  <text
                    x={x}
                    y={padTop + plotH + 16}
                    textAnchor="middle"
                    className="fill-gray-500 dark:fill-gray-400 text-[10px] font-mono font-semibold"
                  >
                    {roundPoint ? `R${roundPoint.round} · ${b}` : b}
                  </text>
                </g>
              )
            })}

            {/* Std Error Bands (only for strategies with std > 0) */}
            {visibleNames.map((name, idx) => {
              const pts = [...(strategies[name] || [])].sort(
                (a, b) => a.cumulative_budget - b.cumulative_budget
              )
              if (pts.length < 2) return null
              const hasStd = pts.some((p) => getMetricStd(p, selectedMetric) > 0)
              if (!hasStd) return null

              const color = getStrategyColor(name, idx)
              const upper = pts
                .map((p) => {
                  const mean = getMetricMean(p, selectedMetric)
                  const std = getMetricStd(p, selectedMetric)
                  return `${xScale(p.cumulative_budget)},${yScale(mean + std)}`
                })
                .join(' ')
              const lower = [...pts]
                .reverse()
                .map((p) => {
                  const mean = getMetricMean(p, selectedMetric)
                  const std = getMetricStd(p, selectedMetric)
                  return `${xScale(p.cumulative_budget)},${yScale(Math.max(0, mean - std))}`
                })
                .join(' ')

              return (
                <polygon
                  key={`${name}-band`}
                  points={`${upper} ${lower}`}
                  fill={color}
                  fillOpacity={name === HYBRID_STRATEGY_NAME ? 0.14 : 0.06}
                />
              )
            })}

            {/* Strategy Lines & Points */}
            {visibleNames.map((name, idx) => {
              const pts = [...(strategies[name] || [])].sort(
                (a, b) => a.cumulative_budget - b.cumulative_budget
              )
              if (pts.length === 0) return null
              const color = getStrategyColor(name, idx)
              const isHybrid = name === HYBRID_STRATEGY_NAME
              const pathD = pts
                .map(
                  (p, pIdx) =>
                    `${pIdx === 0 ? 'M' : 'L'} ${xScale(p.cumulative_budget)} ${yScale(
                      getMetricMean(p, selectedMetric)
                    )}`
                )
                .join(' ')

              return (
                <g key={name}>
                  <path
                    d={pathD}
                    fill="none"
                    stroke={color}
                    strokeWidth={isHybrid ? 3 : 1.75}
                    strokeOpacity={isHybrid ? 1 : 0.8}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                  {pts.map((p) => {
                    const cx = xScale(p.cumulative_budget)
                    const cy = yScale(getMetricMean(p, selectedMetric))
                    const isActivePt = activeHoverBudget === p.cumulative_budget
                    return (
                      <circle
                        key={`${name}-${p.round}`}
                        cx={cx}
                        cy={cy}
                        r={isActivePt ? (isHybrid ? 5 : 4) : isHybrid ? 3.5 : 2.5}
                        fill={color}
                        stroke="white"
                        strokeWidth={1.2}
                      />
                    )
                  })}
                </g>
              )
            })}

            {/* Invisible hover columns for smooth budget scrubbing */}
            {budgets.map((b, idx) => {
              const x = xScale(b)
              const prevX = idx > 0 ? xScale(budgets[idx - 1]) : padLeft
              const nextX = idx < budgets.length - 1 ? xScale(budgets[idx + 1]) : padLeft + plotW
              const leftBound = idx === 0 ? padLeft : (prevX + x) / 2
              const rightBound = idx === budgets.length - 1 ? padLeft + plotW : (x + nextX) / 2
              return (
                <rect
                  key={`hover-${b}`}
                  x={leftBound}
                  y={padTop}
                  width={Math.max(8, rightBound - leftBound)}
                  height={plotH}
                  fill="transparent"
                  className="cursor-crosshair"
                  onMouseEnter={() => setHoveredBudget(b)}
                />
              )
            })}
          </svg>
        </div>
      </div>

      {/* Interactive Legend */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        {strategyNames.map((name, idx) => {
          const hidden = Boolean(hiddenStrategies[name])
          const color = getStrategyColor(name, idx)
          const isHybrid = name === HYBRID_STRATEGY_NAME
          return (
            <button
              key={name}
              type="button"
              onClick={() => toggleStrategy(name)}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono flex items-center gap-2 transition-opacity cursor-pointer ${
                hidden
                  ? 'opacity-40 border-gray-200 dark:border-white/10 text-gray-500'
                  : isHybrid
                    ? 'border-[#007b8b]/40 dark:border-[#00c4de]/40 bg-[#007b8b]/5 dark:bg-[#00c4de]/10 text-gray-900 dark:text-white font-bold'
                    : 'border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: color }}
              />
              <span>{name}</span>
            </button>
          )
        })}
      </div>

      {/* Selected Budget Breakdown Strip */}
      {activeHoverBudget !== null && hoverRows.length > 0 && (
        <div className="pt-3 border-t border-gray-100 dark:border-white/10 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] font-mono">
          <span className="font-bold text-gray-500 dark:text-gray-400">
            R{hoverRows[0].round} · {activeHoverBudget} {t('mlops.al_samples_unit')}:
          </span>
          {hoverRows.map((row) => (
            <span key={row.name} className="inline-flex items-center gap-1.5 text-gray-800 dark:text-gray-200">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: row.color }}
              />
              <span className={row.name === HYBRID_STRATEGY_NAME ? 'font-bold' : ''}>
                {row.name}:
              </span>
              <span className="font-bold">
                {formatMetricVal(row.mean, selectedMetric)}
                {row.std > 0
                  ? ` ± ${selectedMetric === 'macro_f1' ? row.std.toFixed(4) : `${row.std.toFixed(2)}%`}`
                  : ''}
              </span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
