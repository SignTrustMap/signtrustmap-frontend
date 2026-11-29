import { useTranslation } from 'react-i18next'
import { CircleNotch } from '@phosphor-icons/react'
import type { ActiveLearningStrategiesResponse } from '@/api/services/aiops.service'
import { ActiveLearningBenchmarkView } from './benchmark/ActiveLearningBenchmarkView'

export type ActiveLearningSubTab = 'config' | 'benchmark'

interface ActiveLearningTabProps {
  subTab: ActiveLearningSubTab
  onSubTabChange: (sub: ActiveLearningSubTab) => void
  strategiesData: ActiveLearningStrategiesResponse | null
  selectedStrategy: string
  setSelectedStrategy: React.Dispatch<React.SetStateAction<string>>
  selectedAggregation: string
  setSelectedAggregation: React.Dispatch<React.SetStateAction<string>>
  topK: number
  setTopK: React.Dispatch<React.SetStateAction<number>>
  uncertaintyMargin: string
  setUncertaintyMargin: React.Dispatch<React.SetStateAction<string>>
  onSave: () => void
  isSaving?: boolean
}

export function ActiveLearningTab({
  subTab,
  onSubTabChange,
  strategiesData,
  selectedStrategy,
  setSelectedStrategy,
  selectedAggregation,
  setSelectedAggregation,
  topK,
  setTopK,
  uncertaintyMargin,
  setUncertaintyMargin,
  onSave,
  isSaving = false,
}: ActiveLearningTabProps) {
  const { t } = useTranslation('ops')

  const availableStrategies = Array.from(
    new Set(
      [
        ...(strategiesData?.strategies || []),
        strategiesData?.default_strategy,
        'least_confidence',
        'r3_cec',
        'margin',
        'entropy',
      ].filter(Boolean) as string[]
    )
  )

  const availableAggregations = strategiesData?.aggregation_methods?.length
    ? strategiesData.aggregation_methods
    : ['avg', 'max', 'min', 'sum']

  return (
    <div className="space-y-4 text-left">
      {/* Sub-tab selection bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-xl p-3 shadow-xs">
        <div className="inline-flex items-center p-1 rounded-lg bg-gray-100 dark:bg-white/5 border border-gray-200/80 dark:border-white/10 text-xs font-semibold">
          <button
            type="button"
            onClick={() => onSubTabChange('config')}
            className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
              subTab === 'config'
                ? 'bg-white dark:bg-[#0A171C] text-[#007b8b] dark:text-[#00c4de] font-bold shadow-2xs'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            {t('mlops.al_subtab_config')}
          </button>
          <button
            type="button"
            onClick={() => onSubTabChange('benchmark')}
            className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
              subTab === 'benchmark'
                ? 'bg-white dark:bg-[#0A171C] text-[#007b8b] dark:text-[#00c4de] font-bold shadow-2xs'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            {t('mlops.al_subtab_benchmark')}
          </button>
        </div>
      </div>

      {/* Sub-tab 1: Sampling Configuration */}
      {subTab === 'config' && (
        <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-xl p-5 shadow-xs space-y-5">
          <div className="border-b border-gray-100 dark:border-white/10 pb-3">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">
              {t('mlops.al_sec_sampling')}
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
            {/* 1. Strategy Algorithm */}
            <div className="space-y-1.5">
              <label className="block font-mono font-bold text-gray-700 dark:text-gray-300 text-[11px] uppercase">
                {t('mlops.al_lbl_strategy')}
              </label>
              <select
                value={selectedStrategy}
                onChange={(e) => setSelectedStrategy(e.target.value)}
                className="w-full px-3 py-2 bg-gray-50/50 dark:bg-[#061115] border border-gray-200 dark:border-white/10 rounded-lg font-mono text-xs text-gray-900 dark:text-white focus:outline-none focus:border-[#007b8b] cursor-pointer"
              >
                {availableStrategies.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            {/* 2. Aggregation Method */}
            <div className="space-y-1.5">
              <label className="block font-mono font-bold text-gray-700 dark:text-gray-300 text-[11px] uppercase">
                {t('mlops.al_lbl_aggregation')}
              </label>
              <select
                value={selectedAggregation}
                onChange={(e) => setSelectedAggregation(e.target.value)}
                className="w-full px-3 py-2 bg-gray-50/50 dark:bg-[#061115] border border-gray-200 dark:border-white/10 rounded-lg font-mono text-xs text-gray-900 dark:text-white focus:outline-none focus:border-[#007b8b] cursor-pointer uppercase"
              >
                {availableAggregations.map((m) => (
                  <option key={m} value={m}>
                    {m.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>

            {/* 3. Top-K Budget */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between font-mono text-[11px]">
                <label className="font-bold text-gray-700 dark:text-gray-300 uppercase">
                  {t('mlops.al_lbl_top_k')}
                </label>
                <span className="font-bold text-[#007b8b] dark:text-[#00c4de]">
                  {topK} {t('mlops.al_samples_unit')}
                </span>
              </div>
              <div className="flex items-center gap-3 pt-1">
                <input
                  type="range"
                  min={10}
                  max={200}
                  step={10}
                  value={topK}
                  onChange={(e) => setTopK(Number(e.target.value))}
                  className="w-full accent-[#007b8b] cursor-pointer"
                />
                <input
                  type="number"
                  min={10}
                  max={500}
                  value={topK}
                  onChange={(e) => setTopK(Number(e.target.value))}
                  className="w-20 px-2 py-1 rounded border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#061115] font-mono font-bold text-right text-xs"
                />
              </div>
            </div>

            {/* 4. Uncertainty Margin */}
            <div className="space-y-1.5">
              <label className="block font-mono font-bold text-gray-700 dark:text-gray-300 text-[11px] uppercase">
                {t('mlops.al_lbl_uncertainty')}
              </label>
              <input
                type="text"
                value={uncertaintyMargin}
                onChange={(e) => setUncertaintyMargin(e.target.value)}
                placeholder="Top-1 Conf - Top-2 Conf < 0.15"
                className="w-full px-3 py-2 font-mono text-xs bg-gray-50/50 dark:bg-[#061115] border border-gray-200 dark:border-white/10 rounded-lg text-purple-600 dark:text-purple-400 font-bold focus:outline-none focus:border-[#007b8b]"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-gray-100 dark:border-white/10">
            <div className="text-xs font-mono text-gray-500 dark:text-gray-400">
              <span>{t('mlops.al_active_strategy_prefix')} </span>
              <strong className="text-emerald-600 dark:text-emerald-400">
                {selectedStrategy} • {selectedAggregation} • Top {topK}
              </strong>
            </div>

            <button
              type="button"
              disabled={isSaving}
              onClick={onSave}
              className="px-5 py-2 bg-[#007b8b] hover:bg-[#00606d] text-white rounded-lg text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isSaving && <CircleNotch size={14} className="animate-spin" />}
              <span>{isSaving ? t('mlops.al_btn_saving') : t('mlops.al_btn_save')}</span>
            </button>
          </div>
        </div>
      )}

      {/* Sub-tab 2: Active Learning Benchmark */}
      {subTab === 'benchmark' && <ActiveLearningBenchmarkView />}
    </div>
  )
}
