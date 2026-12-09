import { useState, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type {
  ClassEvaluationDeltaItem,
  ConfusionDiffItem,
} from '@/api/services/aiops.service'

export interface ConfusionCellSelection {
  trueClassIndex: number
  predClassIndex?: number
  trueSignCode: string
  predSignCode?: string
  changeType: 'all' | 'improved' | 'regressed'
}

interface ConfusionDiffHeatmapProps {
  confusionDiffs: ConfusionDiffItem[]
  classDeltas: ClassEvaluationDeltaItem[]
  loading?: boolean
  selectedCell?: { trueClassIndex: number; predClassIndex?: number } | null
  onSelectCell: (selection: ConfusionCellSelection) => void
}

interface AxisClassNode {
  classIndex: number
  signCode: string
  className: string
  score: number
}

export function ConfusionDiffHeatmap({
  confusionDiffs,
  classDeltas,
  loading = false,
  selectedCell,
  onSelectCell,
}: ConfusionDiffHeatmapProps) {
  const { t } = useTranslation()
  const [topN, setTopN] = useState<number>(15)
  const [hoveredCoords, setHoveredCoords] = useState<{ r: number; c: number } | null>(null)

  const classNameMap = useMemo(() => {
    const map = new Map<number, string>()
    classDeltas.forEach((c) => map.set(c.class_index, c.class_name))
    return map
  }, [classDeltas])

  const axisClasses = useMemo<AxisClassNode[]>(() => {
    if (!confusionDiffs || confusionDiffs.length === 0) return []
    const scoreMap = new Map<number, AxisClassNode>()

    confusionDiffs.forEach((d) => {
      const absDelta = Math.abs(d.delta_count)
      const prevTrue = scoreMap.get(d.true_class_index)
      scoreMap.set(d.true_class_index, {
        classIndex: d.true_class_index,
        signCode: d.true_sign_code,
        className: classNameMap.get(d.true_class_index) || d.true_sign_code,
        score: (prevTrue?.score || 0) + absDelta,
      })

      const prevPred = scoreMap.get(d.pred_class_index)
      scoreMap.set(d.pred_class_index, {
        classIndex: d.pred_class_index,
        signCode: d.pred_sign_code,
        className: classNameMap.get(d.pred_class_index) || d.pred_sign_code,
        score: (prevPred?.score || 0) + absDelta,
      })
    })

    return Array.from(scoreMap.values())
      .sort((a, b) => b.score - a.score || a.classIndex - b.classIndex)
      .slice(0, topN)
  }, [confusionDiffs, classNameMap, topN])

  const diffLookup = useMemo(() => {
    const map = new Map<string, ConfusionDiffItem>()
    confusionDiffs.forEach((d) => {
      map.set(`${d.true_class_index}:${d.pred_class_index}`, d)
    })
    return map
  }, [confusionDiffs])

  const maxAbsDelta = useMemo(() => {
    if (axisClasses.length === 0) return 1
    let maxVal = 1
    axisClasses.forEach((row) => {
      axisClasses.forEach((col) => {
        const cell = diffLookup.get(`${row.classIndex}:${col.classIndex}`)
        if (cell) {
          maxVal = Math.max(maxVal, Math.abs(cell.delta_count))
        }
      })
    })
    return maxVal
  }, [axisClasses, diffLookup])

  const hoveredItem = useMemo(() => {
    if (!hoveredCoords) return null
    const row = axisClasses[hoveredCoords.r]
    const col = axisClasses[hoveredCoords.c]
    if (!row || !col) return null
    const diff = diffLookup.get(`${row.classIndex}:${col.classIndex}`)
    return {
      row,
      col,
      diff,
      isDiagonal: row.classIndex === col.classIndex,
    }
  }, [hoveredCoords, axisClasses, diffLookup])

  return (
    <div className="h-full p-4 sm:p-5 rounded-xl border border-[#E8E4E3] dark:border-white/10 bg-white dark:bg-[#0A171C] shadow-xs space-y-3 text-left flex flex-col">
      {/* Row 1: Title & Controls (aligned horizontally with Per-Class Delta) */}
      <div className="min-h-[32px] flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-bold text-gray-900 dark:text-white">
          {t('ops:aiops_life.confusion_matrix_diff_title')}
        </h4>

        <div className="inline-flex items-center p-0.5 rounded-lg bg-gray-100 dark:bg-white/5 border border-gray-200/80 dark:border-white/10 text-[11px] font-mono">
          {[15, 20].map((lim) => (
            <button
              key={lim}
              type="button"
              onClick={() => setTopN(lim)}
              className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                topN === lim
                  ? 'bg-white dark:bg-[#0A171C] text-gray-900 dark:text-white font-bold shadow-2xs'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              {lim}×{lim}
            </button>
          ))}
        </div>
      </div>

      {/* Loading Skeleton / Empty State / Heatmap */}
      {loading ? (
        <div className="flex-1 flex flex-col space-y-3 animate-pulse">
          <div className="h-7 border-b border-gray-100 dark:border-white/10" />
          <div className="flex-1 min-h-[400px] grid grid-cols-10 gap-1.5 pt-2">
            {Array.from({ length: 100 }).map((_, idx) => (
              <div
                key={idx}
                className="h-7 rounded-[3px] bg-gray-100 dark:bg-white/5"
              />
            ))}
          </div>
        </div>
      ) : axisClasses.length === 0 ? (
        <div className="flex-1 min-h-[260px] flex items-center justify-center p-8 rounded-lg border border-dashed border-gray-200 dark:border-white/10 text-xs font-mono text-gray-400 text-center">
          {t('ops:aiops_life.no_data')}
        </div>
      ) : (
        <div className="flex-1 flex flex-col space-y-2.5">
          {/* Row 2: Positive / Negative Sub-Header (aligned horizontally with Class / Negative / 0 / Positive / Delta) */}
          <div className="h-7 flex items-center justify-between gap-2 text-[11px] font-mono text-gray-500 dark:text-gray-400 border-b border-gray-100 dark:border-white/10">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block" />
                <span>{t('ops:aiops_life.positive')}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-rose-500 inline-block" />
                <span>{t('ops:aiops_life.negative')}</span>
              </span>
            </div>

            {hoveredItem ? (
              <span className="text-gray-700 dark:text-gray-200 truncate">
                {hoveredItem.row.signCode} → {hoveredItem.col.signCode}
                {hoveredItem.diff ? (
                  <>
                    {' · '}
                    {hoveredItem.diff.before_count}→{hoveredItem.diff.after_count}{' '}
                    <strong
                      className={
                        (hoveredItem.isDiagonal
                          ? hoveredItem.diff.delta_count > 0
                          : hoveredItem.diff.delta_count < 0)
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }
                    >
                      {hoveredItem.diff.delta_count > 0
                        ? `+${hoveredItem.diff.delta_count}`
                        : hoveredItem.diff.delta_count}
                    </strong>
                  </>
                ) : null}
              </span>
            ) : (
              <span className="text-gray-400">
                {t('ops:aiops_life.top_n_classes', { count: axisClasses.length })}
              </span>
            )}
          </div>

          {/* Fluid Square-Aligned Grid (fills card width cleanly at 15x15 and expands vertically at 20x20) */}
          <div className="overflow-x-auto pb-1">
            <div
              className="grid w-full gap-0.5 select-none pr-4"
              style={{
                gridTemplateColumns: `80px repeat(${axisClasses.length}, minmax(26px, 1fr))`,
              }}
              onMouseLeave={() => setHoveredCoords(null)}
            >
              <div className="h-14 flex items-end justify-end pr-2 pb-1 text-[10px] font-mono text-gray-400 whitespace-nowrap">
                {t('ops:aiops_life.true_pred_axis')}
              </div>

              {axisClasses.map((col, cIdx) => {
                const isColHovered = hoveredCoords?.c === cIdx
                return (
                  <div
                    key={`col-${col.classIndex}`}
                    title={`${col.signCode} - ${col.className}`}
                    className={`relative h-14 overflow-visible text-[10px] font-mono font-bold transition-colors ${
                      isColHovered
                        ? 'text-[#007b8b] dark:text-[#00c4de]'
                        : 'text-gray-500 dark:text-gray-400'
                    }`}
                  >
                    <span className="absolute bottom-1 left-1/2 -rotate-45 origin-bottom-left whitespace-nowrap">
                      {col.signCode}
                    </span>
                  </div>
                )
              })}

              {axisClasses.map((row, rIdx) => {
                const isRowHovered = hoveredCoords?.r === rIdx
                return (
                  <div key={`row-${row.classIndex}`} className="contents">
                    <div
                      title={`${row.signCode} - ${row.className}`}
                      className={`h-8 flex items-center justify-end pr-2 text-[10px] font-mono font-bold whitespace-nowrap transition-colors ${
                        isRowHovered
                          ? 'text-[#007b8b] dark:text-[#00c4de]'
                          : 'text-gray-600 dark:text-gray-300'
                      }`}
                    >
                      {row.signCode}
                    </div>

                    {axisClasses.map((col, cIdx) => {
                      const diff = diffLookup.get(`${row.classIndex}:${col.classIndex}`)
                      const delta = diff?.delta_count || 0
                      const isDiagonal = row.classIndex === col.classIndex
                      const isPositiveChange = isDiagonal ? delta > 0 : delta < 0
                      const hasChange = delta !== 0

                      const intensity = hasChange
                        ? Math.min(0.88, 0.24 + (Math.abs(delta) / maxAbsDelta) * 0.64)
                        : 0

                      const bgStyle = hasChange
                        ? {
                            backgroundColor: isPositiveChange
                              ? `rgba(16, 185, 129, ${intensity})`
                              : `rgba(244, 63, 94, ${intensity})`,
                          }
                        : undefined

                      const isSelected =
                        selectedCell &&
                        selectedCell.trueClassIndex === row.classIndex &&
                        ((isDiagonal && selectedCell.predClassIndex === undefined) ||
                          (!isDiagonal && selectedCell.predClassIndex === col.classIndex))

                      const isCrosshair = hoveredCoords?.r === rIdx || hoveredCoords?.c === cIdx

                      return (
                        <button
                          key={`cell-${row.classIndex}-${col.classIndex}`}
                          type="button"
                          disabled={!hasChange}
                          onMouseEnter={() => setHoveredCoords({ r: rIdx, c: cIdx })}
                          onClick={() => {
                            if (!hasChange) return
                            onSelectCell({
                              trueClassIndex: row.classIndex,
                              predClassIndex: isDiagonal ? undefined : col.classIndex,
                              trueSignCode: row.signCode,
                              predSignCode: isDiagonal ? undefined : col.signCode,
                              changeType: isDiagonal
                                ? isPositiveChange
                                  ? 'improved'
                                  : 'regressed'
                                : 'all',
                            })
                          }}
                          style={bgStyle}
                          className={`h-8 w-full rounded-[3px] text-[10px] font-mono font-bold flex items-center justify-center transition-all ${
                            hasChange
                              ? 'cursor-pointer text-white shadow-2xs hover:scale-[1.03]'
                              : isCrosshair
                              ? 'bg-gray-100 dark:bg-white/10 cursor-default'
                              : 'bg-gray-50 dark:bg-white/[0.03] cursor-default'
                          } ${
                            isDiagonal && !hasChange
                              ? 'border border-dashed border-gray-300 dark:border-white/20'
                              : 'border border-transparent'
                          } ${
                            isSelected
                              ? 'ring-2 ring-[#007b8b] dark:ring-[#00c4de] z-10'
                              : ''
                          }`}
                        >
                          {hasChange ? (delta > 0 ? `+${delta}` : delta) : ''}
                        </button>
                      )
                    })}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
