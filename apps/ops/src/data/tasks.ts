export interface RevalidationTask {
  id: string
  signCode: string
  signName: string
  location: string
  lastVerifiedDate: string
  freshnessStatus: 'Stale' | 'Critical' | 'Pending Evidence'
  rewardCredits: number
  submittedEvidenceCount: number
  assignedSurveyor?: string
  gpsOffset?: number
  fieldNotes?: string
  submittedAt?: string
  origImageUrl?: string
  newImageUrl?: string
}

