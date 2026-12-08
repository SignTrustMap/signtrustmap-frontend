import type { CardinalDirection } from './surveySubmissionType';

enum Vote {
    Approve = 1,
    Decline = -1,
}

export type ReportDto = {
    reason: string;
}

export type VoteDto = {
    vote: Vote | number;
    suggestedSignTypeId?: string | number;
    declineReason?: string;
    declineNote?: string;
    latitude?: number;
    longitude?: number;
    accuracyMeters?: number;
    questClaimId?: string;
}

export type UpdateVoteDto = {
    vote: Vote | number;
    suggestedSignTypeId?: number;
    declineReason?: string;
    declineNote?: string;
}

export type CreateMissingTypeReportDto = {
    candidateId?: string;
    proposedCategoryId?: number;
    proposedName?: string;
    description?: string;
    suggestedShape?: string;
    suggestedColorScheme?: string;
}

export type RemedySignDto = {
    id: number;
    signCode: string;
    nameVi: string;
    nameEn: string;
    imageUrl?: string | null;
    description?: string | null;
};

export type SignCategoryDto = {
    id: string;
    code: string;
    nameVi: string;
    nameEn: string;
    description?: string;
    iconUrl?: string;
    sortOrder: number;
}

export type MyReviewHistoryParams = {
    page: string,
    pageSize: string,
    status?: string,
    state?: string,
    search?: string,
    surveyorId?: string,
}

export type CandidateSignDetailsParams = {
    candidateId: string,
}

export type CandidateReportParams = {
    candidateId: string,
}

export type CannotIdentifySignReportParams = {
    candidateId: string,
}

export type CandidateVoteParams = {
    candidateId: string,
}

export type ReviewQueueParams = {
    page: string,
    pageSize: string,
}

export type ReviewCandidate = {
    bestFrameUrl?: string;
    createdAt: string;
    id: string;
    predictedSignType?: {
        id: number;
        nameEn: string;
        nameVi: string;
        signCode: string;
    };
    selectedSignTypeId?: number | null;
    selectedSignType?: {
        id: number;
        nameEn: string;
        nameVi: string;
        signCode: string;
    } | null;
    remedySigns?: RemedySignDto[];
    signCropUrl?: string;
    submission?: {
        createdAt?: string;
        surveyorId?: string;
        latitude?: number | null;
        longitude?: number | null;
        cardinalDirection?: CardinalDirection | null;
        note?: string | null;
    };
    submissionId: string;
    locationContext?: {
        coordinates?: {
            latitude: number;
            longitude: number;
        };
        displayLocation?: string;
        nearbyRoad?: string | null;
        direction?: number | null;
        cardinalDirection?: CardinalDirection | null;
    };
    latitude?: number | null;
    longitude?: number | null;
    status?: string;
    targetStatus?: string;
    verificationMode?: 'GPS_ONLY' | 'CLASS_AND_GPS' | 'REVALIDATION';
    requiresClassVote?: boolean;
    requiredGpsVerifications?: number | null;
    votesCount?: number;
};

export type ReviewQueueResponse = {
    items: ReviewCandidate[];
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
};

export type MyReviewHistoryResponse = {
    items: {
        candidate: ReviewCandidate;
        candidateId: string;
        declineNote?: string | null;
        declineReason?: string | null;
        reviewedAt: string;
        vote: number;
    }[];
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
};

export type ReviewerStatsResponse = {
    reviewerId: string;
    reliabilityScore: number;
    totalReviews: number;
    approved: number;
    rejected: number;
    accuracyRate: number;
    currentStreak: number;
};

export type RecaptureReason =
    | 'MISSING_TYPE_RECAPTURE_REQUESTED'
    | 'BLURRY'
    | 'POOR_LIGHTING'
    | 'WRONG_ANGLE'
    | 'OCCLUDED'
    | 'MISSING_CONTEXT'
    | 'OTHER';

export interface SurveyorRecaptureItem {
    request_id: string;
    candidate_id: string;
    reason: RecaptureReason | string;
    note: string | null;
    missing_type_report_id: string | null;
    completed_at: string | null;
    requested_at: string;
    sign_crop_url: string | null;
    best_frame_url: string | null;
    confidence_score: number | null;
    sign_code: string | null;
    name_vi: string | null;
    name_en: string | null;
    longitude: number;
    latitude: number;
}

export interface MyRecapturesResponse {
    items: SurveyorRecaptureItem[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
}

