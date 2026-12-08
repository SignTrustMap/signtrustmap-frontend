import { http } from '../client'
import { API_ENDPOINTS } from '../endpoints'

export type BountyTargetType = 'CANDIDATE_VALIDATION' | 'REVALIDATION_TASK'

export interface BountySignType {
  id: number
  signCode: string | null
  slug: string | null
  nameVi: string | null
  nameEn: string | null
  representativeImageUrl: string | null
  categoryId: number | null
  categoryCode: string | null
  categoryNameVi: string | null
  categoryNameEn: string | null
}

export interface BountySubmitter {
  userId?: string
  id?: string
  fullName?: string | null
  email?: string | null
}

export interface BountyActiveClaim {
  claimId?: string
  id?: string
  reviewerId?: string
  reviewerName?: string | null
  reviewerEmail?: string | null
  status?: string
  claimedAt?: string
  expiresAt?: string | null
}

export interface BountyRecentReview {
  id?: string
  reviewerId?: string
  reviewerName?: string | null
  reviewerEmail?: string | null
  decision?: string | null
  vote?: string | null
  comment?: string | null
  createdAt?: string
}

export interface AdminBountyBoardItem {
  targetType: BountyTargetType
  targetId: string
  targetStatus: string
  title: string
  verificationMode: 'GPS_ONLY' | 'CLASS_AND_GPS' | 'REVALIDATION'
  isPromoted: boolean
  promotedAt: string | null
  createdAt: string
  expiredAt: string | null
  timeLimitMinutes: number
  baseRewardCredits: number
  escalatedBonusCredits: number
  totalRewardCredits: number
  votesCount: number
  requiredVotes: number
  remainingVotesNeeded: number
  reviewRound: number | null
  activeLearningPriority: number | null
  priority: string | null
  urgency: number
  submissionId: string | null
  verifiedSignId: string | null
  signCropUrl: string | null
  bestFrameUrl: string | null
  confidenceScore: number | null
  spatialConfidence: string | null
  freshnessScore: number | null
  latitude: number | null
  longitude: number | null
  roadName: string | null
  displayAddress: string | null
  trafficDirection: number | null
  cardinalDirection: string | null
  signType: BountySignType | null
  submitters: BountySubmitter[]
  activeClaimsCount: number
  activeClaims: BountyActiveClaim[]
  reviewsCount: number
  recentReviews: BountyRecentReview[]
}

export interface AdminBountyBoardSummary {
  totalQuests: number
  candidateQuestsCount: number
  revalidationQuestsCount: number
  promotedCount: number
  claimedQuestsCount: number
  totalActiveClaims: number
}

export interface AdminBountyBoardResponse {
  items: AdminBountyBoardItem[]
  total: number
  page: number
  pageSize: number
  totalPages: number
  summary: AdminBountyBoardSummary
}

export interface AdminBountyBoardQueryParams {
  targetType?: BountyTargetType
  status?: string
  isPromoted?: boolean
  hasActiveClaims?: boolean
  search?: string
  sortBy?:
    | 'createdAt'
    | 'totalRewardCredits'
    | 'baseRewardCredits'
    | 'escalatedBonusCredits'
    | 'votesCount'
    | 'remainingVotesNeeded'
    | 'urgency'
    | 'promotedAt'
    | 'activeClaimsCount'
  sortOrder?: 'asc' | 'desc'
  page?: number
  pageSize?: number
}

export const bountyBoardService = {
  getQuests: async (
    params: AdminBountyBoardQueryParams = {},
  ): Promise<AdminBountyBoardResponse> => {
    return http.get<AdminBountyBoardResponse>(API_ENDPOINTS.BOUNTY_BOARD.LIST, { params })
  },
}
