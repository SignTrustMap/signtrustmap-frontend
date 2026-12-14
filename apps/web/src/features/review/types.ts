export type FlagReasonCode =
  | 'blurry_lighting'
  | 'obstructed'
  | 'gps_spoofing'
  | 'duplicate'
  | 'qcvn_non_compliant'
  | 'fraud_suspicious'

export interface FlagSubmission {
  candidateId: string
  reasonCode: FlagReasonCode
  notes?: string
  timestamp: string
}

export interface CandidateToReview {
  id: string
  sourceTripId: string
  yoloTrackId: number
  code: string
  suggestedName: string
  category: 'P' | 'W' | 'R' | 'I' | 'S'
  confidence: number
  lat: number
  lng: number
  roadName: string
  directionHeading: number
  trafficFlowDirection: 'Northbound' | 'Southbound' | 'Eastbound' | 'Westbound'
  estimatedDistanceMeters: number
  cropImageUrl: string
  contextImageUrl: string
  status: 'Pending' | 'Approved' | 'Rejected' | 'Flagged'
  flagDetails?: FlagSubmission
}

export interface RevalidationCandidate {
  id: string
  signId: string
  code: string
  name: string
  category: 'P' | 'W' | 'R' | 'I' | 'S'
  roadName: string
  lat: number
  lng: number
  heading: number
  trafficFlowDirection: 'Northbound' | 'Southbound' | 'Eastbound' | 'Westbound'
  historicalRecord: {
    cropImageUrl: string
    contextImageUrl: string
    verifiedDate: string
    trustScore: number
    condition: string
  }
  newSurveyRecord: {
    tripId: string
    surveyDate: string
    cropImageUrl: string
    contextImageUrl: string
    surveyorTrustScore: number
    observedChange: string
  }
  status: 'Pending' | 'Confirmed' | 'Updated' | 'Retired' | 'Unclear' | 'Invalid'
}

export interface ReviewHistoryItem {
  id: string
  candidateId: string
  signCode: string
  signName: string
  action: 'Approved' | 'Rejected' | 'Corrected' | 'Flagged' | 'Skipped' | 'Confirmed' | 'Updated' | 'Retired' | 'Unclear'
  timestamp: string
  details?: string
  mode: 'candidate' | 'revalidation'
}

export interface ReviewerMetrics {
  reliabilityScore: number
  consensusAccuracy: number
  accuracyPercent: number
  totalReviewed: number
  approvedCount: number
  rejectedCount: number
  creditsEarned: number
}
