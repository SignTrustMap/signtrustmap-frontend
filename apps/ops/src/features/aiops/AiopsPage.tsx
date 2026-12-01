import { useState, useEffect, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import PageHeader from '@/components/common/PageHeader'
import {
  AiopsService,
  type SystemHardwareMetrics,
  type SystemHealthResponse,
  type ModelsResponse,
  type ClassesResponse,
} from '@/api/services/aiops.service'
import { HardwareMetricsTab } from './components/HardwareMetricsTab'
import { ModelsTab } from './components/ModelsTab'
import { ActiveLearningTab } from './components/ActiveLearningTab'
import { ClassesTab } from './components/ClassesTab'
import { ModelLifecycleTab } from './components/lifecycle/ModelLifecycleTab'
import { ErrorBoundary } from '@shared/ui'

function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / (3600 * 24))
  const hours = Math.floor((seconds % (3600 * 24)) / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  if (days > 0) return `${days}d ${hours}h ${minutes}m`
  if (hours > 0) return `${hours}h ${minutes}m`
  return `${minutes}m ${Math.floor(seconds % 60)}s`
}

type AiopsTabId = 'metrics' | 'models' | 'active-learning' | 'classes' | 'versions'

export default function AiopsPage() {
  const { t, i18n } = useTranslation('ops')
  const isEn = i18n.language?.startsWith('en')

  // Search Params for direct URL linking (?tab=versions hoặc ?tab=lifecycle)
  const [searchParams, setSearchParams] = useSearchParams()
  const tabFromUrl = searchParams.get('tab')
  const validTabs = ['metrics', 'models', 'active-learning', 'classes', 'evaluation', 'lifecycle', 'versions']

  // 5 Active Tabs: Metrics, Models, Active Learning (Benchmark), Classes, and Model Versions
  const [activeTab, setActiveTabState] = useState<AiopsTabId>(() => {
    if (tabFromUrl && validTabs.includes(tabFromUrl)) {
      if (tabFromUrl === 'evaluation' || tabFromUrl === 'lifecycle' || tabFromUrl === 'versions') {
        return 'versions'
      }
      return tabFromUrl as AiopsTabId
    }
    return 'metrics'
  })

  const setActiveTab = useCallback(
    (tab: AiopsTabId) => {
      setActiveTabState(tab)
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          next.set('tab', tab)
          next.delete('sub')
          return next
        },
        { replace: true }
      )
    },
    [setSearchParams]
  )

  // Infrastructure Health (/api/v1/system/health)
  const [health, setHealth] = useState<SystemHealthResponse | null>(null)

  // Live Telemetry SSE Stream (/api/v1/system/stream)
  const [metrics, setMetrics] = useState<SystemHardwareMetrics | null>(null)
  const [metricsLoading, setMetricsLoading] = useState(true)
  const [metricsError, setMetricsError] = useState<string | null>(null)
  const [isStreaming, setIsStreaming] = useState(true)
  const [lastUpdated, setLastUpdated] = useState<string>('')

  // Models State (/api/v1/models)
  const [modelsData, setModelsData] = useState<ModelsResponse | null>(null)
  const [modelsLoading, setModelsLoading] = useState(false)
  const [modelsSubTab, setModelsSubTab] = useState<'detectors' | 'classifiers'>('detectors')

  // Classes State (/api/v1/classes)
  const [classesData, setClassesData] = useState<ClassesResponse | null>(null)
  const [classesLoading, setClassesLoading] = useState(false)
  const [classesSearch, setClassesSearch] = useState<string>('')

  // 1. Fetch One-Time Health Snapshot on Mount & Preload Tab Counts
  useEffect(() => {
    AiopsService.getSystemHealth()
      .then((data) => setHealth(data))
      .catch((err) => console.warn('Could not fetch initial system health:', err))

    AiopsService.getModels()
      .then((data) => setModelsData(data))
      .catch(() => {})

    AiopsService.getClasses()
      .then((data) => setClassesData(data))
      .catch(() => {})
  }, [])

  // 2. Fetch Models when Tab is Opened
  useEffect(() => {
    if (activeTab === 'models' && !modelsData && !modelsLoading) {
      setModelsLoading(true)
      AiopsService.getModels()
        .then((data) => {
          setModelsData(data)
          setModelsLoading(false)
        })
        .catch((err) => {
          console.warn('Failed to fetch models:', err)
          setModelsLoading(false)
        })
    }
  }, [activeTab, modelsData, modelsLoading])

  // 3. Fetch Classes when Tab is Opened
  useEffect(() => {
    if (activeTab === 'classes' && !classesData && !classesLoading) {
      setClassesLoading(true)
      AiopsService.getClasses()
        .then((data) => {
          setClassesData(data)
          setClassesLoading(false)
        })
        .catch((err) => {
          console.warn('Failed to fetch classes:', err)
          setClassesLoading(false)
        })
    }
  }, [activeTab, classesData, classesLoading])

  // 4. Real-time SSE Stream (Single Persistent Connection)
  useEffect(() => {
    if (!isStreaming || activeTab !== 'metrics') return

    let isSubscribed = true
    let cleanupFn: (() => void) | null = null

    const timer = setTimeout(() => {
      if (!isSubscribed) return
      cleanupFn = AiopsService.subscribeSystemMetricsStream(
        (data) => {
          if (!isSubscribed) return
          setMetrics(data)
          setMetricsLoading(false)
          setMetricsError(null)
          setLastUpdated(new Date().toLocaleTimeString())
        },
        (err) => {
          if (!isSubscribed) return
          console.warn('SSE stream error or reconnecting:', err)
          setMetricsError(t('mlops.metrics_reconnecting'))
        }
      )
    }, 50)

    return () => {
      isSubscribed = false
      clearTimeout(timer)
      if (cleanupFn) cleanupFn()
    }
  }, [isStreaming, activeTab, t])

  return (
    <div className="p-4 sm:p-6 lg:p-6 max-w-7xl mx-auto space-y-4 sm:space-y-5 w-full">
      {/* Page Title Only - Clean & Minimalist */}
      <PageHeader title={t('mlops.title')} />

      {/* Sleek Segmented Tab Navigation Bar - Compact, Icon-Free, Never Wraps */}
      <div className="p-1 bg-neutral-100 dark:bg-neutral-900/80 border border-neutral-200/80 dark:border-white/10 rounded-xl inline-flex items-center gap-1 shadow-2xs max-w-full overflow-x-auto flex-nowrap scrollbar-none">
        {/* Tab 1: Live Hardware Telemetry */}
        <button
          type="button"
          onClick={() => setActiveTab('metrics')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer shrink-0 ${
            activeTab === 'metrics'
              ? 'bg-white dark:bg-[#0A171C] text-neutral-900 dark:text-white shadow-xs border border-neutral-200/60 dark:border-white/10 font-bold'
              : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/5 border border-transparent'
          }`}
        >
          <span>{t('mlops.tab_metrics')}</span>
          {isStreaming && (
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
          )}
        </button>

        {/* Tab 2: Model Weights Catalog */}
        <button
          type="button"
          onClick={() => setActiveTab('models')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer shrink-0 ${
            activeTab === 'models'
              ? 'bg-white dark:bg-[#0A171C] text-neutral-900 dark:text-white shadow-xs border border-neutral-200/60 dark:border-white/10 font-bold'
              : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/5 border border-transparent'
          }`}
        >
          <span>{isEn ? 'Model Files' : 'Tệp mô hình'}</span>
          {modelsData && (
            <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-neutral-200/70 dark:bg-white/10 text-neutral-600 dark:text-neutral-300">
              {modelsData.total_detectors + modelsData.total_classifiers}
            </span>
          )}
        </button>

        {/* Tab 3: Active Learning Benchmark */}
        <button
          type="button"
          onClick={() => setActiveTab('active-learning')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer shrink-0 ${
            activeTab === 'active-learning'
              ? 'bg-white dark:bg-[#0A171C] text-neutral-900 dark:text-white shadow-xs border border-neutral-200/60 dark:border-white/10 font-bold'
              : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/5 border border-transparent'
          }`}
        >
          <span>{isEn ? 'Benchmark' : 'Benchmark'}</span>
        </button>

        {/* Tab 4: 100 Dataset Classes */}
        <button
          type="button"
          onClick={() => setActiveTab('classes')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer shrink-0 ${
            activeTab === 'classes'
              ? 'bg-white dark:bg-[#0A171C] text-neutral-900 dark:text-white shadow-xs border border-neutral-200/60 dark:border-white/10 font-bold'
              : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/5 border border-transparent'
          }`}
        >
          <span>{t('mlops.tab_classes')}</span>
          {Boolean(classesData?.total_classes || classesData?.total || classesData?.classes?.length) && (
            <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-neutral-200/70 dark:bg-white/10 text-neutral-600 dark:text-neutral-300">
              {classesData?.total_classes ?? classesData?.total ?? classesData?.classes?.length}
            </span>
          )}
        </button>

        {/* Tab 5: Model Rebuild & Version Management */}
        <button
          type="button"
          onClick={() => setActiveTab('versions')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer shrink-0 ${
            activeTab === 'versions'
              ? 'bg-white dark:bg-[#0A171C] text-neutral-900 dark:text-white shadow-xs border border-neutral-200/60 dark:border-white/10 font-bold'
              : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/5 border border-transparent'
          }`}
        >
          <span>{isEn ? 'Model Versions' : 'Quản lý phiên bản'}</span>
        </button>
      </div>

      {/* Tab Contents protected by ErrorBoundary */}
      <ErrorBoundary
        key={activeTab}
        variant="card"
        title="Module AI MLOps tạm thời gặp sự cố"
        description="Đã xảy ra lỗi khi kết nối hoặc dựng dữ liệu từ AI Service (ai.signmap.site). Vui lòng thử lại tab này."
      >
      {/* Tab 1: Live Hardware & AI Telemetry Stream */}
      {activeTab === 'metrics' && (
        <HardwareMetricsTab
          metrics={metrics}
          metricsLoading={metricsLoading}
          metricsError={metricsError}
          isStreaming={isStreaming}
          setIsStreaming={setIsStreaming}
          health={health}
          lastUpdated={lastUpdated}
          formatUptime={formatUptime}
        />
      )}

      {/* Tab 2: AI Weights & Models Catalog */}
      {activeTab === 'models' && (
        <ModelsTab
          modelsData={modelsData}
          modelsLoading={modelsLoading}
          modelsSubTab={modelsSubTab}
          setModelsSubTab={setModelsSubTab}
        />
      )}

      {/* Tab 3: Active Learning Benchmark */}
      {activeTab === 'active-learning' && <ActiveLearningTab />}

      {/* Tab 4: 100 Dataset Classes */}
      {activeTab === 'classes' && (
        <ClassesTab
          classesData={classesData}
          classesLoading={classesLoading}
          classesSearch={classesSearch}
          setClassesSearch={setClassesSearch}
        />
      )}

      {/* Tab 5: Model Rebuild & Version Management */}
      {activeTab === 'versions' && (
        <ModelLifecycleTab />
      )}
      </ErrorBoundary>
    </div>
  )
}
