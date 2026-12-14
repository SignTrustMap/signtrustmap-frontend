import { apiClient, http } from '../client'
import i18n from '@/i18n'
import { API_ENDPOINTS } from '../endpoints'

export interface BackendSystemMetrics {
  timestamp: string
  uptime_seconds: number
  process_uptime_seconds: number
  cpu: {
    total_percent: number | null
    per_core_percent: number[]
    core_count: number
  }
  memory: {
    total_mb: number
    available_mb: number
    used_mb: number
    percent: number
  }
  filesystem: {
    total_gb: number
    available_gb: number
    used_gb: number
  } | null
  network: {
    download_speed_kbps: number | null
    upload_speed_kbps: number | null
    total_recv_mb: number
    total_sent_mb: number
  } | null
}

export interface SystemParameterItem {
  id?: number
  key: string
  value: any
  description?: string | null
  category?: string
  domain?: string
  domainLabel?: string
  dataType?: string
  range?: string
  validationRules?: Record<string, any>
  requiresRestart?: boolean
  updated_at?: string
  updatedAt?: string
  updatedBy?: string | null
}

export interface ConsensusConfigItem {
  id?: number
  approvalThreshold: number
  rejectionThreshold: number
  minVotesRequired: number
  maxVotesLimit?: number
  alphaSmoothingFactor: number
  weightCorrect: number
  penaltyFalse: number
  minSampleBaseline?: number
  minReliabilityThreshold?: number
  consecutiveErrorLimit?: number
  suspensionCooldownDays?: number
  provisionalVoteWeight?: number
  provisionalMinReliabilityThreshold?: number
  provisionalConsecutiveErrorLimit?: number
  provisionalAutoBanEnabled?: boolean
  reason?: string
  isActive?: boolean
}

export interface RouteMatrixItem {
  id: number
  name?: string
  road_type?: string
  roadType?: string
  route_class?: string
  routeClass?: string
  name_vi?: string
  nameVi?: string
  default_lifetime_days?: number
  defaultLifetimeDays?: number
  revalidation_threshold_days?: number
  revalidationThresholdDays?: number
  reval_threshold_days?: number
  revalThresholdDays?: number
  spatial_buffer_meters?: number
  spatialBufferMeters?: number
  createdAt?: string
}

export interface UpdateRouteMatrixInput {
  roadType?: string
  defaultLifetimeDays?: number
  revalidationThresholdDays?: number
  spatialBufferMeters?: number
  reason?: string
}

export type FreshnessRulePriority = 'LOW' | 'MEDIUM' | 'HIGH'

export interface FreshnessRuleItem {
  id: number
  signCategoryId: number | null
  categoryCode?: string | null
  categoryNameEn?: string | null
  categoryNameVi?: string | null
  freshnessPeriodDays: number
  defaultPriority: FreshnessRulePriority | string
  maxProximityMeters: number
  dailySubmissionLimit: number
  isActive: boolean
  createdAt?: string
}

export interface CreateFreshnessRuleInput {
  signCategoryId?: number | null
  freshnessPeriodDays: number
  defaultPriority?: FreshnessRulePriority
  maxProximityMeters?: number
  dailySubmissionLimit?: number
  isActive?: boolean
  reason?: string
}

export interface UpdateFreshnessRuleInput {
  signCategoryId?: number | null
  freshnessPeriodDays?: number
  defaultPriority?: FreshnessRulePriority
  maxProximityMeters?: number
  dailySubmissionLimit?: number
  isActive?: boolean
  reason?: string
}

export interface SystemFeatureFlagItem {
  key: string
  name: string
  description?: string | null
  category?: string
  isEnabled: boolean
  metadata?: Record<string, any>
  updatedAt?: string
  updatedBy?: string | null
}

export const systemService = {
  // ── Global System Parameters (Flow 13) ──────────────────────────
  getParameters: async (): Promise<SystemParameterItem[]> => {
    return http.get<SystemParameterItem[]>(API_ENDPOINTS.SETTINGS.SYSTEM_PARAMETERS)
  },

  getParameterByKey: async (key: string): Promise<SystemParameterItem> => {
    return http.get<SystemParameterItem>(API_ENDPOINTS.SETTINGS.SYSTEM_PARAMETER_KEY(key))
  },

  upsertParameter: async (
    key: string,
    data: { value: any; description?: string; changeReason?: string }
  ): Promise<SystemParameterItem> => {
    const payload = {
      value: typeof data.value === 'string' ? data.value : JSON.stringify(data.value),
      description: data.description,
      changeReason: data.changeReason?.trim() || i18n.t('ops:map_svc.system_param_update_reason'),
    }
    return http.put<SystemParameterItem>(API_ENDPOINTS.SETTINGS.SYSTEM_PARAMETER_KEY(key), payload)
  },

  // ── Consensus Hyperparameters (Flow 4) ──────────────────────────
  getConsensusConfig: async (): Promise<ConsensusConfigItem> => {
    const res: any = await http.get(API_ENDPOINTS.SETTINGS.CONSENSUS_CONFIG, {
      headers: {
        'Cache-Control': 'no-cache',
        Pragma: 'no-cache',
      },
    })
    return res?.data || res
  },

  updateConsensusConfig: async (data: Partial<ConsensusConfigItem>): Promise<ConsensusConfigItem> => {
    const res: any = await http.put(API_ENDPOINTS.SETTINGS.CONSENSUS_CONFIG, data)
    return res?.data || res
  },

  // ── Route Freshness Decay Matrix (Flow 8) ───────────────────────
  getRouteMatrix: async (): Promise<RouteMatrixItem[]> => {
    const res: any = await http.get(API_ENDPOINTS.SETTINGS.ROUTE_MATRIX)
    return Array.isArray(res) ? res : res?.data || []
  },

  updateRouteMatrix: async (id: number, data: UpdateRouteMatrixInput): Promise<RouteMatrixItem> => {
    const res: any = await http.put(API_ENDPOINTS.SETTINGS.ROUTE_MATRIX_DETAIL(id), data)
    return res?.data || res
  },

  // ── Category Freshness Rules & Field Guardrails ─────────────────
  listFreshnessRules: async (): Promise<FreshnessRuleItem[]> => {
    const res: any = await http.get(API_ENDPOINTS.SETTINGS.FRESHNESS_RULES)
    return Array.isArray(res) ? res : res?.data || []
  },

  createFreshnessRule: async (data: CreateFreshnessRuleInput): Promise<FreshnessRuleItem> => {
    const res: any = await http.post(API_ENDPOINTS.SETTINGS.FRESHNESS_RULES, data)
    return res?.data || res
  },

  updateFreshnessRule: async (id: number, data: UpdateFreshnessRuleInput): Promise<FreshnessRuleItem> => {
    const res: any = await http.put(API_ENDPOINTS.SETTINGS.FRESHNESS_RULE_DETAIL(id), data)
    return res?.data || res
  },

  deleteFreshnessRule: async (id: number): Promise<{ id: number; deactivated: boolean }> => {
    const res: any = await http.delete(API_ENDPOINTS.SETTINGS.FRESHNESS_RULE_DETAIL(id))
    return res?.data || res
  },

  // ── System Feature Switches & Demo Controls ─────────────────────
  getSystemSwitches: async (): Promise<SystemFeatureFlagItem[]> => {
    const res: any = await http.get(API_ENDPOINTS.SETTINGS.SYSTEM_SWITCHES)
    return Array.isArray(res) ? res : res?.data || []
  },

  updateSystemSwitch: async (
    key: string,
    data: { isEnabled: boolean; metadata?: Record<string, any>; reason?: string }
  ): Promise<SystemFeatureFlagItem> => {
    const res: any = await http.patch(API_ENDPOINTS.SETTINGS.SYSTEM_SWITCH_KEY(key), data)
    return res?.data || res
  },

  enableDemoMode: async (data?: { targetEmail?: string; reason?: string }): Promise<SystemFeatureFlagItem[]> => {
    const res: any = await http.post(API_ENDPOINTS.SETTINGS.DEMO_MODE_ENABLE, data || {})
    return Array.isArray(res) ? res : res?.data || []
  },

  disableDemoMode: async (data?: { reason?: string }): Promise<SystemFeatureFlagItem[]> => {
    const res: any = await http.post(API_ENDPOINTS.SETTINGS.DEMO_MODE_DISABLE, data || {})
    return Array.isArray(res) ? res : res?.data || []
  },

  // ── Backend System Performance Metrics & SSE Stream ─────────────
  getSystemMetrics: async (): Promise<BackendSystemMetrics> => {
    const res: any = await http.get(API_ENDPOINTS.SETTINGS.SYSTEM_METRICS)
    return res?.data || res
  },

  streamSystemMetrics: (
    onData: (metrics: BackendSystemMetrics) => void,
    onError?: (err: any) => void
  ): (() => void) => {
    const controller = new AbortController()
    let isCancelled = false

    const startStream = async () => {
      try {
        const baseUrl = (apiClient.defaults.baseURL || '').replace(/\/$/, '')
        const url = `${baseUrl}${API_ENDPOINTS.SETTINGS.SYSTEM_STREAM}`
        const token =
          localStorage.getItem('stm_access_token') || sessionStorage.getItem('stm_access_token')

        const headers: Record<string, string> = {
          Accept: 'text/event-stream',
        }
        if (token) {
          headers.Authorization = `Bearer ${token}`
        }

        // Use native fetch() for SSE text/event-stream ReadableStream (Axios browser adapter lacks incremental stream support)
        const response = await fetch(url, {
          method: 'GET',
          headers,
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
          const lines = buffer.split('\n')
          buffer = lines.pop() || ''

          for (const line of lines) {
            const trimmed = line.trim()
            if (trimmed.startsWith('data:')) {
              try {
                const rawJson = trimmed.replace(/^data:\s*/, '')
                if (rawJson && rawJson !== '[DONE]') {
                  const parsed = JSON.parse(rawJson)
                  const payload: BackendSystemMetrics = parsed?.cpu ? parsed : parsed?.data || parsed
                  if (payload?.cpu && payload?.memory) {
                    onData(payload)
                  }
                }
              } catch (e) {
                console.warn('[SystemMetrics SSE Parse Error]', e)
              }
            }
          }
        }
      } catch (err: any) {
        if (!isCancelled && err?.name !== 'AbortError') {
          console.error('[SystemMetrics SSE Error]', err)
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

  // ── Backward Compatibility Helpers ──────────────────────────────
  getSettings: async (): Promise<any> => {
    return systemService.getParameters()
  },
  updateSettings: async (data: any): Promise<any> => {
    return data
  },
  toggleMaintenance: async (enabled: boolean): Promise<any> => {
    return systemService.upsertParameter('maintenance_mode', { value: enabled, description: 'Maintenance mode toggle' })
  },
}

export const SystemService = systemService
