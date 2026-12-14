import i18n from '@/i18n'

/**
 * Label mapping dictionaries for MLOps dynamic metric and hyperparameter rendering.
 * Strictly adheres to rules:
 * - Standard sentence case (capitalize only first word)
 * - Standard technical acronyms uppercase (GPU, AI, TIMO, Top-1, F1, mAP, FPS)
 * - Preferred standard English technical terms (Active learning, Classifier, Detector, Accuracy, Precision, Recall, Latency, Batch size, Epochs, Shots)
 * - No parenthetical explanations in labels
 */

const METRIC_LABEL_KEYS: Record<string, string> = {
  // Classifier metrics
  top1_accuracy: 'ops:aiops_core.metric_top1_accuracy',
  top5_accuracy: 'ops:aiops_core.metric_top5_accuracy',
  macro_f1: 'ops:aiops_core.metric_macro_f1',
  eval_latency_ms: 'ops:aiops_core.metric_eval_latency_ms',
  latency_ms: 'ops:aiops_core.metric_latency_ms',

  // Detector metrics
  map50: 'ops:aiops_core.metric_map50',
  map50_95: 'ops:aiops_core.metric_map50_95',
  precision: 'ops:aiops_core.metric_precision',
  recall: 'ops:aiops_core.metric_recall',
  fps: 'ops:aiops_core.metric_fps',
}

const PARAM_LABEL_KEYS: Record<string, string> = {
  alpha: 'ops:aiops_core.param_alpha',
  beta: 'ops:aiops_core.param_beta',
  shots_per_class: 'ops:aiops_core.param_shots_per_class',
  min_shots_per_class: 'ops:aiops_core.param_min_shots_per_class',
  num_anchors: 'ops:aiops_core.param_num_anchors',
  num_medoids: 'ops:aiops_core.param_num_medoids',
  min_sharpness: 'ops:aiops_core.param_min_sharpness',
  sample_limit: 'ops:aiops_core.param_sample_limit',
  epochs: 'ops:aiops_core.param_epochs',
  batch_size: 'ops:aiops_core.param_batch_size',
  imgsz: 'ops:aiops_core.param_imgsz',
}

export function getMetricDisplayLabel(metricName: string): string {
  const key = METRIC_LABEL_KEYS[metricName]
  if (key) return i18n.t(key)
  return metricName.replace(/_/g, ' ')
}

export function getParamDisplayLabel(paramKey: string): string {
  const key = PARAM_LABEL_KEYS[paramKey]
  if (key) return i18n.t(key)
  return paramKey.replace(/_/g, ' ')
}

export function formatMetricValue(metricName: string, val: number | string | undefined | null): string {
  if (val === undefined || val === null) return '-'
  const num = typeof val === 'number' ? val : parseFloat(val)
  if (isNaN(num)) return String(val)

  const name = metricName.toLowerCase()
  if (name.includes('accuracy') || name.includes('map') || name.includes('precision') || name.includes('recall')) {
    if (num <= 1 && num > 0) {
      return `${(num * 100).toFixed(2)}%`
    }
    return `${num.toFixed(2)}%`
  }
  if (name.includes('latency')) {
    return `${num.toFixed(num < 0.1 ? 4 : 2)} ms`
  }
  if (name.includes('f1')) {
    return num.toFixed(4)
  }
  return num % 1 === 0 ? num.toString() : num.toFixed(2)
}

/**
 * Validate `min_shots_per_class` and `shots_per_class` bounds.
 * Returns a localized error message if invalid, or `null` when valid.
 */
export function validateShotBounds(minShots: unknown, maxShots: unknown): string | null {
  const hasMin = minShots !== undefined && minShots !== null && minShots !== ''
  const hasMax = maxShots !== undefined && maxShots !== null && maxShots !== ''

  let parsedMin: number | null = null
  if (hasMin) {
    const num = typeof minShots === 'number' ? minShots : Number(minShots)
    if (!Number.isInteger(num) || num < 1) {
      return i18n.t('ops:aiops_core.err_min_shots_invalid')
    }
    parsedMin = num
  }

  let parsedMax: number | null = null
  if (hasMax) {
    const num = typeof maxShots === 'number' ? maxShots : Number(maxShots)
    if (!Number.isInteger(num) || num < 1) {
      return i18n.t('ops:aiops_core.err_max_shots_invalid')
    }
    parsedMax = num
  }

  if (parsedMin !== null && parsedMax !== null && parsedMin > parsedMax) {
    return i18n.t('ops:aiops_core.err_min_shots_exceeds_max')
  }

  return null
}
