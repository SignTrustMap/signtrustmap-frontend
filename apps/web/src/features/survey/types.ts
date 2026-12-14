export interface ExtractedCandidateItem {
  id: string
  signCode: string
  signName: string
  category: 'P' | 'W' | 'R' | 'I' | 'S'
  confidence: number
  cropFrameSec: number
  timestampStr: string
  lat: number
  lng: number
  trafficDirection: string
  distanceMeters: number
  reviewStatus: 'Approved' | 'Pending' | 'Rejected'
  reviewCount: number
  reviewerVoteRatio?: string
  cropImageUrl?: string
}

export interface SurveySubmissionItem {
  id: string
  tripName: string
  route: string
  mediaType: 'video_gpx' | 'photo_gps'
  videoFileName?: string
  gpxFileName?: string
  photoFileName?: string
  fileSizeMb: number
  durationSec?: number
  distanceKm?: number
  uploadDate: string
  status: 'Completed' | 'Processing' | 'PartiallyProcessed' | 'Queued' | 'Failed' | 'NoSignDetected'
  stage: 'sync' | 'yolo_detect' | 'botsort_track' | 'geo_project' | 'clip_classify'
  progressPercent: number
  detectedSignsCount: number
  validatedSignsCount: number
  rewardCredits: number
  gpxPointsCount?: number
  failureReason?: string
  candidates?: ExtractedCandidateItem[]
  routePoints?: [number, number][]
}

export interface RevalidationTaskItem {
  id: string
  code: string
  name: string
  roadName: string
  category: string
  priority: 'Urgent' | 'High' | 'Normal'
  staleDays: number
  lat: number
  lng: number
  historicalCropUrl: string
  historicalContextUrl: string
  lastVerifiedDate: string
  currentTrustScore: number
  reason: string
  rewardCredits: number
  status?: 'Pending' | 'Submitted' | 'Approved' | 'Rejected'
}
