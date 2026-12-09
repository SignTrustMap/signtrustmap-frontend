import { http } from '../client'
import { API_ENDPOINTS } from '../endpoints'
import type {
  ReviewQueueResponse,
  CandidateDetailResponse,
  VoteDto,
  ReportDto,
  ReviewerStatsResponse,
  MyReviewHistoryResponse,
  TestReviewDto,
  TestAssignDto,
} from '@shared/types'

/**
 * Functional Service Object for Community Peer Reviewers.
 * Complies with RULE.md §6.5 (Functional Service Objects) and project-specification Flow 4.
 */
export const reviewsService = {
  /**
   * Fetch a prioritized queue of candidate traffic signs awaiting community peer review.
   * Supports `includeOwnSubmissions=true` for local development & self-review testing with 1 account.
   *
   * @param params - Optional pagination query (page, pageSize, includeOwnSubmissions).
   */
  getReviewQueue: (params?: {
    page?: number
    pageSize?: number
    includeOwnSubmissions?: boolean
  }): Promise<ReviewQueueResponse> => {
    const page = params?.page ?? 1
    const pageSize = params?.pageSize ?? 20
    const allowSelf = params?.includeOwnSubmissions ?? true

    const query = new URLSearchParams()
    query.set('page', String(page))
    query.set('pageSize', String(pageSize))
    if (allowSelf) {
      query.set('includeOwnSubmissions', 'true')
    }

    return http.get<ReviewQueueResponse>(
      `${API_ENDPOINTS.REVIEWS.QUEUE}?${query.toString()}`
    )
  },

  /**
   * Direct Single-Reviewer Test Endpoint: POST /api/v1/reviews/test-review
   * Submits a review for a specific reviewer and immediately evaluates single-vote consensus.
   * Automatically provisions a reviewer profile if missing, deletes prior conflicts, and bypasses surveyor restrictions.
   */
  testReview: (
    dto: TestReviewDto
  ): Promise<{ success: boolean; vote?: number; message?: string; consensus?: any }> => {
    return http.post(API_ENDPOINTS.REVIEWS.TEST_REVIEW, dto)
  },

  /**
   * Direct Candidates to Specific Reviewer: POST /api/v1/reviews/test-assign
   * Directs/resets candidate(s) specifically for a reviewer so they appear at the top of their queue
   * (clears previous skips or votes by that reviewer).
   */
  testAssign: (
    dto?: TestAssignDto
  ): Promise<{ success: boolean; assignedCount?: number; candidateIds?: string[]; message?: string }> => {
    return http.post(API_ENDPOINTS.REVIEWS.TEST_ASSIGN, dto ?? {})
  },

  /**
   * Retrieve full details of a single unverified traffic sign candidate.
   *
   * @param candidateId - UUID of the candidate.
   */
  getCandidateDetail: (candidateId: string): Promise<CandidateDetailResponse> => {
    return http.get<CandidateDetailResponse>(API_ENDPOINTS.REVIEWS.CANDIDATE_DETAIL(candidateId))
  },

  /**
   * Check whether reviewer's current GPS position is near the candidate sign.
   */
  checkInCandidate: (
    candidateId: string,
    coords: { lat: number; lon: number; accuracyMeters?: number }
  ): Promise<{ eligible?: boolean; isNearby?: boolean; distanceMeters?: number; maxDistanceMeters?: number; message?: string }> => {
    const query = new URLSearchParams({
      lat: String(coords.lat),
      lon: String(coords.lon),
    })
    if (coords.accuracyMeters != null) {
      query.set('accuracyMeters', String(coords.accuracyMeters))
    }
    return http.get(`${API_ENDPOINTS.REVIEWS.CHECK_IN(candidateId)}?${query.toString()}`)
  },

  /**
   * Cast an evaluation vote on a traffic sign candidate.
   *
   * @param candidateId - UUID of the candidate.
   * @param dto - Vote payload ({ vote: 1 | -1, suggestedSignTypeId?, declineReason?, declineNote? }).
   */
  castVote: (candidateId: string, dto: VoteDto): Promise<{ success: boolean; vote: number }> => {
    return http.post<{ success: boolean; vote: number }>(
      API_ENDPOINTS.REVIEWS.VOTE(candidateId),
      dto
    )
  },

  /**
   * Retract a previously cast vote on an unresolved candidate sign.
   *
   * @param candidateId - UUID of the candidate.
   */
  undoVote: (candidateId: string): Promise<{ success: boolean }> => {
    return http.delete<{ success: boolean }>(API_ENDPOINTS.REVIEWS.VOTE(candidateId))
  },

  /**
   * Skip a candidate without voting, temporarily advancing the review queue.
   *
   * @param candidateId - UUID of the candidate.
   */
  skipCandidate: (candidateId: string): Promise<{ success: boolean }> => {
    return http.post<{ success: boolean }>(API_ENDPOINTS.REVIEWS.SKIP(candidateId))
  },

  /**
   * Flag a candidate sign for spam, inappropriate content, GPS spoofing, or corrupt image.
   *
   * @param candidateId - UUID of the candidate.
   * @param dto - Flagging reason payload ({ reason: string }).
   */
  reportCandidate: (candidateId: string, dto: ReportDto): Promise<{ success: boolean }> => {
    return http.post<{ success: boolean }>(API_ENDPOINTS.REVIEWS.REPORT(candidateId), dto)
  },

  /**
   * Retrieve reviewer performance metrics, reliability score (w_i), and accuracy rate.
   */
  getMyStats: (): Promise<ReviewerStatsResponse> => {
    return http.get<ReviewerStatsResponse>(API_ENDPOINTS.REVIEWS.STATS)
  },

  /**
   * Retrieve paginated history of past reviews cast by the current reviewer.
   *
   * @param params - Query parameters (page, pageSize, status, search).
   */
  getMyHistory: (params?: {
    page?: number
    pageSize?: number
    status?: string
    search?: string
  }): Promise<MyReviewHistoryResponse> => {
    const query = new URLSearchParams()
    if (params?.page) query.set('page', String(params.page))
    if (params?.pageSize) query.set('pageSize', String(params.pageSize))
    if (params?.status) query.set('status', params.status)
    if (params?.search) query.set('search', params.search)

    const queryString = query.toString() ? `?${query.toString()}` : ''
    return http.get<MyReviewHistoryResponse>(`${API_ENDPOINTS.REVIEWS.HISTORY}${queryString}`)
  },

  /**
   * Retrieve paginated recapture requests assigned to the current surveyor.
   */
  getMyRecaptures: (params?: { page?: number; pageSize?: number }): Promise<MyRecapturesResponse> => {
    const query = new URLSearchParams({
      page: String(params?.page ?? 1),
      pageSize: String(params?.pageSize ?? 20),
    })
    return http.get<MyRecapturesResponse>(`${API_ENDPOINTS.REVIEWS.MY_RECAPTURES}?${query.toString()}`)
  },

  /**
   * Submit a recaptured image for a candidate flagged by reviewers/staff.
   */
  submitCandidateRecapture: (
    candidateId: string,
    formData: FormData
  ): Promise<{ success: boolean; message?: string }> => {
    return http.post<{ success: boolean; message?: string }>(
      API_ENDPOINTS.REVIEWS.SUBMIT_RECAPTURE(candidateId),
      formData,
      { timeout: 60000 }
    )
  },

  /**
   * Fetch available bounty quests for the reviewer.
   */
  getAvailableQuests: (params?: {
    latitude?: number
    longitude?: number
    radiusKm?: number
    targetType?: QuestTargetType
  }): Promise<BountyQuestItem[]> => {
    const query = new URLSearchParams()
    if (params?.latitude != null) query.set('latitude', String(params.latitude))
    if (params?.longitude != null) query.set('longitude', String(params.longitude))
    if (params?.radiusKm != null) query.set('radiusKm', String(params.radiusKm))
    if (params?.targetType) query.set('targetType', params.targetType)
    const qs = query.toString()
    return http.get<BountyQuestItem[]>(`${API_ENDPOINTS.REVIEWS.BOUNTY_AVAILABLE}${qs ? `?${qs}` : ''}`)
  },

  /**
   * Fetch reviewer's claimed quests.
   */
  getMyClaims: (params?: {
    status?: QuestClaimStatus
    targetType?: QuestTargetType
    latitude?: number
    longitude?: number
  }): Promise<ReviewerQuestClaim[]> => {
    const query = new URLSearchParams()
    if (params?.status) query.set('status', params.status)
    if (params?.targetType) query.set('targetType', params.targetType)
    if (params?.latitude != null) query.set('latitude', String(params.latitude))
    if (params?.longitude != null) query.set('longitude', String(params.longitude))
    const qs = query.toString()
    return http.get<ReviewerQuestClaim[]>(`${API_ENDPOINTS.REVIEWS.BOUNTY_MY_CLAIMS}${qs ? `?${qs}` : ''}`)
  },

  /**
   * Claim a bounty quest.
   */
  claimQuest: (dto: { targetType: QuestTargetType; targetId: string }): Promise<ReviewerQuestClaim> => {
    return http.post<ReviewerQuestClaim>(API_ENDPOINTS.REVIEWS.BOUNTY_CLAIM, dto)
  },

  /**
   * Abandon a claimed bounty quest.
   */
  abandonQuest: (claimId: string, reason?: string): Promise<ReviewerQuestClaim> => {
    return http.post<ReviewerQuestClaim>(API_ENDPOINTS.REVIEWS.BOUNTY_ABANDON(claimId), { reason })
  },
}

export type QuestTargetType = 'CANDIDATE_VALIDATION' | 'REVALIDATION_TASK'
export type QuestClaimStatus = 'CLAIMED' | 'COMPLETED' | 'EXPIRED' | 'ABANDONED'

export interface BountyQuestItem {
  targetType: QuestTargetType
  targetId: string
  timeLimitMinutes?: number | null
  targetStatus?: string | null
  title: string
  signTypeId?: number | null
  signCode: string | null
  signName: string | null
  signCropUrl: string | null
  bestFrameUrl?: string | null
  roadName?: string | null
  displayAddress?: string | null
  nearestLocation?: string | null
  latitude: number | null
  longitude: number | null
  distanceMeters: number | null
  votesCount: number
  isPromoted: boolean
  baseRewardCredits: number
  escalatedBonusCredits: number
  totalRewardCredits: number
  createdAt?: string | null
  capturedAt?: string | null
}

export interface ReviewerQuestClaim {
  id: string
  reviewerId: string
  targetType: QuestTargetType
  targetId: string
  status: QuestClaimStatus
  timeLimitMinutes: number
  claimedAt: string
  expiresAt: string
  completedAt: string | null
  baseRewardCredits: number
  escalatedBonusCredits: number
  totalRewardCredits?: number
  remainingSeconds?: number
  isExpired?: boolean
  title?: string
  signTypeId?: number | null
  signCode?: string | null
  signName?: string | null
  signNameEn?: string | null
  signCropUrl?: string | null
  bestFrameUrl?: string | null
  latitude?: number | null
  longitude?: number | null
  distanceMeters?: number | null
  roadName?: string | null
  displayAddress?: string | null
  nearestLocation?: string | null
  isPromoted?: boolean
  createdAt?: string | null
  capturedAt?: string | null
}

export type RecaptureReason =
  | 'MISSING_TYPE_RECAPTURE_REQUESTED'
  | 'BLURRY'
  | 'POOR_LIGHTING'
  | 'WRONG_ANGLE'
  | 'OCCLUDED'
  | 'MISSING_CONTEXT'
  | 'OTHER'

export interface SurveyorRecaptureItem {
  request_id: string
  candidate_id: string
  reason: RecaptureReason | string
  note: string | null
  missing_type_report_id: string | null
  completed_at: string | null
  requested_at: string
  sign_crop_url: string | null
  best_frame_url: string | null
  confidence_score: number | null
  sign_code: string | null
  name_vi: string | null
  name_en: string | null
  longitude: number
  latitude: number
}

export interface MyRecapturesResponse {
  items: SurveyorRecaptureItem[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}
