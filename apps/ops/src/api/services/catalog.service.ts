import { http } from '../client'
import i18n from '@/i18n'
import { API_ENDPOINTS } from '../endpoints'
import type { UserProfileSummary } from './user.service'

export interface RecaptureRequestSummary {
  id?: string
  candidateId?: string | null
  surveyorId?: string | null
  assignedSurveyor?: UserProfileSummary | null
  isRandomOrOpenQuest?: boolean
  reviewerId?: string | null
  reviewer?: UserProfileSummary | null
  reason?: string
  note?: string | null
  createdAt?: string
  completedAt?: string | null
}

/**
 * Normalizes recapture payloads from either report/case detail or candidate/recaptures endpoints.
 */
export function normalizeRecaptureRequestSummary(raw: any): RecaptureRequestSummary | null {
  if (!raw || typeof raw !== 'object') return null
  const surveyorId = raw.surveyorId ?? raw.surveyor_id ?? raw.assignedSurveyor?.id ?? raw.surveyor?.id ?? null
  const rawSurveyor = raw.assignedSurveyor || raw.surveyor
  const assignedSurveyor: UserProfileSummary | null =
    rawSurveyor && (rawSurveyor.id || rawSurveyor.fullName || rawSurveyor.full_name || rawSurveyor.email)
      ? {
          id: rawSurveyor.id ?? surveyorId ?? undefined,
          fullName: rawSurveyor.fullName ?? rawSurveyor.full_name ?? raw.surveyorName ?? raw.surveyor_name ?? null,
          email: rawSurveyor.email ?? raw.surveyorEmail ?? raw.surveyor_email ?? null,
          avatarUrl: rawSurveyor.avatarUrl ?? rawSurveyor.avatar_url ?? null,
        }
      : surveyorId
      ? {
          id: surveyorId,
          fullName: raw.surveyorName ?? raw.surveyor_name ?? null,
          email: raw.surveyorEmail ?? raw.surveyor_email ?? null,
        }
      : null

  const reviewerId = raw.reviewerId ?? raw.reviewer_id ?? raw.reviewer?.id ?? null
  const rawReviewer = raw.reviewer
  const reviewer: UserProfileSummary | null =
    rawReviewer && (rawReviewer.id || rawReviewer.fullName || rawReviewer.full_name || rawReviewer.email)
      ? {
          id: rawReviewer.id ?? reviewerId ?? undefined,
          fullName: rawReviewer.fullName ?? rawReviewer.full_name ?? raw.reviewerName ?? raw.reviewer_name ?? null,
          email: rawReviewer.email ?? raw.reviewerEmail ?? raw.reviewer_email ?? null,
        }
      : reviewerId
      ? {
          id: reviewerId,
          fullName: raw.reviewerName ?? raw.reviewer_name ?? null,
          email: raw.reviewerEmail ?? raw.reviewer_email ?? null,
        }
      : null

  return {
    id: raw.id,
    candidateId: raw.candidateId ?? raw.candidate_id ?? null,
    surveyorId,
    assignedSurveyor,
    isRandomOrOpenQuest: raw.isRandomOrOpenQuest ?? !surveyorId,
    reviewerId,
    reviewer,
    reason: raw.reason,
    note: String(raw.note ?? '').replace(/\s*\[ASSIGNED_SURVEYORS:[^\]]*\]/g, '').trim(),
    createdAt: raw.createdAt ?? raw.created_at,
    completedAt: raw.completedAt ?? raw.completed_at ?? null,
  }
}

export interface SignCategoryItem {
  id: number
  code: string
  nameVi: string
  nameEn: string
  description?: string | null
  iconUrl?: string | null
  sortOrder?: number
}

export interface CatalogSignTypeItem {
  id: number
  categoryId: number
  signCode: string
  nameVi: string
  nameEn: string
  description?: string | null
  labelingGuidelines?: string | null
  shape?: string | null
  colorScheme?: string | null
  isActive: boolean
  createdAt?: string
  updatedAt?: string
  category?: SignCategoryItem
  aiLabelPrompt?: string | null
  osmMapping?: string | null
  representativeImageKey?: string | null
  allowedVehicles?: VehicleType[] | null
}

export interface PaginatedSignTypesResponse {
  items: CatalogSignTypeItem[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export interface ListSignTypesParams {
  categoryId?: number
  isActive?: boolean
  search?: string
  q?: string
  page?: number
  size?: number
  pageSize?: number
}

export interface CreateSignTypeInput {
  categoryId: number
  signCode: string
  nameVi: string
  nameEn: string
  description?: string
  labelingGuidelines?: string
  aiLabelPrompt?: string
  osmMapping?: string
  representativeImageKey?: string
  shape?: string
  colorScheme?: string
  isActive?: boolean
  allowedVehicles?: VehicleType[]
}

export interface UpdateSignTypeInput extends Partial<CreateSignTypeInput> {}

export interface CreateSignCategoryInput {
  code: string
  nameVi: string
  nameEn: string
  description?: string
  iconUrl?: string
  sortOrder?: number
}

export interface UpdateSignCategoryInput extends Partial<CreateSignCategoryInput> {}

export interface CandidateEnriched {
  id: string
  predictedSignTypeId?: number
  confidenceScore?: number
  bestFrameUrl?: string
  signCropUrl?: string
  status?: string
  latitude?: number
  longitude?: number
}

export interface MissingTypeReportItem {
  id: string
  reporterId?: string
  submittedBy?: string
  candidateId?: string | null
  originalCandidateId?: string | null
  proposedCategoryId?: number | null
  proposedName: string
  suggestedNameVi?: string | null
  suggestedNameEn?: string | null
  suggestedCode?: string | null
  description?: string | null
  suggestedShape?: string | null
  suggestedColorScheme?: string | null
  cropImageUrl?: string | null
  status: 'PENDING' | 'MERGED' | 'ESCALATED_ADMIN' | 'APPROVED' | 'REJECTED' | 'INCOMPLETE' | 'IN_REVIEW'
  mergedIntoSignTypeId?: number | null
  reviewedBy?: string | null
  staffNotes?: string | null
  resolvedBy?: string | null
  resolvedAt?: string | null
  createdAt: string
  updatedAt: string
  candidate?: CandidateEnriched | null
  reporter?: UserProfileSummary | null
  reviewer?: UserProfileSummary | null
  recaptureRequest?: RecaptureRequestSummary | null
}

export interface PaginatedMissingReportsResponse {
  items: MissingTypeReportItem[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export type VehicleType = 'CAR' | 'MOTORCYCLE' | 'TRUCK' | 'BUS' | 'BICYCLE' | 'PEDESTRIAN'

export const VEHICLE_TYPES: VehicleType[] = [
  'CAR',
  'MOTORCYCLE',
  'TRUCK',
  'BUS',
  'BICYCLE',
  'PEDESTRIAN',
]

export const VEHICLE_TYPE_OPTIONS: Array<{ value: VehicleType; labelVi: string; labelEn: string }> = [
  { value: 'CAR', labelVi: 'Xe ô tô con', labelEn: 'Car' },
  { value: 'MOTORCYCLE', labelVi: 'Xe máy / Mô tô', labelEn: 'Motorcycle' },
  { value: 'TRUCK', labelVi: 'Xe tải', labelEn: 'Truck' },
  { value: 'BUS', labelVi: 'Xe buýt / Khách', labelEn: 'Bus' },
  { value: 'BICYCLE', labelVi: 'Xe đạp', labelEn: 'Bicycle' },
  { value: 'PEDESTRIAN', labelVi: 'Người đi bộ', labelEn: 'Pedestrian' },
]

export interface ApproveAndCreateSignTypeInput {
  proposedCategoryId?: number
  categoryId?: number
  signCode?: string
  nameVi?: string
  nameEn?: string
  description?: string
  suggestedShape?: string
  shape?: string
  suggestedColorScheme?: string
  colorScheme?: string
  aiLabelPrompt?: string
  staffNotes?: string
  representativeImageKey?: string
  allowedVehicles?: VehicleType[]
}

export const STANDARD_SIGN_CATEGORIES: SignCategoryItem[] = [
  { id: 1, code: 'P', nameVi: 'Biển báo cấm', nameEn: 'Prohibitory signs', sortOrder: 1 },
  { id: 2, code: 'W', nameVi: 'Biển cảnh báo', nameEn: 'Warning signs', sortOrder: 2 },
  { id: 3, code: 'R', nameVi: 'Biển hiệu lệnh', nameEn: 'Mandatory signs', sortOrder: 3 },
  { id: 4, code: 'I', nameVi: 'Biển chỉ dẫn', nameEn: 'Information signs', sortOrder: 4 },
  { id: 5, code: 'S', nameVi: 'Biển phụ', nameEn: 'Supplementary signs', sortOrder: 5 },
]

let categoriesMemoryCache: SignCategoryItem[] | null = null
let categoriesInFlight: Promise<SignCategoryItem[]> | null = null

export const catalogService = {
  // ── Categories ──────────────────────────────────────────────────
  getCategories: async (force = false): Promise<SignCategoryItem[]> => {
    if (!force && categoriesMemoryCache && categoriesMemoryCache.length > 0) {
      return categoriesMemoryCache
    }

    if (categoriesInFlight) {
      return categoriesInFlight
    }

    categoriesInFlight = (async () => {
      try {
        const res = await http.get<SignCategoryItem[]>(API_ENDPOINTS.CATALOG.CATEGORIES, {
          timeout: 8000,
        })
        if (Array.isArray(res) && res.length > 0) {
          const clean = res.filter(
            (c) =>
              !c.code?.toLowerCase().includes('mock') &&
              !c.nameVi?.toLowerCase().includes('mock') &&
              !c.nameEn?.toLowerCase().includes('mock')
          )
          if (clean.length > 0) {
            categoriesMemoryCache = clean
            return clean
          }
        }
      } catch {
        // Fall back gracefully to cache or standard QCVN 41 categories on timeout or network error
      } finally {
        categoriesInFlight = null
      }
      return categoriesMemoryCache || STANDARD_SIGN_CATEGORIES
    })()

    return categoriesInFlight
  },

  getCategoryById: async (id: number): Promise<SignCategoryItem> => {
    return http.get<SignCategoryItem>(API_ENDPOINTS.CATALOG.CATEGORY_DETAIL(id))
  },

  createCategory: async (data: CreateSignCategoryInput): Promise<SignCategoryItem> => {
    return http.post<SignCategoryItem>(API_ENDPOINTS.CATALOG.CATEGORIES, data)
  },

  updateCategory: async (id: number, data: UpdateSignCategoryInput): Promise<SignCategoryItem> => {
    return http.patch<SignCategoryItem>(API_ENDPOINTS.CATALOG.CATEGORY_DETAIL(id), data)
  },

  deleteCategory: async (id: number): Promise<{ deleted: boolean; id: number }> => {
    return http.delete<{ deleted: boolean; id: number }>(API_ENDPOINTS.CATALOG.CATEGORY_DETAIL(id))
  },

  // ── Sign Types ──────────────────────────────────────────────────
  getSignTypes: async (params?: ListSignTypesParams): Promise<PaginatedSignTypesResponse> => {
    const q: Record<string, any> = {}
    if (params?.categoryId) q.categoryId = params.categoryId
    if (params?.isActive !== undefined) q.isActive = params.isActive
    if (params?.search || params?.q) q.search = params.search || params.q
    if (params?.page !== undefined) q.page = params.page
    const clampedSize = params?.size || params?.pageSize ? Math.min(100, Math.max(1, (params?.size || params?.pageSize)!)) : 100
    q.size = clampedSize

    const res = await http.get<any>(API_ENDPOINTS.CATALOG.SIGN_TYPES, { params: q })
    const items: CatalogSignTypeItem[] = res?.content || res?.items || (Array.isArray(res) ? res : [])
    const total: number = res?.totalElements ?? res?.total ?? items.length
    const page: number = res?.page ?? 0
    const pageSize: number = res?.size ?? clampedSize
    const totalPages: number = res?.totalPages ?? Math.ceil(total / Math.max(1, pageSize))

    return {
      items,
      total,
      page,
      pageSize,
      totalPages,
    }
  },

  getAllSignTypes: async (params?: Omit<ListSignTypesParams, 'page' | 'size' | 'pageSize'>): Promise<{
    items: CatalogSignTypeItem[]
    total: number
  }> => {
    const firstPage = await catalogService.getSignTypes({ ...params, page: 0, size: 100 })
    const all = [...(firstPage.items || [])]
    const total = firstPage.total || all.length
    const totalPages = firstPage.totalPages || Math.ceil(total / 100)

    if (totalPages > 1) {
      const remainingPromises = []
      for (let p = 1; p < totalPages; p++) {
        remainingPromises.push(
          catalogService.getSignTypes({ ...params, page: p, size: 100 }).catch(() => ({ items: [] }))
        )
      }
      const rest = await Promise.all(remainingPromises)
      rest.forEach((batch) => {
        if (batch.items && batch.items.length > 0) {
          all.push(...batch.items)
        }
      })
    }

    return { items: all, total }
  },

  getSignTypeById: async (id: number): Promise<CatalogSignTypeItem> => {
    return http.get<CatalogSignTypeItem>(API_ENDPOINTS.CATALOG.SIGN_TYPE_DETAIL(id))
  },

  createSignType: async (data: CreateSignTypeInput | FormData): Promise<CatalogSignTypeItem> => {
    const isFormData = typeof FormData !== 'undefined' && data instanceof FormData
    return http.post<CatalogSignTypeItem>(
      API_ENDPOINTS.CATALOG.SIGN_TYPES,
      data,
      isFormData ? { headers: { 'Content-Type': undefined } } : undefined
    )
  },

  updateSignType: async (id: number, data: UpdateSignTypeInput | FormData): Promise<CatalogSignTypeItem> => {
    const isFormData = typeof FormData !== 'undefined' && data instanceof FormData
    return http.patch<CatalogSignTypeItem>(
      API_ENDPOINTS.CATALOG.SIGN_TYPE_DETAIL(id),
      data,
      isFormData ? { headers: { 'Content-Type': undefined } } : undefined
    )
  },

  deleteSignType: async (id: number): Promise<{ deleted: boolean; id: number }> => {
    return http.delete<{ deleted: boolean; id: number }>(API_ENDPOINTS.CATALOG.SIGN_TYPE_DETAIL(id))
  },

  hardDeleteSignType: async (
    id: number
  ): Promise<{ deleted: boolean; hardDeleted?: boolean; id: number; signCode?: string }> => {
    return http.delete<{ deleted: boolean; hardDeleted?: boolean; id: number; signCode?: string }>(
      API_ENDPOINTS.CATALOG.SIGN_TYPE_HARD_DELETE(id)
    )
  },

  getMissingReports: async (
    params?: {
      status?: string
      page?: number
      pageSize?: number
      size?: number
      search?: string
      q?: string
      sortBy?: string
      sortOrder?: string
    },
    config?: Record<string, any>
  ): Promise<PaginatedMissingReportsResponse> => {
    const q: Record<string, any> = {}
    if (params?.status && params.status !== 'all') {
      q.status = params.status
    }
    if (params?.page !== undefined) {
      q.page = params.page
    }
    const size = params?.pageSize || params?.size || 20
    q.pageSize = size
    q.size = size
    q.limit = size
    if (params?.search || params?.q) {
      q.search = params.search || params.q
    }
    if (params?.sortBy) {
      q.sortBy = params.sortBy
    }
    if (params?.sortOrder) {
      q.sortOrder = params.sortOrder
    }

    let res: any
    try {
      res = await http.get(API_ENDPOINTS.MODERATION.MISSING_TYPE_REPORTS, { params: q, ...config })
    } catch (err: any) {
      // If 404 on moderation endpoint, try alternative review endpoint
      if (err?.response?.status === 404 || err?.status === 404) {
        try {
          res = await http.get(API_ENDPOINTS.MODERATION.REPORT_FROM_REVIEW, { params: q, ...config })
        } catch {
          throw err
        }
      } else {
        throw err
      }
    }

    const raw = res?.data ?? res
    const rawItems: any[] =
      raw?.items ||
      raw?.content ||
      raw?.reports ||
      raw?.proposals ||
      (Array.isArray(raw?.data) ? raw.data : []) ||
      (Array.isArray(raw) ? raw : []) ||
      (Array.isArray(res) ? res : [])

    const total: number =
      raw?.total ??
      raw?.totalElements ??
      raw?.count ??
      res?.total ??
      res?.totalElements ??
      rawItems.length

    const page: number = raw?.page ?? raw?.number ?? params?.page ?? 1
    const pageSize: number = raw?.pageSize ?? raw?.size ?? size
    const totalPages: number = raw?.totalPages ?? Math.ceil(total / Math.max(1, pageSize))

    return {
      items: rawItems,
      total,
      page,
      pageSize,
      totalPages,
    }
  },

  getMissingReportById: async (id: string): Promise<MissingTypeReportItem> => {
    try {
      const res: any = await http.get(API_ENDPOINTS.MODERATION.MISSING_TYPE_REPORT_DETAIL(id))
      return res?.data?.data || res?.data || res
    } catch (err: any) {
      if (err?.response?.status === 404 || err?.status === 404) {
        const fallbackRes: any = await http
          .get(`${API_ENDPOINTS.MODERATION.REPORT_FROM_REVIEW}/${id}`)
          .catch(() => null)
        if (fallbackRes) return fallbackRes?.data?.data || fallbackRes?.data || fallbackRes
      }
      throw err
    }
  },

  updateMissingReport: async (
    id: string,
    data: {
      actionType?: 'MERGE' | 'REJECT' | 'ESCALATE_ADMIN' | 'REQUEST_RECAPTURE'
      status?: string
      staffNotes?: string
      actionNote?: string
      mergedSignTypeId?: number
      mergedIntoSignTypeId?: number
      suggestedShape?: string
      suggestedColorScheme?: string
    }
  ): Promise<MissingTypeReportItem> => {
    return http.patch<MissingTypeReportItem>(API_ENDPOINTS.MODERATION.MISSING_TYPE_REPORT_DETAIL(id), data)
  },

  requestCandidateRecapture: async (
    candidateId: string,
    data: { reason: string; note?: string }
  ): Promise<{ success: boolean; requestId?: string; message?: string }> => {
    return http.post(API_ENDPOINTS.MODERATION.REQUEST_RECAPTURE(candidateId), data)
  },

  getCandidateRecaptures: async (
    candidateId: string
  ): Promise<any[]> => {
    return http.get(API_ENDPOINTS.MODERATION.CANDIDATE_RECAPTURES(candidateId))
  },

  approveAndCreateType: async (
    id: string,
    data: ApproveAndCreateSignTypeInput | FormData,
    file?: File
  ): Promise<{ message?: string; report?: MissingTypeReportItem; createdSignType?: CatalogSignTypeItem; signType?: CatalogSignTypeItem }> => {
    const isFormData = typeof FormData !== 'undefined' && data instanceof FormData
    if (isFormData) {
      return http.post(
        API_ENDPOINTS.MODERATION.APPROVE_AND_CREATE_TYPE(id),
        data,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        }
      )
    }
    if (file) {
      const formData = new FormData()
      Object.entries(data).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== '') {
          if (Array.isArray(val)) {
            formData.append(key, JSON.stringify(val))
          } else {
            formData.append(key, String(val))
          }
        }
      })
      formData.append('file', file)
      return http.post(
        API_ENDPOINTS.MODERATION.APPROVE_AND_CREATE_TYPE(id),
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        }
      )
    }
    return http.post(
      API_ENDPOINTS.MODERATION.APPROVE_AND_CREATE_TYPE(id),
      data
    )
  },

  reprocessCandidates: async (
    signTypeId: number,
    similarityThreshold = 0.70
  ): Promise<{ message: string; reprocessedCount: number }> => {
    return http.post<{ message: string; reprocessedCount: number }>(
      API_ENDPOINTS.CATALOG.REPROCESS(signTypeId),
      { similarityThreshold }
    )
  },

  // ── Support Shots & Prototypes ──────────────────────────────────
  getSupportShots: async (signTypeId: number): Promise<any[]> => {
    return http.get<any[]>(API_ENDPOINTS.CATALOG.SUPPORT_SHOTS(signTypeId))
  },

  addSupportShot: async (signTypeId: number, data: any): Promise<any> => {
    const isFormData = typeof FormData !== 'undefined' && data instanceof FormData
    return http.post<any>(
      API_ENDPOINTS.CATALOG.SUPPORT_SHOTS(signTypeId),
      data,
      isFormData ? { headers: { 'Content-Type': undefined } } : undefined
    )
  },

  deleteSupportShot: async (signTypeId: number, imageId: string): Promise<any> => {
    return http.delete<any>(API_ENDPOINTS.CATALOG.SUPPORT_SHOT_DETAIL(signTypeId, imageId))
  },

  togglePinSupportShot: async (signTypeId: number, imageId: string, isPinned: boolean): Promise<any> => {
    return http.patch<any>(API_ENDPOINTS.CATALOG.SUPPORT_SHOT_PIN(signTypeId, imageId), { isPinned })
  },

  rebuildPrototypes: async (): Promise<any> => {
    return http.post<any>(API_ENDPOINTS.CATALOG.REBUILD_PROTOTYPES)
  },

  // ── Backward Compatibility Helpers ──────────────────────────────
  getCatalog: async (params?: any): Promise<any> => {
    return catalogService.getSignTypes(params)
  },
  createSign: async (data: any): Promise<any> => {
    return catalogService.createSignType(data)
  },
  getMissingSignReports: async (): Promise<any> => {
    return catalogService.getMissingReports()
  },
  approveMissingReport: async (reportId: string, data?: any): Promise<any> => {
    return catalogService.updateMissingReport(reportId, { status: 'APPROVED', staffNotes: data?.catalogCode })
  },
  mergeMissingReport: async (reportId: string, targetCatalogCode: string): Promise<any> => {
    return catalogService.updateMissingReport(reportId, {
      status: 'APPROVED',
      staffNotes: i18n.t('ops:map_svc.merged_into_catalog', { code: targetCatalogCode }),
    })
  },
}

export const CatalogService = catalogService
