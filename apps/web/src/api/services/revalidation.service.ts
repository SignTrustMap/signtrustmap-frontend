import { http } from '../client'
import { API_ENDPOINTS } from '../endpoints'

export type RevalidationTaskPriority = 'URGENT' | 'HIGH' | 'MEDIUM' | 'NORMAL' | 'LOW'

export type RevalidationTaskStatus =
  | 'OPEN'
  | 'EVALUATING'
  | 'COMPLETED'
  | 'CLOSED'
  | 'EXPIRED'
  | 'ESCALATED_MODERATION'

export type RevalidationEvidenceType = 'STILL_ACTIVE' | 'REMOVED' | 'CHANGED'

export interface RevalidationTaskItem {
  id: string
  verifiedSignId: string
  signTypeId?: number
  signStatus?: string
  code: string
  name: string
  nameEn?: string
  roadName?: string
  displayAddress?: string
  category: string
  priority: RevalidationTaskPriority
  urgency?: number
  status: RevalidationTaskStatus
  staleDays: number
  latitude: number
  longitude: number
  historicalCropUrl?: string
  representativeUrl?: string
  lastVerifiedDate?: string
  expiredAt?: string | null
  currentTrustScore?: number
  reason: string
  rewardCredits: number
  votesCount?: number
  isPromoted?: boolean
}

export interface RevalidationCheckInResponse {
  eligible: boolean
  distanceMeters?: number
  maxDistanceMeters?: number
  reason?: string
  checkedInAt?: string
}

export interface SubmitRevalidationEvidenceDto {
  latitude: number
  longitude: number
  evidenceType: RevalidationEvidenceType
  accuracyMeters?: number
  capturedAt?: string
  suggestedSignTypeId?: number
  note?: string
  file?: File
}

function inferCategoryFromCode(code?: string): string {
  const ch = (code || '').trim().charAt(0).toUpperCase()
  if (ch === 'P') return 'prohibitory'
  if (ch === 'W') return 'warning'
  if (ch === 'R') return 'mandatory'
  if (ch === 'I') return 'indication'
  if (ch === 'T' || ch === 'S') return 'supplementary'
  return 'other'
}

export function mapRawRevalidationTask(raw: any): RevalidationTaskItem {
  const code = raw.sign_code ?? raw.signCode ?? raw.code ?? 'QCVN'
  const createdAt = raw.created_at ?? raw.createdAt
  const staleDays =
    typeof raw.staleDays === 'number'
      ? raw.staleDays
      : createdAt
        ? Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / (1000 * 60 * 60 * 24)))
        : 0

  return {
    id: raw.id,
    verifiedSignId: raw.verified_sign_id ?? raw.verifiedSignId ?? '',
    signTypeId: raw.sign_type_id ?? raw.signTypeId,
    signStatus: raw.sign_status ?? raw.signStatus,
    code,
    name: raw.name_vi ?? raw.nameVi ?? raw.name ?? code,
    nameEn: raw.name_en ?? raw.nameEn,
    roadName: raw.road_name ?? raw.roadName ?? raw.display_address ?? raw.displayAddress,
    displayAddress: raw.display_address ?? raw.displayAddress ?? raw.road_name ?? raw.roadName,
    category: raw.category ?? inferCategoryFromCode(code),
    priority: (raw.priority ?? 'NORMAL').toUpperCase() as RevalidationTaskPriority,
    urgency: raw.urgency,
    status: (raw.status ?? 'OPEN').toUpperCase() as RevalidationTaskStatus,
    staleDays,
    latitude: Number(raw.latitude ?? 0),
    longitude: Number(raw.longitude ?? 0),
    historicalCropUrl: raw.sign_crop_url ?? raw.signCropUrl ?? raw.historicalCropUrl,
    representativeUrl: raw.representative_url ?? raw.representativeUrl ?? raw.best_frame_url ?? raw.bestFrameUrl,
    lastVerifiedDate: raw.last_verified_at ?? raw.lastVerifiedAt ?? createdAt,
    expiredAt: raw.expired_at ?? raw.expiredAt ?? null,
    currentTrustScore: raw.current_trust_score ?? raw.currentTrustScore ?? raw.freshness_score ?? raw.freshnessScore,
    reason: raw.reason ?? '',
    rewardCredits: Number(raw.reward_credits ?? raw.rewardCredits ?? 0),
    votesCount: Number(raw.votes_count ?? raw.votesCount ?? 0),
    isPromoted: Boolean(raw.is_promoted ?? raw.isPromoted),
  }
}

export const revalidationService = {
  getTasksInBounds: async (bounds: {
    minLat: number
    minLon: number
    maxLat: number
    maxLon: number
    status?: string
    priority?: string
    page?: number
    pageSize?: number
  }): Promise<RevalidationTaskItem[]> => {
    const query = new URLSearchParams({
      min_lat: String(bounds.minLat),
      min_lon: String(bounds.minLon),
      max_lat: String(bounds.maxLat),
      max_lon: String(bounds.maxLon),
      page: String(bounds.page ?? 1),
      pageSize: String(bounds.pageSize ?? 100),
    })
    if (bounds.status) query.set('status', bounds.status)
    if (bounds.priority) query.set('priority', bounds.priority)

    const res = await http.get<{ items?: any[] }>(`${API_ENDPOINTS.REVALIDATION.TASKS_MAP}?${query.toString()}`)
    return Array.isArray(res?.items) ? res.items.map(mapRawRevalidationTask) : []
  },

  getAllTasks: async (params?: {
    status?: string
    priority?: string
    page?: number
    pageSize?: number
  }): Promise<RevalidationTaskItem[]> => {
    const query = new URLSearchParams({
      page: String(params?.page ?? 1),
      pageSize: String(params?.pageSize ?? 100),
    })
    if (params?.status) query.set('status', params.status)
    if (params?.priority) query.set('priority', params.priority)

    try {
      const res = await http.get<{ items?: any[] }>(`${API_ENDPOINTS.REVALIDATION.TASKS}?${query.toString()}`)
      if (Array.isArray(res?.items) && res.items.length > 0) {
        return res.items.map(mapRawRevalidationTask)
      }
    } catch {
      // Fallback to nationwide bounds if /tasks requires viewport
    }

    return revalidationService.getTasksInBounds({
      minLat: 8.18,
      minLon: 102.14,
      maxLat: 23.39,
      maxLon: 109.47,
      status: params?.status,
      priority: params?.priority,
      pageSize: params?.pageSize ?? 100,
    })
  },

  getTaskDetail: async (taskId: string): Promise<any> => {
    return http.get<any>(API_ENDPOINTS.REVALIDATION.TASK_DETAIL(taskId))
  },

  getTaskEvidences: async (taskId: string): Promise<any[]> => {
    try {
      const res = await http.get<any>(`${API_ENDPOINTS.REVALIDATION.TASK_DETAIL(taskId)}/evidences`)
      if (Array.isArray(res)) return res
      if (Array.isArray(res?.items)) return res.items
      return []
    } catch {
      return []
    }
  },

  getCheckInEligibility: async (
    taskId: string,
    lat: number,
    lon: number,
    accuracyMeters?: number
  ): Promise<RevalidationCheckInResponse> => {
    const query = new URLSearchParams({ lat: String(lat), lon: String(lon) })
    if (accuracyMeters != null) query.set('accuracyMeters', String(accuracyMeters))
    return http.get<RevalidationCheckInResponse>(
      `${API_ENDPOINTS.REVALIDATION.CHECK_IN(taskId)}?${query.toString()}`
    )
  },

  checkInTask: async (
    taskId: string,
    dto: { lat: number; lon: number; accuracyMeters?: number }
  ): Promise<RevalidationCheckInResponse> => {
    return http.post<RevalidationCheckInResponse>(API_ENDPOINTS.REVALIDATION.CHECK_IN(taskId), dto)
  },

  submitEvidence: async (
    taskId: string,
    dto: SubmitRevalidationEvidenceDto
  ): Promise<any> => {
    const formData = new FormData()
    formData.append('latitude', String(dto.latitude))
    formData.append('longitude', String(dto.longitude))
    formData.append('evidenceType', dto.evidenceType)
    if (dto.accuracyMeters != null) formData.append('accuracyMeters', String(dto.accuracyMeters))
    if (dto.capturedAt) formData.append('capturedAt', dto.capturedAt)
    if (dto.suggestedSignTypeId != null) {
      formData.append('suggestedSignTypeId', String(dto.suggestedSignTypeId))
    }
    if (dto.note) {
      formData.append('note', dto.note)
    }
    if (dto.file) {
      formData.append('file', dto.file)
    }
    return http.post(API_ENDPOINTS.REVALIDATION.EVIDENCE(taskId), formData, { timeout: 60000 })
  },

  getEvidenceQueue: async (params?: {
    page?: number
    pageSize?: number
    taskId?: string
  }): Promise<{ items: any[]; total: number; page: number; pageSize: number; totalPages: number }> => {
    const query = new URLSearchParams({
      page: String(params?.page ?? 1),
      pageSize: String(params?.pageSize ?? 20),
    })
    if (params?.taskId) query.set('taskId', params.taskId)
    try {
      const res = await http.get<any>(`${API_ENDPOINTS.REVALIDATION.EVIDENCE_QUEUE}?${query.toString()}`)
      return {
        items: Array.isArray(res?.items) ? res.items : [],
        total: Number(res?.total ?? 0),
        page: Number(res?.page ?? 1),
        pageSize: Number(res?.pageSize ?? 20),
        totalPages: Number(res?.totalPages ?? 0),
      }
    } catch {
      return { items: [], total: 0, page: 1, pageSize: 20, totalPages: 0 }
    }
  },

  voteOnEvidence: async (
    evidenceId: string,
    dto: {
      decision: 'STILL_ACTIVE' | 'CHANGED' | 'REMOVED' | 'CANNOT_VERIFY'
      suggestedSignTypeId?: number
      questClaimId?: string
      note?: string
    }
  ): Promise<any> => {
    return http.post(API_ENDPOINTS.REVALIDATION.VOTE_EVIDENCE(evidenceId), dto)
  },
}
