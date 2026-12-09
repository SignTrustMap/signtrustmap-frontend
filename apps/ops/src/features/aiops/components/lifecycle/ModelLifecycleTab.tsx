import { useState, useEffect, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { useToast } from '@/context/ToastContext'
import {
  AiopsService,
  type TrainingDataStatusResponse,
  type ClassDistributionDiffResponse,
  type ClassifierRebuildResponse,
  type ModelVersionItem,
} from '@/api/services/aiops.service'
import { TrainingDataStatusCard } from './TrainingDataStatusCard'
import { ClassifierRebuildForm } from './ClassifierRebuildForm'
import { ModelVersionsTable } from './ModelVersionsTable'
import { InferenceSandboxPanel } from './InferenceSandboxPanel'
import { BackboneVersionsPanel } from './BackboneVersionsPanel'

export function ModelLifecycleTab() {
  const { t } = useTranslation()
  const toast = useToast()
  const [subTab, setSubTab] = useState<'classifier' | 'detector' | 'backbone' | 'sandbox'>('classifier')
  const [backboneCount, setBackboneCount] = useState<number | null>(null)

  // Status & Diff State
  const [statusData, setStatusData] = useState<TrainingDataStatusResponse | null>(null)
  const [diffData, setDiffData] = useState<ClassDistributionDiffResponse | null>(null)
  const [statusLoading, setStatusLoading] = useState(false)

  // Versions State
  const [classifierVersions, setClassifierVersions] = useState<ModelVersionItem[]>([])
  const [detectorVersions, setDetectorVersions] = useState<ModelVersionItem[]>([])
  const [versionsLoading, setVersionsLoading] = useState(false)
  const [classifierVersionsError, setClassifierVersionsError] = useState<string | null>(null)
  const [detectorVersionsError, setDetectorVersionsError] = useState<string | null>(null)

  // 1. Fetch Training Data Status & Class Diff
  const fetchStatusAndDiff = useCallback(async () => {
    setStatusLoading(true)
    try {
      const [st, df] = await Promise.all([
        AiopsService.getTrainingDataStatus(),
        AiopsService.getClassDistributionDiff(),
      ])
      setStatusData(st)
      setDiffData(df)
    } catch (err: any) {
      console.warn('Could not fetch training data status:', err)
    } finally {
      setStatusLoading(false)
    }
  }, [])

  // Sync verified candidates & support shots from Backend before refreshing status/diff
  const handleRefreshTrainingData = useCallback(async () => {
    setStatusLoading(true)
    try {
      const syncRes = await AiopsService.syncTrainingData()
      toast.success(
        t('ops:aiops_life.sync_training_data_success', {
          verified: syncRes.total_verified,
          supportClasses: syncRes.total_catalog_support_classes,
        })
      )
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail ||
          err?.message ||
          t('ops:aiops_life.sync_training_data_error')
      )
    }
    await fetchStatusAndDiff()
  }, [fetchStatusAndDiff, t, toast])

  // 2. Fetch Classifier Versions
  const fetchClassifierVersions = useCallback(async () => {
    setVersionsLoading(true)
    setClassifierVersionsError(null)
    try {
      const data = await AiopsService.getClassifierVersions()
      setClassifierVersions(data)
    } catch (err: any) {
      console.warn('Could not fetch classifier versions:', err)
      const msg = err?.response?.data?.detail || t('ops:aiops_life.classifier_versions_load_error')
      setClassifierVersionsError(msg)
      toast.error(msg)
    } finally {
      setVersionsLoading(false)
    }
  }, [t, toast])

  // 3. Fetch Detector Versions
  const fetchDetectorVersions = useCallback(async () => {
    setVersionsLoading(true)
    setDetectorVersionsError(null)
    try {
      const data = await AiopsService.getDetectorVersions()
      setDetectorVersions(data)
    } catch (err: any) {
      console.warn('Could not fetch detector versions:', err)
      const msg = err?.response?.data?.detail || t('ops:aiops_life.detector_versions_load_error')
      setDetectorVersionsError(msg)
      toast.error(msg)
    } finally {
      setVersionsLoading(false)
    }
  }, [t, toast])

  // Initial Load
  useEffect(() => {
    fetchStatusAndDiff()
    fetchClassifierVersions()
    fetchDetectorVersions()
    AiopsService.listBackbones()
      .then((items) => setBackboneCount(Array.isArray(items) ? items.length : 0))
      .catch(() => {})
  }, [fetchStatusAndDiff, fetchClassifierVersions, fetchDetectorVersions])

  // Rebuild Success Handler
  const handleRebuildSuccess = (res: ClassifierRebuildResponse) => {
    toast.success(t('ops:aiops_life.rebuild_success_toast', { tag: res.new_model.version_tag }))
    fetchClassifierVersions()
    fetchStatusAndDiff()
  }

  // Rollback Classifier
  const handleRollbackClassifier = async () => {
    try {
      const res = await AiopsService.rollbackClassifier()
      toast.success(res.message || t('ops:aiops_life.rollback_success_toast', { tag: res.version_tag }))
      fetchClassifierVersions()
      fetchStatusAndDiff()
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || err?.message || t('ops:aiops_life.classifier_rollback_error'))
      throw err
    }
  }

  // Switch Classifier
  const handleSwitchClassifier = async (versionId: number) => {
    try {
      const res = await AiopsService.switchClassifier(versionId)
      toast.success(res.message || t('ops:aiops_life.switch_success_toast', { tag: res.version_tag }))
      fetchClassifierVersions()
      fetchStatusAndDiff()
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || err?.message || t('ops:aiops_life.classifier_switch_error'))
      throw err
    }
  }

  // Rollback Detector
  const handleRollbackDetector = async () => {
    try {
      const res = await AiopsService.rollbackDetector()
      toast.success(res.message || t('ops:aiops_life.rollback_success_toast', { tag: res.version_tag }))
      fetchDetectorVersions()
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || err?.message || t('ops:aiops_life.detector_rollback_error'))
      throw err
    }
  }

  // Switch Detector
  const handleSwitchDetector = async (versionId: number) => {
    try {
      const res = await AiopsService.switchDetector(versionId)
      toast.success(res.message || t('ops:aiops_life.switch_success_toast', { tag: res.version_tag }))
      fetchDetectorVersions()
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || err?.message || t('ops:aiops_life.detector_switch_error'))
      throw err
    }
  }

  return (
    <div className="space-y-4 text-left">
      {/* Sub-tab selection bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-xl p-3 shadow-xs">
        <div className="inline-flex items-center p-1 rounded-lg bg-gray-100 dark:bg-white/5 border border-gray-200/80 dark:border-white/10 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setSubTab('classifier')}
            className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer flex items-center gap-1.5 ${
              subTab === 'classifier'
                ? 'bg-white dark:bg-[#0A171C] text-[#007b8b] dark:text-[#00c4de] font-bold shadow-2xs'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            <span>{t('ops:aiops_life.subtab_classifier')}</span>
            <span className="text-[10px] opacity-75 font-mono">{classifierVersions.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('detector')}
            className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer flex items-center gap-1.5 ${
              subTab === 'detector'
                ? 'bg-white dark:bg-[#0A171C] text-purple-600 dark:text-purple-400 font-bold shadow-2xs'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            <span>{t('ops:aiops_life.subtab_detector')}</span>
            <span className="text-[10px] opacity-75 font-mono">{detectorVersions.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('backbone')}
            className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer flex items-center gap-1.5 ${
              subTab === 'backbone'
                ? 'bg-white dark:bg-[#0A171C] text-emerald-600 dark:text-emerald-400 font-bold shadow-2xs'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            <span>{t('ops:aiops_life.subtab_backbone')}</span>
            {backboneCount !== null && (
              <span className="text-[10px] opacity-75 font-mono">{backboneCount}</span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('sandbox')}
            className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer flex items-center gap-1.5 ${
              subTab === 'sandbox'
                ? 'bg-white dark:bg-[#0A171C] text-amber-600 dark:text-amber-400 font-bold shadow-2xs'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            <span>{t('ops:aiops_life.subtab_sandbox')}</span>
          </button>
        </div>

        {subTab === 'detector' && (
          <div className="text-[11px] font-mono text-gray-500">
            {t('ops:aiops_life.detector_offline_notice')}
          </div>
        )}
      </div>

      {/* Sub-tab 1: Classifier Lifecycle */}
      {subTab === 'classifier' && (
        <div className="space-y-4">
          {/* Block 1: Training Data Status Card */}
          <TrainingDataStatusCard
            statusData={statusData}
            diffData={diffData}
            loading={statusLoading}
            onRefresh={handleRefreshTrainingData}
          />

          {/* Block 2: Rebuild Form */}
          <ClassifierRebuildForm
            currentHyperparams={statusData?.classifier_pool?.current_hyperparams}
            activeVersionTag={statusData?.classifier_pool?.active_version_tag}
            versions={classifierVersions}
            isEligible={statusData?.classifier_pool?.is_eligible_for_rebuild ?? false}
            onRebuildSuccess={handleRebuildSuccess}
          />

          {/* Block 3: Classifier Version History Table */}
          <ModelVersionsTable
            modelType="CLASSIFIER"
            versions={classifierVersions}
            loading={versionsLoading}
            error={classifierVersionsError}
            onRollback={handleRollbackClassifier}
            onSwitch={handleSwitchClassifier}
            onRefresh={fetchClassifierVersions}
          />
        </div>
      )}

      {/* Sub-tab 2: Detector Lifecycle (Strictly NO rebuild form or button) */}
      {subTab === 'detector' && (
        <div className="space-y-4">
          {/* Detector Version History Table */}
          <ModelVersionsTable
            modelType="DETECTOR"
            versions={detectorVersions}
            loading={versionsLoading}
            error={detectorVersionsError}
            onRollback={handleRollbackDetector}
            onSwitch={handleSwitchDetector}
            onRefresh={fetchDetectorVersions}
          />
        </div>
      )}

      {/* Sub-tab 3: Backbone Versioning */}
      {subTab === 'backbone' && (
        <BackboneVersionsPanel onCountChange={setBackboneCount} />
      )}

      {/* Sub-tab 4: Test Inference Sandbox */}
      {subTab === 'sandbox' && (
        <InferenceSandboxPanel
          versions={classifierVersions}
          initialVersionId={null}
        />
      )}
    </div>
  )
}
