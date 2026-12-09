/**
 * Centralized API Endpoints registry for SignTrustMap Ops & Admin workspace
 * Fully aligned with NestJS Backend (apps/nestjs) and global prefix /api/v1
 */

import { env } from '@/config/env'

/**
 * Base URL for the Jetson Orin Edge AI Node runtime (AIOps).
 * Pulled dynamically from centralized env configuration.
 */
export const AIOPS_BASE_URL: string = env.aiopsEdgeUrl.replace(/\/$/, '')
export const AIOPS_FALLBACK_URL: string = env.aiFallbackUrl.replace(/\/$/, '')

export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: '/api/v1/auth/login',
    LOGOUT: '/api/v1/auth/logout',
    ME: '/api/v1/auth/me',
    REFRESH_TOKEN: '/api/v1/auth/refresh-token',
    FORGOT_PASSWORD: '/api/v1/auth/forgot-password',
    RESET_PASSWORD: '/api/v1/auth/reset-password',
    VERIFY_OTP: '/api/v1/auth/verify-otp',
  },

  // ── Admin Identity & User Management ──────────────────────────────
  USERS: {
    BASE: '/api/v1/admin/users',
    DETAIL: (userId: string) => `/api/v1/admin/users/${userId}`,
    UPDATE_ROLE: (userId: string) => `/api/v1/admin/users/${userId}/roles`,
    ASSIGN_ROLE: (userId: string) => `/api/v1/admin/users/${userId}/roles`,
    TOGGLE_STATUS: (userId: string) => `/api/v1/admin/users/${userId}/status`,
    UPDATE_STATUS: (userId: string) => `/api/v1/admin/users/${userId}/status`,
    LOW_RELIABILITY: '/api/v1/admin/users/low-reliability',
    BAN_WAVE: '/api/v1/admin/users/ban-wave',
    STATISTICS_SUMMARY: '/api/v1/admin/users/statistics/summary',
  },

  ROLES: {
    BASE: '/api/v1/roles',
    DETAIL: (roleId: string) => `/api/v1/roles/${roleId}`,
    UPDATE_PERMISSIONS: (roleId: string) => `/api/v1/roles/${roleId}/permissions`,
  },

  // ── Security & Audit Logs ─────────────────────────────────────────
  AUDIT: {
    LOGS: '/api/v1/admin/audit-logs',
    TASK_HISTORY: '/api/v1/admin/tasks/history',
    TASK_HISTORY_DETAIL: (taskId: string) => `/api/v1/admin/tasks/${encodeURIComponent(taskId)}/history`,
  },

  // ── Admin Bounty Board ────────────────────────────────────────────
  BOUNTY_BOARD: {
    LIST: '/api/v1/admin/bounty-board',
  },

  // ── Admin Verified Signs Governance ───────────────────────────────
  ADMIN_SIGNS: {
    DELETE: (id: string) => `/api/v1/admin/signs/${encodeURIComponent(id)}`,
    FRESHNESS: (id: string) => `/api/v1/admin/signs/${encodeURIComponent(id)}/freshness`,
  },

  // ── GIS Spatial Data Export ───────────────────────────────────────
  EXPORTS: {
    SIGNS: (format: string = 'geojson', status?: string) =>
      `/api/v1/admin/signs/export?format=${encodeURIComponent(format)}${status ? `&status=${encodeURIComponent(status)}` : ''}`,
    TRIGGER: '/api/v1/admin/signs/export',
    HISTORY: '/api/v1/admin/signs/export',
    DOWNLOAD: (jobId: string) => `/api/v1/spatial/exports/${jobId}/download`,
  },

  // ── Traffic Sign Catalog Governance ───────────────────────────────
  CATALOG: {
    BASE: '/api/v1/catalog/sign-types',
    SIGN_TYPES: '/api/v1/catalog/sign-types',
    SIGN_TYPE_DETAIL: (id: number | string) => `/api/v1/catalog/sign-types/${id}`,
    SIGN_TYPE_HARD_DELETE: (id: number | string) => `/api/v1/catalog/sign-types/${id}/hard`,
    CATEGORIES: '/api/v1/catalog/categories',
    CATEGORY_DETAIL: (id: number | string) => `/api/v1/catalog/categories/${id}`,
    SUPPORT_SHOTS: (signTypeId: number | string) => `/api/v1/catalog/sign-types/${signTypeId}/support-shots`,
    SUPPORT_SHOT_DETAIL: (signTypeId: number | string, imageId: string) =>
      `/api/v1/catalog/sign-types/${signTypeId}/support-shots/${imageId}`,
    SUPPORT_SHOT_PIN: (signTypeId: number | string, imageId: string) =>
      `/api/v1/catalog/sign-types/${signTypeId}/support-shots/${imageId}/pin`,
    REBUILD_PROTOTYPES: '/api/v1/catalog/rebuild-prototypes',
    PUBLISH_VERSION: '/api/v1/catalog/publish-version',
    SYNC_EMBEDDINGS: '/api/v1/catalog/sync-embeddings',
    REPROCESS: (id: number | string) => `/api/v1/catalog/sign-types/${id}/reprocess-candidates`,
    MISSING_REPORTS: {
      BASE: '/api/v1/moderation/missing-type-reports',
      DETAIL: (id: string) => `/api/v1/moderation/missing-type-reports/${id}`,
      APPROVE: (id: string) => `/api/v1/moderation/missing-type-reports/${id}/approve-and-create-type`,
      MERGE: (id: string) => `/api/v1/moderation/missing-type-reports/${id}`,
    },
  },

  // ── Moderation, Disputes & Missing Type Reports ───────────────────
  MODERATION: {
    MISSING_TYPE_REPORTS: '/api/v1/moderation/missing-type-reports',
    MISSING_TYPE_REPORT_DETAIL: (id: string) => `/api/v1/moderation/missing-type-reports/${id}`,
    APPROVE_AND_CREATE_TYPE: (id: string) => `/api/v1/moderation/missing-type-reports/${id}/approve-and-create-type`,
    ADMIN_ACTION: (id: string) => `/api/v1/moderation/missing-type-reports/${id}/admin-action`,
    CASES: '/api/v1/moderation/cases',
    CASE_DETAIL: (id: string) => `/api/v1/moderation/cases/${id}`,
    RESOLVE_CASE: (id: string) => `/api/v1/moderation/cases/${id}/resolve`,
    MANUAL_ANNOTATIONS: '/api/v1/moderation/manual-annotations',
    MANUAL_ANNOTATION_DETAIL: (id: string) => `/api/v1/moderation/manual-annotations/${encodeURIComponent(id)}`,
    MANUAL_ANNOTATION_RESOLVE: (id: string) => `/api/v1/moderation/manual-annotations/${encodeURIComponent(id)}/resolve`,
    USER_PROFILE: (id: string) => `/api/v1/moderation/users/${id}`,
    REPORT_FROM_REVIEW: '/api/v1/reviews/missing-type',
    CANDIDATES: '/api/v1/reviews/candidates',
    CANDIDATE_QUEUE: '/api/v1/reviews/queue',
    CANDIDATE_DETAIL: (id: string) => `/api/v1/reviews/candidates/${id}`,
    DECISION: (id: string) => `/api/v1/reviews/${id}/vote`,
    REQUEST_RECAPTURE: (candidateId: string) => `/api/v1/reviews/candidates/${candidateId}/request-recapture`,
    CANDIDATE_RECAPTURES: (candidateId: string) => `/api/v1/reviews/candidates/${candidateId}/recaptures`,
    REPORTS: '/api/v1/moderation/cases',
    TASKS: '/api/v1/revalidation/tasks',
  },

  ESCALATIONS: {
    BASE: '/api/v1/moderation/cases',
    DETAIL: (caseId: string) => `/api/v1/moderation/cases/${caseId}`,
    RESOLVE: (caseId: string) => `/api/v1/moderation/cases/${caseId}/resolve`,
  },

  // ── System Configuration (Parameters, Consensus, Route Matrix) ───
  SETTINGS: {
    SYSTEM_PARAMETERS: '/api/v1/admin/system-parameters',
    SYSTEM_PARAMETER_KEY: (key: string) => `/api/v1/admin/system-parameters/${encodeURIComponent(key)}`,
    CONSENSUS_CONFIG: '/api/v1/admin/consensus/config',
    ROUTE_MATRIX: '/api/v1/admin/routes/matrix',
    ROUTE_MATRIX_DETAIL: (id: number | string) => `/api/v1/admin/routes/matrix/${id}`,
    FRESHNESS_RULES: '/api/v1/admin/freshness-rules',
    FRESHNESS_RULE_DETAIL: (id: number | string) => `/api/v1/admin/freshness-rules/${id}`,
    BASE: '/api/v1/admin/system-parameters',
    INGESTION: '/api/v1/admin/system-parameters',
    CONSENSUS: '/api/v1/admin/consensus/config',
    FRESHNESS: '/api/v1/admin/routes/matrix',
    MODERATION: '/api/v1/admin/system-parameters',
    MAINTENANCE: '/api/v1/admin/system-parameters/maintenance_mode',
    SYSTEM_SWITCHES: '/api/v1/admin/system-switches',
    SYSTEM_SWITCH_KEY: (key: string) => `/api/v1/admin/system-switches/${encodeURIComponent(key)}`,
    DEMO_MODE_ENABLE: '/api/v1/admin/system-switches/demo-mode/enable',
    DEMO_MODE_DISABLE: '/api/v1/admin/system-switches/demo-mode/disable',
    SYSTEM_METRICS: '/api/v1/admin/system/metrics',
    SYSTEM_STREAM: '/api/v1/admin/system/stream',
  },

  // ── Economy, Rewards & Wallet Adjustments ─────────────────────────
  ECONOMY: {
    RULES: '/api/v1/admin/rewards/rules',
    RULE_DETAIL: (id: number | string) => `/api/v1/admin/rewards/rules/${id}`,
    RULE_TOGGLE: (id: number | string) => `/api/v1/admin/rewards/rules/${id}/toggle`,
    WALLET_ADJUST: (id: string) => `/api/v1/admin/wallets/${id}/adjust`,
    WALLET_FREEZE: (id: string) => `/api/v1/admin/wallets/${id}/freeze`,
    TOPUP_PACKAGES: '/api/v1/admin/topup-packages',
    TOPUP_PACKAGES_PUBLIC: '/api/v1/payments/packages',
    TOPUP_PACKAGES_CLEANUP: '/api/v1/admin/topup-packages/cleanup-custom',
    TOPUP_PACKAGE_DETAIL: (id: number | string) => `/api/v1/admin/topup-packages/${id}`,
    TOPUP_PACKAGE_TOGGLE: (id: number | string) => `/api/v1/admin/topup-packages/${id}/toggle`,
    PAYMENT_ORDERS: '/api/v1/admin/payment-orders',
    PAYMENT_ORDERS_SUMMARY: '/api/v1/admin/payment-orders/summary',
    PAYMENT_ORDER_DETAIL: (id: string) => `/api/v1/admin/payment-orders/${id}`,
    PAYMENT_ORDER_STATUS: (id: string) => `/api/v1/admin/payment-orders/${id}/status`,
    PAYMENT_ORDERS_EXPIRE_STALE: '/api/v1/admin/payment-orders/expire-stale',
    CREDITS_APPROVAL: {
      BASE: '/api/v1/admin/rewards/approvals',
      DETAIL: (id: string) => `/api/v1/admin/rewards/approvals/${id}`,
      DECIDE: (id: string) => `/api/v1/admin/rewards/approvals/${id}/decide`,
      FREEZE_WALLET: (walletId: string) => `/api/v1/admin/wallets/${walletId}/freeze`,
      ADJUST_WALLET: (walletId: string) => `/api/v1/admin/wallets/${walletId}/adjust`,
    },
  },

  // ── Verified Signs & Spatial Administration ───────────────────────
  SIGNS: {
    BASE: '/api/v1/signs',
    MAP: '/api/v1/signs',
    DETAIL: (id: string) => `/api/v1/signs/${id}`,
    ALONG_ROUTE: '/api/v1/signs/along-route',
    CONFIRM: (id: string) => `/api/v1/signs/${id}/confirm`,
    HISTORY: (id: string) => `/api/v1/signs/${id}/history`,
    NEARBY: '/api/v1/signs',
    REPORT_ISSUE: (id: string) => `/api/v1/signs/${id}/confirm`,
  },

  SPATIAL: {
    SIGNS: '/api/v1/signs',
    SIGN_DETAIL: (id: string) => `/api/v1/signs/${id}`,
    OVERRIDE: (id: string) => `/api/v1/signs/${id}`,
    DELETE_MALICIOUS: (id: string) => `/api/v1/signs/${id}`,
    RESOLVE: '/api/v1/spatial/resolve',
    SEARCH: '/api/v1/spatial/search',
    BACKFILL: '/api/v1/spatial/backfill',
  },

  // ── Revalidation Field Tasks & Evidence Verification ──────────────
  REVALIDATION: {
    TASKS: '/api/v1/revalidation/tasks',
    TASKS_SUMMARY: '/api/v1/revalidation/tasks/summary',
    TASK_DETAIL: (id: string) => `/api/v1/revalidation/tasks/${id}`,
    TASK_MAP: '/api/v1/revalidation/tasks/map',
    TASK_CHECK_IN: (id: string) => `/api/v1/revalidation/tasks/${id}/check-in`,
    TASK_EVIDENCES: (id: string) => `/api/v1/revalidation/tasks/${id}/evidences`,
    SIGN_EVIDENCES: (id: string) => `/api/v1/revalidation/signs/${id}/evidences`,
    TASK_SUBMIT_EVIDENCE: (id: string) => `/api/v1/revalidation/tasks/${id}/evidence`,
    TASK_FINALIZE: (taskId: string) => `/api/v1/revalidation/tasks/${taskId}/finalize`,
    TASK_RESOLVE: (taskId: string) => `/api/v1/revalidation/tasks/${taskId}/resolve`,
    TASK_EARLY_CLASSIFY: (taskId: string) => `/api/v1/revalidation/tasks/${taskId}/early-classify`,
    EVIDENCE_VOTE: (evidenceId: string) => `/api/v1/revalidation/evidence/${evidenceId}/vote`,
    EVIDENCE_QUEUE: '/api/v1/revalidation/evidence/queue',
    EVIDENCE_DECISIONS: (evidenceId: string) => `/api/v1/revalidation/evidence/${evidenceId}/decisions`,
    EVIDENCE_REQUEST_RECAPTURE: (evidenceId: string) => `/api/v1/revalidation/evidence/${evidenceId}/request-recapture`,
  },

  // ── Contributor Leaderboard ───────────────────────────────────────
  LEADERBOARD: {
    BASE: '/api/v1/leaderboard',
    REFRESH: '/api/v1/leaderboard/refresh',
  },

  // ── Navigation & GIS Routing ──────────────────────────────────────
  NAVIGATION: {
    ROUTING_DIRECTIONS: '/api/v1/routing/directions',
    VEHICLE_MODES: '/api/v1/routing/vehicle-modes',
    SIGNS_ALONG_ROUTE: '/api/v1/signs/along-route',
    SIGNS_IN_BOUNDS: '/api/v1/signs',
    ADDRESS_SEARCH: '/api/v1/addresses/search',
    GEOCODING_SEARCH: '/api/v1/geocoding/search',
    GEOCODING_REVERSE: '/api/v1/geocoding/reverse',
    SAVED_PLACES: '/api/v1/places/saved',
    RECENT_SEARCHES: '/api/v1/places/recent-searches',
    RECENT_SEARCH_DETAIL: (id: string) => `/api/v1/places/recent-searches/${id}`,
  },

  // ── AIOps & Edge AI Pipelines ─────────────────────────────────────
  AIOPS: {
    BASE: AIOPS_BASE_URL,
    HEALTH: '/api/v1/system/health',
    STREAM: `${AIOPS_BASE_URL}/api/v1/system/stream`,
    MODELS: '/api/v1/models',
    STRATEGIES: '/api/v1/active-learning/strategies',
    AL_BENCHMARK: '/api/v1/active-learning/benchmark',
    AL_BENCHMARK_RUN_STATUS: (runId: string, logOffset: number = 0) =>
      `/api/v1/active-learning/benchmark/runs/${encodeURIComponent(runId)}?log_offset=${encodeURIComponent(logOffset)}`,
    AL_BENCHMARK_RUN_STREAM: (runId: string) =>
      `/api/v1/active-learning/benchmark/runs/${encodeURIComponent(runId)}/stream`,
    CONFIG: '/api/v1/config',
    CONFIG_GROUP: (groupName: string) => `/api/v1/config/${encodeURIComponent(groupName)}`,
    CONFIG_RESET: '/api/v1/config/reset',
    PIPELINE_STATUS: '/api/v1/mlops/pipeline/status',
    RETRAINING_RUNS: '/api/v1/mlops/retraining-runs',
    TRIGGER_RUN: '/api/v1/mlops/retraining-runs/trigger',
    ACTIVE_LEARNING_CONFIG: '/api/v1/mlops/active-learning/config',

    // ── MLOps Model Rebuild & Lifecycle Endpoints ──────────────────
    TRAINING_DATA_SYNC: '/api/v1/training-data/sync',
    TRAINING_DATA_STATUS: '/api/v1/training-data/status',
    TRAINING_DATA_DIFF: (compareWithVersionId?: number, targetVersionId?: number | string) => {
      const params = new URLSearchParams()
      if (compareWithVersionId !== undefined && compareWithVersionId !== null) {
        params.set('compare_with_version_id', String(compareWithVersionId))
      }
      if (targetVersionId !== undefined && targetVersionId !== null && targetVersionId !== '') {
        params.set('target_version_id', String(targetVersionId))
      }
      const q = params.toString()
      return `/api/v1/training-data/class-distribution/diff${q ? `?${q}` : ''}`
    },
    TRAINING_DATA_DISTRIBUTION: '/api/v1/training-data/class-distribution',

    // Inference Test Sandbox
    INFERENCE_TEST: '/api/v1/inference/test',
    INFERENCE_TEST_HISTORY: (options?: {
      classifier_version_id?: number
      limit?: number
      offset?: number
    }) => {
      const params = new URLSearchParams()
      if (options?.classifier_version_id !== undefined && options?.classifier_version_id !== null) {
        params.set('classifier_version_id', String(options.classifier_version_id))
      }
      if (options?.limit !== undefined) params.set('limit', String(options.limit))
      if (options?.offset !== undefined) params.set('offset', String(options.offset))
      const q = params.toString()
      return `/api/v1/inference/test/history${q ? `?${q}` : ''}`
    },
    INFERENCE_TEST_HISTORY_DETAIL: (testId: number | string) =>
      `/api/v1/inference/test/history/${encodeURIComponent(testId)}`,

    // Classifier Lifecycle
    CLASSIFIER_REBUILD: '/api/v1/classifier/rebuild',
    CLASSIFIER_ACTIVE_SUPPORT_SHOTS: '/api/v1/classifier/active/support-shots',
    CLASSIFIER_VERSIONS: '/api/v1/classifier/versions',
    CLASSIFIER_EVALUATION: (versionId: number | string) => `/api/v1/classifier/versions/${versionId}/evaluation`,
    CLASSIFIER_SUPPORT_DIFF: (versionId: number | string, compareTo?: number | string | null) => {
      const q =
        compareTo !== undefined && compareTo !== null && compareTo !== ''
          ? `?compare_to=${encodeURIComponent(compareTo)}`
          : ''
      return `/api/v1/classifier/versions/${versionId}/support-diff${q}`
    },
    CLASSIFIER_EVALUATION_BREAKDOWN: (
      versionId: number | string,
      compareTo?: number | string | null,
      split: string = 'TEST'
    ) => {
      const params = new URLSearchParams()
      if (compareTo !== undefined && compareTo !== null && compareTo !== '') {
        params.set('compare_to', String(compareTo))
      }
      if (split) params.set('split', split)
      const q = params.toString()
      return `/api/v1/classifier/versions/${versionId}/evaluation/breakdown${q ? `?${q}` : ''}`
    },
    CLASSIFIER_EVALUATION_SAMPLES: (
      versionId: number | string,
      options: {
        compare_to?: number | string | null
        split?: string
        change_type?: string
        true_class_index?: number
        pred_class_index?: number
        limit?: number
        offset?: number
      } = {}
    ) => {
      const params = new URLSearchParams()
      if (options.compare_to !== undefined && options.compare_to !== null && options.compare_to !== '') {
        params.set('compare_to', String(options.compare_to))
      }
      if (options.split) params.set('split', options.split)
      if (options.change_type) params.set('change_type', options.change_type)
      if (options.true_class_index !== undefined && options.true_class_index !== null) {
        params.set('true_class_index', String(options.true_class_index))
      }
      if (options.pred_class_index !== undefined && options.pred_class_index !== null) {
        params.set('pred_class_index', String(options.pred_class_index))
      }
      if (options.limit !== undefined) params.set('limit', String(options.limit))
      if (options.offset !== undefined) params.set('offset', String(options.offset))
      const q = params.toString()
      return `/api/v1/classifier/versions/${versionId}/evaluation/samples${q ? `?${q}` : ''}`
    },
    CLASSIFIER_DEPLOY: (versionId: number | string) => `/api/v1/classifier/versions/${versionId}/deploy`,
    CLASSIFIER_ROLLBACK: '/api/v1/classifier/rollback',
    CLASSIFIER_SWITCH: (versionId: number | string) => `/api/v1/classifier/switch/${versionId}`,
    CLASSIFIER_VERSION_BY_ID: (versionId: number | string) => `/api/v1/classifier/versions/${versionId}`,

    // Detector Lifecycle (strictly no rebuild endpoint)
    DETECTOR_VERSIONS: '/api/v1/detector/versions',
    DETECTOR_EVALUATION: (versionId: number | string) => `/api/v1/detector/versions/${versionId}/evaluation`,
    DETECTOR_DEPLOY: (versionId: number | string) => `/api/v1/detector/versions/${versionId}/deploy`,
    DETECTOR_ROLLBACK: '/api/v1/detector/rollback',
    DETECTOR_SWITCH: (versionId: number | string) => `/api/v1/detector/switch/${versionId}`,
    DETECTOR_VERSION_BY_ID: (versionId: number | string) => `/api/v1/detector/versions/${versionId}`,

    // Backbone Versioning
    BACKBONES: '/api/v1/backbones',
    BACKBONES_ACTIVE: '/api/v1/backbones/active',
    BACKBONE_ACTIVATE: (backboneId: number | string) => `/api/v1/backbones/${backboneId}/activate`,
    BACKBONE_BY_ID: (backboneId: number | string) => `/api/v1/backbones/${backboneId}`,
  },
} as const
