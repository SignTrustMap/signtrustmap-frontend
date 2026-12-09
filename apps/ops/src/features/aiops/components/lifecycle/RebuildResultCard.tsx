import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ModalPortal } from '@/components/common/ModalPortal'
import type { ClassifierRebuildResponse, MetricItem } from '@/api/services/aiops.service'
import { DynamicMetricsRenderer } from './DynamicMetricsRenderer'

interface RebuildResultCardProps {
  result: ClassifierRebuildResponse
  onDeploy: (versionId: number) => Promise<void>
  onTestSandbox?: (versionId: number) => void
  onDismiss: () => void
}

export function RebuildResultCard({
  result,
  onDeploy,
  onTestSandbox,
  onDismiss,
}: RebuildResultCardProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [isDeploying, setIsDeploying] = useState(false)
  const [showWarningModal, setShowWarningModal] = useState(false)

  const newModel = result.new_model
  const evalMetrics = result.evaluation_metrics
  const comparison = evalMetrics?.comparison_with_active

  const buildingPhase = result.phases?.find((p) => p.phase === 'BUILDING_MODEL')
  const totalSupportShotsItem = buildingPhase?.items?.find((item) => item.key === 'total_support_shots')
  const totalSupportShots =
    totalSupportShotsItem?.value ?? evalMetrics?.sample_count ?? '-'

  const metricsList: MetricItem[] = []
  if (evalMetrics) {
    if (evalMetrics.top1_accuracy !== undefined) {
      metricsList.push({ metric_name: 'top1_accuracy', metric_value: evalMetrics.top1_accuracy, split: 'test' })
    }
    if (evalMetrics.top5_accuracy !== undefined) {
      metricsList.push({ metric_name: 'top5_accuracy', metric_value: evalMetrics.top5_accuracy, split: 'test' })
    }
    if (evalMetrics.macro_f1 !== undefined) {
      metricsList.push({ metric_name: 'macro_f1', metric_value: evalMetrics.macro_f1, split: 'test' })
    }
    if (evalMetrics.latency_ms !== undefined) {
      metricsList.push({ metric_name: 'latency_ms', metric_value: evalMetrics.latency_ms, split: 'test' })
    }
    Object.keys(evalMetrics).forEach((key) => {
      if (
        !['sample_count', 'top1_accuracy', 'top5_accuracy', 'macro_f1', 'latency_ms', 'comparison_with_active'].includes(key) &&
        typeof evalMetrics[key] === 'number'
      ) {
        metricsList.push({ metric_name: key, metric_value: evalMetrics[key], split: 'test' })
      }
    })
  }

  const isAccuracyDegraded = comparison?.delta_accuracy && String(comparison.delta_accuracy).startsWith('-')

  const handleDeployClick = () => {
    if (isAccuracyDegraded) {
      setShowWarningModal(true)
      return
    }
    executeDeploy()
  }

  const executeDeploy = async () => {
    setIsDeploying(true)
    try {
      await onDeploy(newModel.version_id)
      onDismiss()
    } finally {
      setIsDeploying(false)
      setShowWarningModal(false)
    }
  }

  return (
    <div className="p-5 rounded-xl border bg-white dark:bg-[#0A171C] border-[#007b8b]/30 dark:border-[#00c4de]/30 shadow-xs space-y-4 text-left ring-1 ring-[#007b8b]/10">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#007b8b] dark:text-[#00c4de]">
              {t('ops:aiops_life.rebuild_card_success')}
            </span>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-[#007b8b]/10 text-[#007b8b] dark:text-[#00c4de] border border-[#007b8b]/20">
              {newModel.version_tag}
            </span>
          </div>
          <h4 className="text-sm font-bold font-mono text-gray-900 dark:text-white mt-1">
            {t('ops:aiops_life.eval_test_set_results_title')}
          </h4>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs text-gray-400">
          <span>{t('ops:aiops_life.version_id_label')} <strong className="text-gray-900 dark:text-white">{newModel.version_id}</strong></span>
          <span>•</span>
          <span>{t('ops:aiops_life.shot_vectors_count_label')} <strong className="text-gray-900 dark:text-white">{totalSupportShots}</strong></span>
        </div>
      </div>

      {/* Metrics Grid */}
      <DynamicMetricsRenderer
        metrics={metricsList}
        comparisonWithActive={comparison}
        sampleCount={evalMetrics?.sample_count}
      />

      {/* Action Buttons */}
      <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-gray-100 dark:border-white/5 font-mono text-xs">
        <span className="text-gray-500 text-[11px]">
          {t('ops:aiops_life.rebuild_pending_hint')}
        </span>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onTestSandbox && (
            <button
              type="button"
              onClick={() => onTestSandbox(newModel.version_id)}
              disabled={isDeploying}
              className="px-3 py-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 font-bold transition-colors cursor-pointer text-amber-700 dark:text-amber-300"
            >
              {t('ops:aiops_life.subtab_sandbox')}
            </button>
          )}

          <button
            type="button"
            onClick={() => navigate(`/mlops/classifier/versions/${newModel.version_id}`)}
            disabled={isDeploying}
            className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 font-bold transition-colors cursor-pointer text-gray-700 dark:text-gray-300"
          >
            {t('ops:aiops_life.compare')}
          </button>

          <button
            type="button"
            onClick={onDismiss}
            disabled={isDeploying}
            className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 font-bold transition-colors cursor-pointer text-gray-700 dark:text-gray-300"
          >
            {t('ops:aiops_life.later')}
          </button>

          <button
            type="button"
            onClick={handleDeployClick}
            disabled={isDeploying}
            className="px-4 py-1.5 rounded-lg bg-[#007b8b] hover:bg-[#006876] text-white font-bold transition-all shadow-xs cursor-pointer flex items-center gap-1.5"
          >
            {isDeploying && (
              <span className="w-3.5 h-3.5 border-2 border-white/20 border-t-white rounded-full animate-spin shrink-0" />
            )}
            <span>{isDeploying ? t('ops:aiops_life.deploying') : t('ops:aiops_life.deploy_now')}</span>
          </button>
        </div>
      </div>

      {/* Warning Modal when accuracy is degraded */}
      {showWarningModal && (
        <ModalPortal>
          <div
            role="dialog"
            aria-modal="true"
            onClick={() => setShowWarningModal(false)}
            className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white dark:bg-[#0A171C] border border-gray-200 dark:border-white/10 rounded-xl shadow-2xl p-5 space-y-4 text-left font-mono my-auto animate-in zoom-in-95"
            >
              <div>
                <span className="text-xs font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider block">
                  {t('ops:aiops_life.accuracy_degradation_warning')}
                </span>
                <h3 className="text-base font-bold text-gray-900 dark:text-white mt-1">
                  {t('ops:aiops_life.confirm_deploy_new_version')}
                </h3>
              </div>

              <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                {t('ops:aiops_life.accuracy_degradation_prefix')}{' '}
                <strong className="text-rose-600 dark:text-rose-400">{comparison?.delta_accuracy}</strong>{' '}
                {t('ops:aiops_life.accuracy_degradation_suffix')}
              </p>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100 dark:border-white/5">
                <button
                  type="button"
                  onClick={() => setShowWarningModal(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-gray-200 dark:border-white/10 text-xs font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 cursor-pointer"
                >
                  {t('ops:aiops_life.cancel')}
                </button>
                <button
                  type="button"
                  onClick={executeDeploy}
                  disabled={isDeploying}
                  className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  {isDeploying ? t('ops:aiops_life.deploying') : t('ops:aiops_life.deploy_anyway')}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  )
}
