import { http } from '../client'
import { API_ENDPOINTS } from '../endpoints'
import type { ModerationCaseActionItem } from './escalation.service'
import type { UserProfileSummary } from './user.service'

export interface ManualBoundingBox {
  xmin?: number
  ymin?: number
  xmax?: number
  ymax?: number
  xMin?: number
  yMin?: number
  xMax?: number
  yMax?: number
  x?: number
  y?: number
  width?: number
  height?: number
  x1?: number
  y1?: number
  x2?: number
  y2?: number
  normalized?: boolean
}

export interface ManualAnnotationSignType {
  id: number
  signCode: string | null
  nameVi: string | null
  nameEn: string | null
}

export interface ManualAnnotationSurveyor {
  id: string
  fullName: string | null
  email: string | null
  avatarUrl?: string | null
}

export interface ManualAnnotationCaseItem {
  id: string
  caseType?: string
  case_type?: string
  targetEntityId?: string
  target_entity_id?: string
  status: string
  resolutionNote?: string | null
  resolution_note?: string | null
  createdAt?: string
  created_at?: string
  updatedAt?: string
  updated_at?: string
  resolvedAt?: string | null
  resolved_at?: string | null
  targetTitle?: string | null
  candidateId?: string
  submissionId?: string | null
  candidateStatus?: string | null
  bestFrameUrl?: string | null
  signCropUrl?: string | null
  manualBoundingBox?: ManualBoundingBox | null
  manualAnnotationNotes?: string | null
  predictedSignType?: ManualAnnotationSignType | null
  surveyor?: ManualAnnotationSurveyor | null
  assignedStaff?: UserProfileSummary | null
}

export interface ManualAnnotationCandidateDetail {
  id: string
  submissionId: string | null
  status: string
  bestFrameUrl: string | null
  signCropUrl: string | null
  isManualAnnotation: boolean
  manualAnnotationBy: string | null
  manualBoundingBox: ManualBoundingBox | null
  manualAnnotationNotes: string | null
  predictedSignType: ManualAnnotationSignType | null
}

export interface ManualAnnotationCaseDetail {
  id: string
  caseType?: string
  targetEntityId?: string
  status: string
  resolutionNote?: string | null
  createdAt?: string
  created_at?: string
  updatedAt?: string
  updated_at?: string
  resolvedAt?: string | null
  resolved_at?: string | null
  actions?: ModerationCaseActionItem[]
  assignedStaff?: UserProfileSummary | null
  candidate?: ManualAnnotationCandidateDetail | null
  surveyor?: ManualAnnotationSurveyor | null
}

export interface PaginatedManualAnnotationsResponse {
  items: ManualAnnotationCaseItem[]
  total: number
  page: number
  pageSize: number
}

export interface ResolveManualAnnotationInput {
  actionType: 'APPROVE' | 'REJECT'
  resolutionNote: string
}

export const manualAnnotationService = {
  getCases: async (params?: {
    status?: string
    page?: number
    pageSize?: number
    search?: string
    sortBy?: string
    sortOrder?: 'ASC' | 'DESC'
  }): Promise<PaginatedManualAnnotationsResponse> => {
    const query = new URLSearchParams()
    if (params?.status && params.status !== 'all') query.append('status', params.status)
    if (params?.page) query.append('page', String(params.page))
    if (params?.pageSize) query.append('pageSize', String(params.pageSize))
    if (params?.search) query.append('search', params.search)
    if (params?.sortBy) query.append('sortBy', params.sortBy)
    if (params?.sortOrder) query.append('sortOrder', params.sortOrder)

    const qs = query.toString()
    const url = qs
      ? `${API_ENDPOINTS.MODERATION.MANUAL_ANNOTATIONS}?${qs}`
      : API_ENDPOINTS.MODERATION.MANUAL_ANNOTATIONS

    return http.get<PaginatedManualAnnotationsResponse>(url)
  },

  getCaseDetail: async (id: string): Promise<ManualAnnotationCaseDetail> => {
    return http.get<ManualAnnotationCaseDetail>(
      API_ENDPOINTS.MODERATION.MANUAL_ANNOTATION_DETAIL(id)
    )
  },

  resolveCase: async (
    id: string,
    payload: ResolveManualAnnotationInput
  ): Promise<ManualAnnotationCaseItem> => {
    return http.put<ManualAnnotationCaseItem>(
      API_ENDPOINTS.MODERATION.MANUAL_ANNOTATION_RESOLVE(id),
      payload
    )
  },
}
