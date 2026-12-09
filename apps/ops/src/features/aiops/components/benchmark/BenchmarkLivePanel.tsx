import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type {
  ALBenchmarkProgressEvent,
  RebuildPhaseItem,
} from '@/api/services/aiops.service'

interface BenchmarkLivePanelProps {
  activeRunId: string | null
  status: string
  progressPct: number
  currentStep: ALBenchmarkProgressEvent | null
  phases: RebuildPhaseItem[]
  rawLogs: string[]
  liveError: string | null
  isPollingFallback: boolean
}

const ORDERED_PHASE_KEYS = [
  'LOADING_DATA',
  'LOADING_BASELINES',
  'RUNNING_STRATEGIES',
  'SAVING_EVIDENCE',
] as const

function formatElapsedMs(ms: number | undefined | null): string {
  if (ms === undefined || ms === null || Number.isNaN(ms)) return '—'
  if (ms >= 1000) return `${(ms / 1000).toFixed(2)} s`
  return `${ms.toFixed(1)} ms`
}

export function BenchmarkLivePanel({
  activeRunId,
  status,
  progressPct,
  currentStep,
  phases,
  rawLogs,
  liveError,
  isPollingFallback,
}: BenchmarkLivePanelProps) {
  const { t } = useTranslation('ops')
  const [autoScroll, setAutoScroll] = useState(true)
  const [copied, setCopied] = useState(false)
  const logContainerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (autoScroll && logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight
    }
  }, [rawLogs, autoScroll])

  const phaseMap = new Map(phases.map((p) => [p.phase, p]))
  const clampedPct = Math.min(100, Math.max(0, Number(progressPct) || 0))
  const isRunning = status === 'RUNNING' && !liveError

  const phaseLabels: Record<string, string> = {
    LOADING_DATA: t('mlops.al_benchmark.phase_loading_data'),
    LOADING_BASELINES: t('mlops.al_benchmark.phase_loading_baselines'),
    RUNNING_STRATEGIES: t('mlops.al_benchmark.phase_running_strategies'),
    SAVING_EVIDENCE: t('mlops.al_benchmark.phase_saving_evidence'),
  }

  function handleCopyLogs() {
    if (rawLogs.length === 0) return
    navigator.clipboard.writeText(rawLogs.join('\n'))
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-xl p-4 sm:p-5 shadow-xs space-y-4">
      {/* Header status & progress */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              liveError
                ? 'bg-red-500'
                : isRunning
                  ? 'bg-emerald-500 animate-pulse'
                  : 'bg-[#007b8b] dark:bg-[#00c4de]'
            }`}
          />
          <span className="text-xs font-bold text-gray-900 dark:text-white">
            {liveError
              ? t('mlops.al_benchmark.live_failed')
              : isRunning
                ? t('mlops.al_benchmark.live_running')
                : t('mlops.al_benchmark.live_done')}
          </span>
          {activeRunId && (
            <span className="text-[11px] font-mono text-gray-500 dark:text-gray-400">
              {activeRunId}
            </span>
          )}
          {isPollingFallback && isRunning && (
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20">
              {t('mlops.al_benchmark.polling_mode')}
            </span>
          )}
        </div>

        <span className="text-xs font-mono font-bold text-[#007b8b] dark:text-[#00c4de]">
          {clampedPct.toFixed(1)}%
        </span>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-2 rounded-full bg-gray-100 dark:bg-white/10 overflow-hidden">
        <div
          className={`h-full transition-all duration-300 ${
            liveError ? 'bg-red-500' : 'bg-[#007b8b] dark:bg-[#00c4de]'
          }`}
          style={{ width: `${clampedPct}%` }}
        />
      </div>

      {/* Current Step Telemetry */}
      {currentStep && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-3 py-2 rounded-lg bg-gray-50 dark:bg-[#061115] border border-gray-200/80 dark:border-white/10 text-xs font-mono">
          <span className="font-bold text-gray-900 dark:text-white">
            {currentStep.strategy}
          </span>
          <span className="text-gray-500 dark:text-gray-400">
            {t('ops:aiops_core.al_live_seed', { seed: currentStep.seed })}
          </span>
          <span className="text-gray-500 dark:text-gray-400">
            R{currentStep.round}
          </span>
          <span className="text-gray-700 dark:text-gray-300">
            {t('ops:aiops_core.al_live_top1', { value: Number(currentStep.top1_acc).toFixed(2) })}
          </span>
          <span className="text-gray-700 dark:text-gray-300">
            {t('ops:aiops_core.al_live_top5', { value: Number(currentStep.top5_acc).toFixed(2) })}
          </span>
          <span className="text-gray-700 dark:text-gray-300">
            {t('ops:aiops_core.al_live_f1', { value: Number(currentStep.macro_f1).toFixed(4) })}
          </span>
          <span className="text-gray-500 dark:text-gray-400">
            {Number(currentStep.sel_latency_ms).toFixed(1)} ms
          </span>
        </div>
      )}

      {/* Error Message */}
      {liveError && (
        <div className="px-3 py-2.5 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-700 dark:text-red-300 font-mono">
          {liveError}
        </div>
      )}

      {/* 4 Execution Phases */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {ORDERED_PHASE_KEYS.map((key, idx) => {
          const completedPhase = phaseMap.get(key)
          const isCompleted = Boolean(completedPhase)
          const prevCompleted = idx === 0 || phaseMap.has(ORDERED_PHASE_KEYS[idx - 1])
          const isActive = !isCompleted && isRunning && prevCompleted

          return (
            <div
              key={key}
              className={`p-3 rounded-lg border text-xs transition-colors ${
                isCompleted
                  ? 'border-emerald-500/25 bg-emerald-500/5 dark:bg-emerald-500/10'
                  : isActive
                    ? 'border-[#007b8b]/40 dark:border-[#00c4de]/40 bg-[#007b8b]/5 dark:bg-[#00c4de]/10'
                    : 'border-gray-200 dark:border-white/10 bg-gray-50/60 dark:bg-[#061115]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono mb-1">
                <span className="font-bold text-gray-500 dark:text-gray-400">
                  {idx + 1}/4
                </span>
                <span
                  className={`font-semibold ${
                    isCompleted
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : isActive
                        ? 'text-[#007b8b] dark:text-[#00c4de]'
                        : 'text-gray-400 dark:text-gray-500'
                  }`}
                >
                  {isCompleted
                    ? formatElapsedMs(completedPhase?.elapsed_ms)
                    : isActive
                      ? t('mlops.al_benchmark.phase_running')
                      : t('mlops.al_benchmark.phase_pending')}
                </span>
              </div>
              <div className="font-semibold text-gray-900 dark:text-white truncate">
                {completedPhase?.label || phaseLabels[key]}
              </div>
            </div>
          )
        })}
      </div>

      {/* Raw Logs Terminal */}
      <div className="rounded-lg border border-gray-200 dark:border-white/10 overflow-hidden bg-[#061115]">
        <div className="flex items-center justify-between px-3 py-2 border-b border-white/10 bg-[#0A171C]">
          <span className="text-[11px] font-mono font-bold text-gray-300 uppercase tracking-wider">
            {t('mlops.al_benchmark.raw_logs')}
          </span>
          <div className="flex items-center gap-3 text-[11px] font-mono">
            <button
              type="button"
              onClick={() => setAutoScroll((v) => !v)}
              className={`cursor-pointer transition-colors ${
                autoScroll ? 'text-[#00c4de] font-semibold' : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              {t('mlops.al_benchmark.auto_scroll')}
            </button>
            <button
              type="button"
              onClick={handleCopyLogs}
              disabled={rawLogs.length === 0}
              className="text-gray-300 hover:text-white cursor-pointer disabled:opacity-40"
            >
              {copied ? t('mlops.al_benchmark.copied') : t('mlops.al_benchmark.copy')}
            </button>
          </div>
        </div>
        <div
          ref={logContainerRef}
          className="h-56 overflow-y-auto p-3 font-mono text-[11px] leading-relaxed text-gray-200 space-y-0.5"
        >
          {rawLogs.length === 0 ? (
            <div className="text-gray-500">{t('mlops.al_benchmark.waiting_logs')}</div>
          ) : (
            rawLogs.map((line, idx) => (
              <div key={idx} className="whitespace-pre-wrap break-all">
                {line}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
