import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CircleNotch } from '@phosphor-icons/react'
import { RebuildPipelineStepper } from '../lifecycle/RebuildPipelineStepper'
import { useAlBenchmark } from '../../hooks/useAlBenchmark'
import { BenchmarkLivePanel } from './BenchmarkLivePanel'
import { BenchmarkLearningCurveChart } from './BenchmarkLearningCurveChart'
import { BenchmarkComparisonTable } from './BenchmarkComparisonTable'

function formatTimestamp(iso?: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString()
}

function parseSeedsInput(raw: string): number[] {
  const nums = raw
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n >= 0)
  return nums.length > 0 ? nums : [1, 10, 100, 1000, 10000]
}

export function ActiveLearningBenchmarkView() {
  const { t, i18n } = useTranslation('ops')
  const isEn = i18n.language?.startsWith('en')

  const {
    initialLoading,
    submitting,
    status,
    result,
    isLiveMode,
    activeRunId,
    progressPct,
    currentStep,
    livePhases,
    rawLogs,
    liveError,
    isPollingFallback,
    conflictInfo,
    triggerBenchmark,
    attachToRun,
  } = useAlBenchmark(isEn)

  const [showParams, setShowParams] = useState(false)
  const [recomputeBaselines, setRecomputeBaselines] = useState(false)
  const [rounds, setRounds] = useState(5)
  const [budgetPerRound, setBudgetPerRound] = useState(20)
  const [seedsInput, setSeedsInput] = useState('1, 10, 100, 1000, 10000')
  const [testRatio, setTestRatio] = useState(0.3)
  const [splitSeed, setSplitSeed] = useState(42)

  const isBusy = submitting || Boolean(activeRunId)
  const hasStrategies = Boolean(result?.strategies && Object.keys(result.strategies).length > 0)

  function buildPayload(force: boolean) {
    return {
      force,
      recompute_baselines: recomputeBaselines,
      rounds,
      budget_per_round: budgetPerRound,
      seeds: parseSeedsInput(seedsInput),
      test_ratio: testRatio,
      split_seed: splitSeed,
    }
  }

  return (
    <div className="space-y-4 text-left">
      {/* Top Control Card */}
      <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-xl p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Status & Config Chips */}
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <span
              className={`px-2 py-0.5 rounded-md font-bold border ${
                activeRunId
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                  : status === 'COMPLETED'
                    ? 'bg-[#007b8b]/10 text-[#007b8b] dark:bg-[#00c4de]/15 dark:text-[#00c4de] border-[#007b8b]/20 dark:border-[#00c4de]/30'
                    : 'bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-white/10'
              }`}
            >
              {activeRunId
                ? t('mlops.al_benchmark.status_running')
                : status === 'COMPLETED'
                  ? t('mlops.al_benchmark.status_completed')
                  : t('mlops.al_benchmark.status_not_run')}
            </span>

            {result?.generated_at && (
              <span className="text-gray-500 dark:text-gray-400">
                {formatTimestamp(result.generated_at)}
              </span>
            )}

            {result?.config && (
              <>
                <span className="px-2 py-0.5 rounded bg-gray-100 dark:bg-white/5 text-gray-700 dark:text-gray-300">
                  Pool {result.config.candidate_pool_size}
                </span>
                <span className="px-2 py-0.5 rounded bg-gray-100 dark:bg-white/5 text-gray-700 dark:text-gray-300">
                  Test {result.config.test_sample_count}
                </span>
                <span className="px-2 py-0.5 rounded bg-gray-100 dark:bg-white/5 text-gray-700 dark:text-gray-300">
                  {result.config.num_classes} classes
                </span>
                <span className="px-2 py-0.5 rounded bg-gray-100 dark:bg-white/5 text-gray-700 dark:text-gray-300">
                  Budget {result.config.total_budget}
                </span>
              </>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <label className="inline-flex items-center gap-2 text-gray-700 dark:text-gray-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={recomputeBaselines}
                onChange={(e) => setRecomputeBaselines(e.target.checked)}
                disabled={isBusy}
                className="accent-[#007b8b] rounded cursor-pointer"
              />
              <span>{t('mlops.al_benchmark.recompute_baselines')}</span>
            </label>

            <button
              type="button"
              onClick={() => setShowParams((v) => !v)}
              className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 font-semibold cursor-pointer"
            >
              {t('mlops.al_benchmark.btn_params')}
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => triggerBenchmark(buildPayload(false))}
              className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 font-semibold cursor-pointer disabled:opacity-50"
            >
              {t('mlops.al_benchmark.btn_load_cache')}
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => triggerBenchmark(buildPayload(true))}
              className="px-4 py-1.5 bg-[#007b8b] hover:bg-[#00606d] text-white rounded-lg font-bold transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isBusy && <CircleNotch size={13} className="animate-spin" />}
              <span>
                {activeRunId
                  ? t('mlops.al_benchmark.btn_running')
                  : t('mlops.al_benchmark.btn_run_live')}
              </span>
            </button>
          </div>
        </div>

        {/* Collapsible Parameters */}
        {showParams && (
          <div className="pt-3 border-t border-gray-100 dark:border-white/10 grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            <div className="space-y-1">
              <label className="block font-mono font-bold text-[11px] uppercase text-gray-600 dark:text-gray-400">
                Rounds
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={rounds}
                onChange={(e) => setRounds(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#061115] font-mono text-gray-900 dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="block font-mono font-bold text-[11px] uppercase text-gray-600 dark:text-gray-400">
                Budget / Round
              </label>
              <input
                type="number"
                min={1}
                max={200}
                value={budgetPerRound}
                onChange={(e) => setBudgetPerRound(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#061115] font-mono text-gray-900 dark:text-white"
              />
            </div>

            <div className="space-y-1 col-span-2 sm:col-span-1">
              <label className="block font-mono font-bold text-[11px] uppercase text-gray-600 dark:text-gray-400">
                Seeds
              </label>
              <input
                type="text"
                value={seedsInput}
                onChange={(e) => setSeedsInput(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#061115] font-mono text-gray-900 dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="block font-mono font-bold text-[11px] uppercase text-gray-600 dark:text-gray-400">
                Test Ratio
              </label>
              <input
                type="number"
                min={0.1}
                max={0.85}
                step={0.05}
                value={testRatio}
                onChange={(e) => setTestRatio(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#061115] font-mono text-gray-900 dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="block font-mono font-bold text-[11px] uppercase text-gray-600 dark:text-gray-400">
                Split Seed
              </label>
              <input
                type="number"
                value={splitSeed}
                onChange={(e) => setSplitSeed(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#061115] font-mono text-gray-900 dark:text-white"
              />
            </div>
          </div>
        )}
      </div>

      {/* Conflict / Active Background Job Banner */}
      {conflictInfo && !activeRunId && (
        <div className="bg-amber-500/10 border border-amber-500/25 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="font-mono text-amber-800 dark:text-amber-200">
            {conflictInfo.message} · {conflictInfo.active_run_id}
          </div>
          <button
            type="button"
            onClick={() => attachToRun(conflictInfo.active_run_id, conflictInfo.stream_url)}
            className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
          >
            {t('mlops.al_benchmark.btn_attach_run')}
          </button>
        </div>
      )}

      {/* Initial Loading */}
      {initialLoading && (
        <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-xl p-10 flex items-center justify-center gap-2.5 text-xs text-gray-500 dark:text-gray-400">
          <CircleNotch size={16} className="animate-spin text-[#007b8b] dark:text-[#00c4de]" />
          <span>{t('mlops.al_benchmark.loading')}</span>
        </div>
      )}

      {/* NOT_RUN Empty State */}
      {!initialLoading && !isLiveMode && status === 'NOT_RUN' && !hasStrategies && (
        <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-xl p-8 text-center space-y-3">
          <p className="text-sm font-bold text-gray-900 dark:text-white">
            {t('mlops.al_benchmark.empty_title')}
          </p>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => triggerBenchmark(buildPayload(true))}
            className="px-4 py-2 bg-[#007b8b] hover:bg-[#00606d] text-white rounded-lg text-xs font-bold cursor-pointer"
          >
            {t('mlops.al_benchmark.btn_run_first')}
          </button>
        </div>
      )}

      {/* Live Execution Panel */}
      {isLiveMode && (
        <BenchmarkLivePanel
          activeRunId={activeRunId || result?.run_id || null}
          status={activeRunId ? 'RUNNING' : status}
          progressPct={progressPct}
          currentStep={currentStep}
          phases={livePhases}
          rawLogs={rawLogs}
          liveError={liveError}
          isPollingFallback={isPollingFallback}
        />
      )}

      {/* Results: Chart + Comparison Table + Phases Summary */}
      {!initialLoading && hasStrategies && result && (
        <div className="space-y-4">
          <BenchmarkLearningCurveChart strategies={result.strategies} />

          <BenchmarkComparisonTable
            baseline={result.baseline}
            strategies={result.strategies}
          />

          {result.phases && result.phases.length > 0 && (
            <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-xl p-4 sm:p-5 shadow-xs">
              <RebuildPipelineStepper
                phases={result.phases}
                title={t('mlops.al_benchmark.phases_title')}
              />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
