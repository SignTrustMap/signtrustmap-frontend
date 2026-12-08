import { useTranslation } from 'react-i18next'
import type { RebuildPhaseItem } from '@/api/services/aiops.service'

interface RebuildPipelineStepperProps {
  phases?: RebuildPhaseItem[]
  title?: string
  compact?: boolean
}

function formatElapsedMs(ms: number | undefined | null): string {
  if (ms === undefined || ms === null || Number.isNaN(ms)) return '-'
  if (ms >= 1000) return `${(ms / 1000).toFixed(2)} s`
  return `${ms.toFixed(1)} ms`
}

function formatItemValue(value: string | number | boolean | null, unit?: string | null): string {
  if (value === null || value === undefined || value === '') return '-'
  const formatted = typeof value === 'number' ? value.toLocaleString() : String(value)
  return unit ? `${formatted} ${unit}` : formatted
}

export function RebuildPipelineStepper({
  phases,
  title,
  compact = false,
}: RebuildPipelineStepperProps) {
  const { t } = useTranslation()
  const resolvedTitle = title ?? t('ops:aiops_life.pipeline_title')

  if (!phases || phases.length === 0) {
    return null
  }

  const totalMs = phases.reduce((sum, p) => sum + (Number(p.elapsed_ms) || 0), 0)

  return (
    <div className="space-y-3 text-left">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-xs font-bold font-mono uppercase tracking-wider text-gray-500 dark:text-gray-400">
          {resolvedTitle}
        </h4>
        <span className="text-xs font-mono text-gray-500 dark:text-gray-400">
          {t('ops:aiops_life.total_label')} <strong className="text-gray-900 dark:text-white">{formatElapsedMs(totalMs)}</strong>
        </span>
      </div>

      <div className={`grid grid-cols-1 sm:grid-cols-2 ${compact ? 'lg:grid-cols-2' : 'lg:grid-cols-4'} gap-3`}>
        {phases.map((phase, idx) => {
          const isCompleted = phase.status?.toUpperCase() === 'COMPLETED'
          return (
            <div
              key={`${phase.phase}-${idx}`}
              className="p-3.5 rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50/60 dark:bg-[#061115] flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                  <span className="font-bold text-[#007b8b] dark:text-[#00c4de]">
                    {t('ops:aiops_life.step_number', { step: idx + 1 })}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                        isCompleted
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                          : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                      }`}
                    >
                      {isCompleted ? t('ops:aiops_life.completed') : phase.status}
                    </span>
                    <span className="text-gray-500 dark:text-gray-400 font-semibold">
                      {formatElapsedMs(phase.elapsed_ms)}
                    </span>
                  </div>
                </div>

                <div className="text-xs font-bold text-gray-900 dark:text-white leading-snug">
                  {phase.label || phase.phase}
                </div>
              </div>

              {phase.items && phase.items.length > 0 && (
                <div className="pt-2.5 border-t border-gray-200/70 dark:border-white/10 space-y-1.5">
                  {phase.items.map((item, itemIdx) => (
                    <div
                      key={`${item.key}-${itemIdx}`}
                      className="flex items-baseline justify-between gap-2 text-[11px] font-mono"
                    >
                      <span className="text-gray-500 dark:text-gray-400 truncate">
                        {item.label}
                      </span>
                      <span className="font-bold text-gray-900 dark:text-white shrink-0">
                        {formatItemValue(item.value, item.unit)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
