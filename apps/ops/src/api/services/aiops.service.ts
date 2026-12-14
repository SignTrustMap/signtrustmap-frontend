import { http, type ApiResponse } from '../client'
import i18n from '@/i18n'
import { API_ENDPOINTS, AIOPS_BASE_URL, AIOPS_FALLBACK_URL } from '../endpoints'
import { edgeFetch, getActiveAiopsBaseUrl, isFailoverStatus, markPrimaryDown } from '../edgeClient'
import type { ModelRetrainingRun } from '@shared/types'

export interface SystemHardwareMetrics {
  timestamp: string
  uptime_seconds: number
  cpu: {
    total_percent: number
    per_core_percent: number[]
    frequency_mhz: number
    core_count: number
  }
  memory: {
    total_mb: number
    used_mb: number
    free_mb: number
    available_mb: number
    percent: number
    swap_total_mb: number
    swap_used_mb: number
    swap_free_mb: number
    swap_percent: number
  }
  gpu: {
    available: boolean
    device_name: string
    load_percent: number
    memory_allocated_mb: number
    memory_reserved_mb: number
  }
  thermal: {
    cpu_temp_c: number
    gpu_temp_c: number
    soc_temp_c: number
    tj_temp_c: number
    all_zones: Record<string, number>
  }
  fan: {
    pwm: number
    speed_percent: number
    rpm: number
  }
  power: {
    voltage_v: number
    current_ma: number
    power_w: number
  }
  disks: Array<{
    device: string
    mountpoint: string
    fstype: string
    total_gb: number
    used_gb: number
    free_gb: number
    percent: number
    read_speed_kbps: number
    write_speed_kbps: number
  }>
  network: {
    download_speed_kbps: number
    upload_speed_kbps: number
    total_recv_mb: number
    total_sent_mb: number
  }
}

export interface ActiveLearningConfig {
  uncertaintyMargin?: string
  minSamplesForAutoRetrain?: number
  defaultStrategy?: string
  defaultTopK?: number
}

export interface SystemHealthResponse {
  status: 'healthy' | 'unhealthy' | 'degraded' | string
  dependencies: {
    cuda: {
      status: string
      available: boolean
      device: string
      error: string | null
    }
    tensorrt: {
      status: string
      available: boolean
      version: string
      trtexec_available: boolean
      error: string | null
    }
    minio: {
      status: string
      error: string | null
    }
  }
}

export interface ModelArtifactItem {
  filename: string
  format: 'engine' | 'onnx' | 'pt' | string
  size_bytes: number
  size_human: string
  modified_at: string
  is_loaded: boolean
}

export interface ModelsResponse {
  total_detectors: number
  total_classifiers: number
  loaded_detector: string | null
  loaded_classifier: string | null
  detectors: ModelArtifactItem[]
  classifiers: ModelArtifactItem[]
}

export interface ActiveLearningStrategiesResponse {
  strategies: string[]
  aggregation_methods: string[]
  default_strategy: string
  default_aggregation: string
  default_top_k: number
}

export interface DetectorConfig {
  active_model: string
  conf_thresh: number
}

export interface ClassifierConfig {
  active_model: string
  conf_thresh: number
  prompt_template: string
  temperature: number
}

export interface TimoConfig {
  alpha: number
  beta: number
}

export interface FewShotSupportConfig {
  shots_per_class: number
  min_shots_per_class: number
  num_anchors: number
  num_medoids: number
  min_crop_size: number
  min_sharpness: number
}

export interface ActiveLearningRuntimeConfig {
  strategy: 'r3_cec' | 'least_confidence' | string
  query_budget: number
  aggregation: 'avg' | 'max' | 'min' | 'sum' | string
  no_detection_score: number
  min_samples_detector: number
  min_samples_classifier: number
  discrepancy_thresh: number
  auto_trigger_retrain: boolean
  r3_cec_k_neighbors: number
  r3_cec_temperature: number
}

export interface SystemRuntimeConfig {
  model_idle_timeout: number
  cuda_device: number
}

export interface SystemConfigResponse {
  detector: DetectorConfig
  classifier: ClassifierConfig
  timo: TimoConfig
  few_shot_support: FewShotSupportConfig
  active_learning: ActiveLearningRuntimeConfig
  system: SystemRuntimeConfig
}

export type SystemConfigGroupName = keyof SystemConfigResponse

export interface SystemConfigUpdatePayload {
  detector?: {
    conf_thresh?: number
  }
  classifier?: {
    conf_thresh?: number
    prompt_template?: string
    temperature?: number
  }
  timo?: Partial<TimoConfig>
  few_shot_support?: Partial<FewShotSupportConfig>
  active_learning?: Partial<ActiveLearningRuntimeConfig>
  system?: Partial<SystemRuntimeConfig>
}

export interface ConfigResetResponse {
  status: string
  message: string
  config: SystemConfigResponse
}

// ── MLOps Model Lifecycle Types ─────────────────────────────────────────────

export interface ClassifierPoolStatus {
  active_version_id: number | null
  active_version_tag: string | null
  total_verified_crops_in_ai_db: number
  new_verified_crops_since_active_model: number
  affected_classes_count: number
  min_samples_threshold: number
  is_eligible_for_rebuild: boolean
  new_classes_count?: number
  new_classes?: AddedClassItem[]
  current_hyperparams: Record<string, any>
}

export interface DetectorPoolStatus {
  active_version_id: number | null
  active_version_tag: string | null
  data_source: string
  distinct_full_frames_count: number
  total_bounding_box_annotations: number
  min_samples_threshold: number
  is_eligible_for_retrain: boolean
  current_hyperparams?: Record<string, any>
}

export interface TrainingDataStatusResponse {
  status: string
  total_verified_signs_platform: number
  classifier_pool: ClassifierPoolStatus
  detector_pool: DetectorPoolStatus
}

export interface TrainingDataSyncResponse {
  synced: boolean
  total_verified: number
  updated_db_rows: number
  inserted_db_rows: number
  total_catalog_support_classes: number
}

export interface AddedClassItem {
  sign_code: string
  name_vi: string
  name_en: string
  current_verified_count: number
  support_shot_count?: number
  source?: 'verified_candidate' | 'support_shot' | 'both' | string
  preview_image_url?: string | null
  category?: string
}

export interface ChangedClassItem {
  sign_code: string
  name_vi: string
  name_en: string
  previous_samples_count: number
  current_samples_count: number
  delta_samples: number
  category?: string
}

export interface RemovedClassItem {
  sign_code: string
  name_vi: string
  name_en: string
  previous_samples_count: number
}

export interface ClassDistributionDiffResponse {
  status: string
  compared_with_version_id: number
  compared_version_tag: string
  total_classes_in_compared_model: number
  unchanged_classes_count: number
  added_classes: AddedClassItem[]
  changed_classes: ChangedClassItem[]
  removed_classes?: RemovedClassItem[]
}

export interface CatalogSignDistributionItem {
  class_id: number
  sign_code: string
  name_vi: string
  name_en: string
  category: string
  verified_count: number
}

export interface ClassDistributionResponse {
  status: string
  total_catalog_classes: number
  classes_with_verified_signs: number
  distribution: CatalogSignDistributionItem[]
}

export interface ClassifierRebuildRequest {
  version_tag: string
  note?: string
  alpha?: number
  beta?: number
  shots_per_class?: number
  min_shots_per_class?: number
  num_anchors?: number
  num_medoids?: number
  min_sharpness?: number
  force?: boolean
  sample_limit?: number | null
  [key: string]: any
}

export interface RebuildNewModelInfo {
  version_id: number
  version_tag: string
  is_active: boolean
  artifact_path?: string
  num_classes?: number
}

export interface RebuildEvaluationMetrics {
  sample_count?: number
  top1_accuracy?: number
  top5_accuracy?: number
  macro_f1?: number
  latency_ms?: number
  comparison_with_active?: {
    delta_accuracy?: string
    delta_f1?: string
    [key: string]: any
  }
  [key: string]: any
}

export interface PhaseDetailItem {
  key: string
  label: string
  value: string | number | boolean | null
  unit?: string | null
}

export interface RebuildPhaseItem {
  phase: string
  label: string
  status: string
  elapsed_ms: number
  items: PhaseDetailItem[]
  details?: Record<string, any>
}

export interface ClassifierRebuildResponse {
  status: string
  message: string
  new_model: RebuildNewModelInfo
  evaluation_metrics: RebuildEvaluationMetrics
  phases?: RebuildPhaseItem[]
}

export interface ModelVersionItem {
  id: number
  model_type: 'CLASSIFIER' | 'DETECTOR' | string
  version_tag: string
  is_active: boolean
  note: string | null
  created_at: string
  phases?: RebuildPhaseItem[]
}

export interface ModelDeleteResponse {
  status: string
  message: string
  deleted_version_id: number
  deleted_version_tag: string
  relinked_records: number
  deleted_artifacts: string[]
}

export interface BackboneVersionItem {
  id: number
  backbone_tag: string
  embedding_dim: number
  input_size: number
  artifact_path: string | null
  is_active: boolean
  note: string | null
  evaluation_samples_count: number
  candidate_embeddings_count: number
  created_at: string
}

export interface BackboneCreateRequest {
  backbone_tag: string
  embedding_dim: number
  input_size: number
  artifact_path?: string | null
  is_active?: boolean
  note?: string | null
}

export interface BackboneDeleteResponse {
  status: string
  message: string
  deleted_backbone_id: number
  deleted_backbone_tag: string
}

export interface MetricItem {
  metric_name: string
  metric_value: number
  split: string
}

export interface EvaluationMetricsResponse {
  version_id: number
  version_tag: string
  is_active: boolean
  created_at: string
  metrics: MetricItem[]
  phases?: RebuildPhaseItem[]
}

export interface SupportShotItem {
  role: 'ANCHOR' | 'MEDOID' | string
  s3_key: string
  image_url: string
  source: 'baseline' | 'verified_candidate' | string
}

export interface ClassSupportDiffItem {
  class_index: number
  sign_code: string
  class_name: string
  new_verified_count: number
  before_shots: SupportShotItem[]
  after_shots: SupportShotItem[]
}

export interface ClassifierSupportDiffResponse {
  version_id: number
  version_tag: string
  compare_to_version_id: number
  compare_to_version_tag: string
  affected_classes_count: number
  affected_classes: ClassSupportDiffItem[]
}

export interface OverallMetricDiffItem {
  key: string
  label: string
  before: number
  after: number
  delta: number
  unit?: string | null
}

export interface ClassEvaluationDeltaItem {
  class_index: number
  sign_code: string
  class_name: string
  test_sample_count: number
  before_acc: number
  after_acc: number
  delta_acc: number
  before_f1: number
  after_f1: number
  delta_f1: number
}

export interface ConfusionDiffItem {
  true_class_index: number
  true_sign_code: string
  pred_class_index: number
  pred_sign_code: string
  before_count: number
  after_count: number
  delta_count: number
}

export interface ClassifierEvaluationBreakdownResponse {
  version_id: number
  version_tag: string
  compare_to_version_id: number
  compare_to_version_tag: string
  split: 'TEST' | 'VAL' | string
  sample_count: number
  overall: Record<string, any>
  overall_items: OverallMetricDiffItem[]
  class_deltas: ClassEvaluationDeltaItem[]
  confusion_diffs: ConfusionDiffItem[]
}

export interface EvaluationSamplePrediction {
  class_index: number
  sign_code: string
  class_name: string
  confidence: number
  is_correct: boolean
}

export interface EvaluationSampleDiffItem {
  eval_id: number
  s3_key?: string | null
  image_url?: string | null
  change_type: 'improved' | 'regressed' | 'unchanged' | string
  true_class: {
    class_index: number
    sign_code: string
    class_name: string
  }
  before: EvaluationSamplePrediction
  after: EvaluationSamplePrediction
}

export interface EvaluationSampleDiffSummary {
  total_samples: number
  improved_count: number
  regressed_count: number
  unchanged_count: number
  filtered_count: number
}

export interface ClassifierEvaluationSamplesResponse {
  version_id: number
  version_tag: string
  compare_to_version_id: number
  compare_to_version_tag: string
  split: 'TEST' | 'VAL' | string
  summary: EvaluationSampleDiffSummary
  items: EvaluationSampleDiffItem[]
}

export interface ClassifierEvaluationSamplesParams {
  compare_to?: number | string | null
  split?: 'TEST' | 'VAL' | string
  change_type?: 'all' | 'improved' | 'regressed' | 'unchanged' | string
  true_class_index?: number
  pred_class_index?: number
  limit?: number
  offset?: number
}

export interface InferencePredictionItem {
  class_id: number
  class_index: number
  class_name: string
  confidence: number
  classify_confidence: number
  standard_code: string
  name_vi?: string | null
  is_new_in_version?: boolean
}

export interface InferenceDetectionItem {
  box_xyxy: [number, number, number, number]
  box_yolo: [number, number, number, number]
  source: 'detector' | 'full_image_fallback' | string
  detect_confidence: number
  detector_label: string
  top1: InferencePredictionItem
  top5: InferencePredictionItem[]
}

export interface InferenceTestClassifierVersionInfo {
  version_id: number
  version_tag: string
  is_active: boolean
  total_classes: number
}

export interface InferenceTestResponse {
  test_id: number
  status: 'DETECTED' | 'NO_DETECTION' | string
  original_filename: string
  s3_key?: string | null
  image_url: string
  image_width: number
  image_height: number
  detect_conf: number
  fallback_full_image: boolean
  detector_version?: {
    version_id?: number
    version_tag?: string
  } | string | null
  classifier_version: InferenceTestClassifierVersionInfo
  inference_time_ms: number
  detections_count: number
  detections: InferenceDetectionItem[]
  created_at: string
}

export interface InferenceTestHistoryParams {
  classifier_version_id?: number
  limit?: number
  offset?: number
}

export interface InferenceTestHistoryResponse {
  total: number
  items: InferenceTestResponse[]
}

export interface ModelDeployResponse {
  status: string
  message: string
  deployed_version_id: number
  version_tag: string
  is_active: boolean
  deployed_at: string
  batch_run_id?: string
}

export interface ModelRollbackResponse {
  status: string
  message: string
  rolled_back_from: number
  active_version_id: number
  version_tag: string
}

export interface ModelSwitchResponse {
  status: string
  message: string
  switched_to_version_id: number
  version_tag: string
  is_active: boolean
}

// ── Active Learning Benchmark Types ─────────────────────────────────────────

export interface ALBenchmarkRunRequest {
  force?: boolean
  recompute_baselines?: boolean
  rounds?: number
  budget_per_round?: number
  seeds?: number[]
  test_ratio?: number
  split_seed?: number
}

export interface ALBenchmarkRoundPoint {
  round: number
  cumulative_budget: number
  top1_acc_mean: number
  top1_acc_std: number
  top5_acc_mean: number
  top5_acc_std: number
  macro_f1_mean: number
  macro_f1_std: number
  class_coverage_mean: number
  selection_latency_ms: number
  eval_latency_ms: number
}

export interface ALBenchmarkBaselineMetrics {
  top1_accuracy: number
  top5_accuracy: number
  macro_f1: number
  latency_ms: number
}

export interface ALBenchmarkConfig {
  rounds: number
  budget_per_round: number
  total_budget: number
  seeds: number[]
  candidate_pool_size: number
  test_sample_count: number
  num_classes: number
  test_ratio: number
  split_seed: number
}

export interface ALBenchmarkResponse {
  status: 'COMPLETED' | 'RUNNING' | 'NOT_RUN' | string
  source: 'cached' | 'live' | string
  run_id?: string | null
  active_run_id?: string | null
  generated_at?: string | null
  stream_url?: string | null
  status_url?: string | null
  phases: RebuildPhaseItem[]
  baseline?: ALBenchmarkBaselineMetrics | null
  config?: ALBenchmarkConfig | null
  strategies: Record<string, ALBenchmarkRoundPoint[]>
}

export interface ALBenchmarkProgressEvent {
  strategy: string
  seed: number
  round: number
  top1_acc: number
  top5_acc: number
  macro_f1: number
  sel_latency_ms: number
  progress_pct: number
}

export interface ALBenchmarkRunStatusResponse {
  run_id: string
  status: 'RUNNING' | 'COMPLETED' | 'FAILED' | string
  progress_pct: number
  current_step?: ALBenchmarkProgressEvent | null
  phases: RebuildPhaseItem[]
  raw_logs: string[]
  next_log_offset: number
  results?: {
    generated_at?: string
    baseline?: ALBenchmarkBaselineMetrics
    config?: ALBenchmarkConfig
    phases?: RebuildPhaseItem[]
    strategies?: Record<string, ALBenchmarkRoundPoint[]>
  } | null
  error?: string | null
  started_at?: string | null
  finished_at?: string | null
}

export interface ALBenchmarkStreamHandlers {
  onPhase?: (phase: RebuildPhaseItem) => void
  onProgress?: (progress: ALBenchmarkProgressEvent) => void
  onRawLog?: (line: string) => void
  onCompleted?: (payload: ALBenchmarkResponse) => void
  onError?: (err: { run_id?: string; error?: string; isTransportError?: boolean }) => void
}

function resolveEdgeUrl(pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) {
    return pathOrUrl
  }
  const normalized = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`
  if (!AIOPS_BASE_URL) {
    return normalized
  }
  if (normalized === AIOPS_BASE_URL || normalized.startsWith(`${AIOPS_BASE_URL}/`)) {
    return normalized
  }
  return `${AIOPS_BASE_URL}${normalized}`
}

export const aiopsService = {
  /**
   * Fetch one-time infrastructure health snapshot (CUDA, TensorRT, MinIO)
   */
  getSystemHealth: async (): Promise<SystemHealthResponse> => {
    return edgeFetch<SystemHealthResponse>(API_ENDPOINTS.AIOPS.HEALTH)
  },

  /**
   * Fetch full AI Runtime & Subsystems Configuration Tree (/api/v1/config)
   */
  getConfig: async (): Promise<SystemConfigResponse> => {
    return edgeFetch<SystemConfigResponse>(API_ENDPOINTS.AIOPS.CONFIG)
  },

  /**
   * Fetch configuration for a specific subsystem group (/api/v1/config/{group_name})
   */
  getConfigGroup: async <K extends SystemConfigGroupName>(
    groupName: K | string
  ): Promise<Record<string, any>> => {
    return edgeFetch<Record<string, any>>(API_ENDPOINTS.AIOPS.CONFIG_GROUP(groupName))
  },

  /**
   * Update multiple configuration groups (PATCH /api/v1/config)
   */
  updateConfig: async (updates: SystemConfigUpdatePayload): Promise<SystemConfigResponse> => {
    return edgeFetch<SystemConfigResponse>(API_ENDPOINTS.AIOPS.CONFIG, {
      method: 'PATCH',
      data: updates,
    })
  },

  /**
   * Update configuration for a specific subsystem group (PATCH /api/v1/config/{group_name})
   */
  updateConfigGroup: async (
    groupName: SystemConfigGroupName | string,
    updates: Record<string, any>
  ): Promise<Record<string, any>> => {
    return edgeFetch<Record<string, any>>(API_ENDPOINTS.AIOPS.CONFIG_GROUP(groupName), {
      method: 'PATCH',
      data: updates,
    })
  },

  /**
   * Reset all AI system configuration to factory defaults (POST /api/v1/config/reset)
   */
  resetConfig: async (): Promise<ConfigResetResponse> => {
    return edgeFetch<ConfigResetResponse>(API_ENDPOINTS.AIOPS.CONFIG_RESET, {
      method: 'POST',
    })
  },

  /**
   * Fetch all AI Model Weights & Engines on NVIDIA Edge Node
   */
  getModels: async (): Promise<ModelsResponse> => {
    return edgeFetch<ModelsResponse>(API_ENDPOINTS.AIOPS.MODELS)
  },

  /**
   * Fetch available Active Learning Strategies & Aggregation Config
   */
  getStrategies: async (): Promise<ActiveLearningStrategiesResponse> => {
    return edgeFetch<ActiveLearningStrategiesResponse>(API_ENDPOINTS.AIOPS.STRATEGIES)
  },

  /**
   * Subscribe to live SSE Stream of NVIDIA Jetson Orin Hardware & AI Telemetry
   * Uses modern Fetch ReadableStream with custom headers to completely bypass Ngrok warnings and CORS issues
   */
  subscribeSystemMetricsStream: (
    onData: (data: SystemHardwareMetrics) => void,
    onError?: (err: any) => void
  ): (() => void) => {
    const controller = new AbortController()
    let isCancelled = false

    const startStream = async () => {
      try {
        const streamPath = '/api/v1/system/stream'
        const activeBase = getActiveAiopsBaseUrl()
        const streamHeaders = {
          'ngrok-skip-browser-warning': '69420',
          Accept: 'text/event-stream',
        }
        let response: Response
        // Use native fetch() for SSE text/event-stream ReadableStream (Axios browser adapter lacks incremental stream support)
        try {
          response = await fetch(`${activeBase}${streamPath}`, {
            method: 'GET',
            headers: streamHeaders,
            signal: controller.signal,
          })
          if (AIOPS_FALLBACK_URL && activeBase !== AIOPS_FALLBACK_URL && isFailoverStatus(response.status)) {
            markPrimaryDown()
            response = await fetch(`${AIOPS_FALLBACK_URL}${streamPath}`, {
              method: 'GET',
              headers: streamHeaders,
              signal: controller.signal,
            })
          }
        } catch (err) {
          if (AIOPS_FALLBACK_URL && activeBase !== AIOPS_FALLBACK_URL && !controller.signal.aborted) {
            markPrimaryDown()
            response = await fetch(`${AIOPS_FALLBACK_URL}${streamPath}`, {
              method: 'GET',
              headers: streamHeaders,
              signal: controller.signal,
            })
          } else {
            throw err
          }
        }

        if (!response.ok || !response.body) {
          throw new Error(
            i18n.t('ops:map_svc.stream_http_error', {
              status: response.status,
              statusText: response.statusText,
            })
          )
        }

        const reader = response.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ''

        while (!isCancelled) {
          const { done, value } = await reader.read()
          if (done) break

          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split('\n')
          buffer = lines.pop() || ''

          for (const line of lines) {
            const trimmed = line.trim()
            if (trimmed.startsWith('data:')) {
              try {
                const rawJson = trimmed.replace(/^data:\s*/, '')
                if (rawJson && rawJson !== '[DONE]') {
                  const parsed: SystemHardwareMetrics = JSON.parse(rawJson)
                  onData(parsed)
                }
              } catch (e) {
                console.warn('[SSE Parse Error]', e)
              }
            }
          }
        }
      } catch (err: any) {
        if (!isCancelled && err.name !== 'AbortError') {
          console.error('[SSE Stream Error]', err)
          if (onError) onError(err)
        }
      }
    }

    startStream()

    return () => {
      isCancelled = true
      controller.abort()
    }
  },

  /**
   * Fetch model retraining run history
   */
  getRetrainingRuns: async (): Promise<ApiResponse<ModelRetrainingRun[]>> => {
    return http.get<ApiResponse<ModelRetrainingRun[]>>(API_ENDPOINTS.AIOPS.RETRAINING_RUNS)
  },

  /**
   * Manually trigger a model retraining run
   */
  triggerRetrain: async (modelName?: string): Promise<ApiResponse<ModelRetrainingRun>> => {
    return http.post<ApiResponse<ModelRetrainingRun>>(API_ENDPOINTS.AIOPS.TRIGGER_RUN, { modelName })
  },

  /**
   * Get Active learning sampling configuration
   */
  getActiveLearningConfig: async (): Promise<ApiResponse<ActiveLearningConfig>> => {
    return http.get<ApiResponse<ActiveLearningConfig>>(API_ENDPOINTS.AIOPS.ACTIVE_LEARNING_CONFIG)
  },

  /**
   * Update Active learning sampling configuration
   */
  updateActiveLearningConfig: async (data: ActiveLearningConfig): Promise<ApiResponse<ActiveLearningConfig>> => {
    return http.put<ApiResponse<ActiveLearningConfig>>(API_ENDPOINTS.AIOPS.ACTIVE_LEARNING_CONFIG, data)
  },

  // ── MLOps Training Data & Lifecycle Operations ────────────────────────────

  /**
   * Sync verified candidates & catalog support shots from Backend to AI DB
   */
  syncTrainingData: async (): Promise<TrainingDataSyncResponse> => {
    return edgeFetch<TrainingDataSyncResponse>(API_ENDPOINTS.AIOPS.TRAINING_DATA_SYNC, {
      method: 'POST',
      timeoutMs: 30000,
    })
  },

  /**
   * Get training data status and rebuild eligibility
   */
  getTrainingDataStatus: async (): Promise<TrainingDataStatusResponse> => {
    return edgeFetch<TrainingDataStatusResponse>(API_ENDPOINTS.AIOPS.TRAINING_DATA_STATUS)
  },

  /**
   * Compare class sample distribution diff with active or specified model
   */
  getClassDistributionDiff: async (
    compareWithVersionId?: number,
    targetVersionId?: number | string
  ): Promise<ClassDistributionDiffResponse> => {
    return edgeFetch<ClassDistributionDiffResponse>(
      API_ENDPOINTS.AIOPS.TRAINING_DATA_DIFF(compareWithVersionId, targetVersionId)
    )
  },

  /**
   * Run Inference Test Sandbox on an uploaded image
   */
  runInferenceTest: async (formData: FormData): Promise<InferenceTestResponse> => {
    return edgeFetch<InferenceTestResponse>(API_ENDPOINTS.AIOPS.INFERENCE_TEST, {
      method: 'POST',
      data: formData,
      headers: { 'Content-Type': undefined },
      timeoutMs: 45000,
    })
  },

  /**
   * Fetch saved Inference Test Sandbox history
   */
  getInferenceTestHistory: async (
    params: InferenceTestHistoryParams = {}
  ): Promise<InferenceTestHistoryResponse> => {
    return edgeFetch<InferenceTestHistoryResponse>(
      API_ENDPOINTS.AIOPS.INFERENCE_TEST_HISTORY(params)
    )
  },

  /**
   * Fetch single Inference Test Sandbox result detail
   */
  getInferenceTestDetail: async (testId: number | string): Promise<InferenceTestResponse> => {
    return edgeFetch<InferenceTestResponse>(
      API_ENDPOINTS.AIOPS.INFERENCE_TEST_HISTORY_DETAIL(testId)
    )
  },

  /**
   * Delete saved Inference Test Sandbox record and MinIO image
   */
  deleteInferenceTest: async (
    testId: number | string
  ): Promise<{ deleted: boolean; test_id: number }> => {
    return edgeFetch<{ deleted: boolean; test_id: number }>(
      API_ENDPOINTS.AIOPS.INFERENCE_TEST_HISTORY_DETAIL(testId),
      { method: 'DELETE' }
    )
  },

  /**
   * Get full QCVN 41:2019 catalog class distribution with verified counts
   */
  getClassDistribution: async (): Promise<ClassDistributionResponse> => {
    return edgeFetch<ClassDistributionResponse>(API_ENDPOINTS.AIOPS.TRAINING_DATA_DISTRIBUTION)
  },

  /**
   * Rebuild TIMO Classifier and evaluate immediately
   */
  rebuildClassifier: async (payload: ClassifierRebuildRequest): Promise<ClassifierRebuildResponse> => {
    return edgeFetch<ClassifierRebuildResponse>(API_ENDPOINTS.AIOPS.CLASSIFIER_REBUILD, {
      method: 'POST',
      data: payload,
      timeoutMs: 60000,
    })
  },

  /**
   * Get classifier model version history
   */
  getClassifierVersions: async (): Promise<ModelVersionItem[]> => {
    return edgeFetch<ModelVersionItem[]>(API_ENDPOINTS.AIOPS.CLASSIFIER_VERSIONS)
  },

  getActiveSupportShots: async (signCode?: string): Promise<{
    version_id: number
    version_tag: string
    total_shots: number
    shots: Array<{
      id: string
      sign_code: string
      class_index: number
      role: string
      s3_key: string
      image_url: string | null
      source: string
    }>
  }> => {
    const query = signCode ? `?sign_code=${encodeURIComponent(signCode)}` : ''
    return edgeFetch(`${API_ENDPOINTS.AIOPS.CLASSIFIER_ACTIVE_SUPPORT_SHOTS}${query}`)
  },

  /**
   * Read dynamic evaluation metrics of a classifier version
   */
  getClassifierEvaluation: async (versionId: number | string): Promise<EvaluationMetricsResponse> => {
    return edgeFetch<EvaluationMetricsResponse>(API_ENDPOINTS.AIOPS.CLASSIFIER_EVALUATION(versionId))
  },

  /**
   * Compare support shots diff between a classifier version and reference version
   */
  getClassifierSupportDiff: async (
    versionId: number | string,
    compareTo?: number | string | null
  ): Promise<ClassifierSupportDiffResponse> => {
    return edgeFetch<ClassifierSupportDiffResponse>(
      API_ENDPOINTS.AIOPS.CLASSIFIER_SUPPORT_DIFF(versionId, compareTo),
      { timeoutMs: 30000 }
    )
  },

  /**
   * Get per-class deltas and confusion matrix diffs between two classifier versions
   */
  getClassifierEvaluationBreakdown: async (
    versionId: number | string,
    compareTo?: number | string | null,
    split: 'TEST' | 'VAL' | string = 'TEST'
  ): Promise<ClassifierEvaluationBreakdownResponse> => {
    return edgeFetch<ClassifierEvaluationBreakdownResponse>(
      API_ENDPOINTS.AIOPS.CLASSIFIER_EVALUATION_BREAKDOWN(versionId, compareTo, split),
      { timeoutMs: 45000 }
    )
  },

  /**
   * Get paginated evaluation test/val samples diff between two classifier versions
   */
  getClassifierEvaluationSamples: async (
    versionId: number | string,
    params: ClassifierEvaluationSamplesParams = {}
  ): Promise<ClassifierEvaluationSamplesResponse> => {
    return edgeFetch<ClassifierEvaluationSamplesResponse>(
      API_ENDPOINTS.AIOPS.CLASSIFIER_EVALUATION_SAMPLES(versionId, params),
      { timeoutMs: 45000 }
    )
  },

  /**
   * Deploy a classifier version to production
   */
  deployClassifier: async (versionId: number | string): Promise<ModelDeployResponse> => {
    return edgeFetch<ModelDeployResponse>(API_ENDPOINTS.AIOPS.CLASSIFIER_DEPLOY(versionId), {
      method: 'POST',
    })
  },

  /**
   * Rollback classifier to previous active version
   */
  rollbackClassifier: async (): Promise<ModelRollbackResponse> => {
    return edgeFetch<ModelRollbackResponse>(API_ENDPOINTS.AIOPS.CLASSIFIER_ROLLBACK, {
      method: 'POST',
    })
  },

  /**
   * Switch active classifier to any historical version
   */
  switchClassifier: async (versionId: number | string): Promise<ModelSwitchResponse> => {
    return edgeFetch<ModelSwitchResponse>(API_ENDPOINTS.AIOPS.CLASSIFIER_SWITCH(versionId), {
      method: 'POST',
    })
  },

  /**
   * Get detector model version history (no rebuild endpoint exists)
   */
  getDetectorVersions: async (): Promise<ModelVersionItem[]> => {
    return edgeFetch<ModelVersionItem[]>(API_ENDPOINTS.AIOPS.DETECTOR_VERSIONS)
  },

  /**
   * Read dynamic evaluation metrics of a detector version
   */
  getDetectorEvaluation: async (versionId: number | string): Promise<EvaluationMetricsResponse> => {
    return edgeFetch<EvaluationMetricsResponse>(API_ENDPOINTS.AIOPS.DETECTOR_EVALUATION(versionId))
  },

  /**
   * Deploy a detector version to production
   */
  deployDetector: async (versionId: number | string): Promise<ModelDeployResponse> => {
    return edgeFetch<ModelDeployResponse>(API_ENDPOINTS.AIOPS.DETECTOR_DEPLOY(versionId), {
      method: 'POST',
    })
  },

  /**
   * Rollback detector to previous active version
   */
  rollbackDetector: async (): Promise<ModelRollbackResponse> => {
    return edgeFetch<ModelRollbackResponse>(API_ENDPOINTS.AIOPS.DETECTOR_ROLLBACK, {
      method: 'POST',
    })
  },

  /**
   * Switch active detector to any historical version
   */
  switchDetector: async (versionId: number | string): Promise<ModelSwitchResponse> => {
    return edgeFetch<ModelSwitchResponse>(API_ENDPOINTS.AIOPS.DETECTOR_SWITCH(versionId), {
      method: 'POST',
    })
  },

  /**
   * Delete a classifier version
   */
  deleteClassifierVersion: async (versionId: number | string): Promise<ModelDeleteResponse> => {
    return edgeFetch<ModelDeleteResponse>(API_ENDPOINTS.AIOPS.CLASSIFIER_VERSION_BY_ID(versionId), {
      method: 'DELETE',
    })
  },

  /**
   * Delete a detector version
   */
  deleteDetectorVersion: async (versionId: number | string): Promise<ModelDeleteResponse> => {
    return edgeFetch<ModelDeleteResponse>(API_ENDPOINTS.AIOPS.DETECTOR_VERSION_BY_ID(versionId), {
      method: 'DELETE',
    })
  },

  /**
   * List all backbone versions
   */
  listBackbones: async (): Promise<BackboneVersionItem[]> => {
    return edgeFetch<BackboneVersionItem[]>(API_ENDPOINTS.AIOPS.BACKBONES)
  },

  /**
   * Get the currently active backbone
   */
  getActiveBackbone: async (): Promise<BackboneVersionItem> => {
    return edgeFetch<BackboneVersionItem>(API_ENDPOINTS.AIOPS.BACKBONES_ACTIVE)
  },

  /**
   * Register a new backbone version
   */
  createBackbone: async (payload: BackboneCreateRequest): Promise<BackboneVersionItem> => {
    return edgeFetch<BackboneVersionItem>(API_ENDPOINTS.AIOPS.BACKBONES, {
      method: 'POST',
      data: payload,
    })
  },

  /**
   * Activate a backbone version
   */
  activateBackbone: async (backboneId: number | string): Promise<BackboneVersionItem> => {
    return edgeFetch<BackboneVersionItem>(API_ENDPOINTS.AIOPS.BACKBONE_ACTIVATE(backboneId), {
      method: 'POST',
    })
  },

  /**
   * Delete a backbone version
   */
  deleteBackbone: async (backboneId: number | string): Promise<BackboneDeleteResponse> => {
    return edgeFetch<BackboneDeleteResponse>(API_ENDPOINTS.AIOPS.BACKBONE_BY_ID(backboneId), {
      method: 'DELETE',
    })
  },

  /**
   * Get latest cached Active Learning benchmark result or active run metadata
   */
  getAlBenchmark: async (): Promise<ALBenchmarkResponse> => {
    return edgeFetch<ALBenchmarkResponse>(API_ENDPOINTS.AIOPS.AL_BENCHMARK, {
      timeoutMs: 30000,
    })
  },

  /**
   * Load cached benchmark matching config (force=false) or start a new live run (force=true)
   */
  runOrLoadAlBenchmark: async (payload: ALBenchmarkRunRequest = {}): Promise<ALBenchmarkResponse> => {
    return edgeFetch<ALBenchmarkResponse>(API_ENDPOINTS.AIOPS.AL_BENCHMARK, {
      method: 'POST',
      data: payload,
      timeoutMs: 30000,
    })
  },

  /**
   * Poll live benchmark run status & incremental raw logs (fallback when SSE drops)
   */
  getAlBenchmarkRunStatus: async (
    runId: string,
    logOffset: number = 0
  ): Promise<ALBenchmarkRunStatusResponse> => {
    return edgeFetch<ALBenchmarkRunStatusResponse>(
      API_ENDPOINTS.AIOPS.AL_BENCHMARK_RUN_STATUS(runId, logOffset),
      { timeoutMs: 20000 }
    )
  },

  /**
   * Subscribe to named SSE events for a live Active Learning benchmark run
   */
  subscribeAlBenchmarkStream: (
    streamUrl: string,
    handlers: ALBenchmarkStreamHandlers
  ): (() => void) => {
    const controller = new AbortController()
    let isCancelled = false
    let receivedTerminalEvent = false

    const dispatchBlock = (rawBlock: string) => {
      const lines = rawBlock.split(/\r?\n/)
      let eventName = 'message'
      const dataLines: string[] = []

      for (const line of lines) {
        if (!line || line.startsWith(':')) continue
        if (line.startsWith('event:')) {
          eventName = line.slice('event:'.length).trim()
        } else if (line.startsWith('data:')) {
          dataLines.push(line.slice('data:'.length).trimStart())
        }
      }

      if (dataLines.length === 0) return
      const payloadText = dataLines.join('\n')
      if (!payloadText || payloadText === '[DONE]') return

      try {
        const parsed = JSON.parse(payloadText)
        if (eventName === 'phase') {
          handlers.onPhase?.(parsed as RebuildPhaseItem)
        } else if (eventName === 'progress') {
          handlers.onProgress?.(parsed as ALBenchmarkProgressEvent)
        } else if (eventName === 'raw_log') {
          if (typeof parsed?.line === 'string') {
            handlers.onRawLog?.(parsed.line)
          }
        } else if (eventName === 'completed') {
          receivedTerminalEvent = true
          handlers.onCompleted?.(parsed as ALBenchmarkResponse)
        } else if (eventName === 'error') {
          receivedTerminalEvent = true
          handlers.onError?.({
            run_id: parsed?.run_id,
            error: parsed?.error || 'Benchmark execution failed',
            isTransportError: false,
          })
        }
      } catch (err) {
        console.warn('[AL Benchmark SSE Parse Error]', err)
      }
    }

    const startStream = async () => {
      try {
        // Use native fetch() for SSE text/event-stream ReadableStream (Axios browser adapter lacks incremental stream support)
        const response = await fetch(resolveEdgeUrl(streamUrl), {
          method: 'GET',
          headers: {
            'ngrok-skip-browser-warning': '69420',
            Accept: 'text/event-stream',
          },
          signal: controller.signal,
        })

        if (!response.ok || !response.body) {
          throw new Error(
            i18n.t('ops:map_svc.stream_http_error', {
              status: response.status,
              statusText: response.statusText,
            })
          )
        }

        const reader = response.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ''

        while (!isCancelled) {
          const { done, value } = await reader.read()
          if (done) break

          buffer += decoder.decode(value, { stream: true })
          const blocks = buffer.split(/\r?\n\r?\n/)
          buffer = blocks.pop() || ''

          for (const block of blocks) {
            if (block.trim()) {
              dispatchBlock(block)
            }
          }
        }

        if (!isCancelled && buffer.trim()) {
          dispatchBlock(buffer)
        }

        if (!isCancelled && !receivedTerminalEvent) {
          handlers.onError?.({
            error: 'Stream ended unexpectedly before completion',
            isTransportError: true,
          })
        }
      } catch (err: any) {
        if (!isCancelled && err?.name !== 'AbortError' && !receivedTerminalEvent) {
          handlers.onError?.({
            error: err?.message || 'SSE connection error',
            isTransportError: true,
          })
        }
      }
    }

    startStream()

    return () => {
      isCancelled = true
      controller.abort()
    }
  },
}

export const AiopsService = aiopsService
