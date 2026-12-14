import type { RecaptureRequestSummary } from '@/api/services/catalog.service'
import type { UserProfileSummary } from '@/api/services/user.service'

export type CatalogCategory =
  | 'prohibitory'
  | 'warning'
  | 'mandatory'
  | 'guide'
  | 'speed_limit'
  | 'additional'
  | 'temporary'
  | string

export interface CatalogEntry {
  id: string
  code: string
  name: string
  nameVi: string
  nameEn: string
  categoryId?: number
  category: CatalogCategory
  shape: 'Circle' | 'Triangle' | 'Rectangle' | 'Octagon' | 'Diamond' | string
  color: 'Red-White' | 'Yellow-Black' | 'Blue-White' | 'Green-White' | 'Black-White' | string
  description: string
  descriptionVi: string
  descriptionEn: string
  guidelines?: string
  aiPrompt: string
  clipPrompt?: string
  osmMapping: string
  standardRef?: string
  status: 'Active' | 'Inactive' | 'Draft'
  version: string
  imageUrl?: string
  representativeImageKey?: string
  allowedVehicles?: Array<'CAR' | 'MOTORCYCLE' | 'TRUCK' | 'BUS' | 'BICYCLE' | 'PEDESTRIAN'>
}

export interface MissingSignTypeReport {
  id: string
  tempLabel: string
  category: string
  sampleImageUrl: string
  bestFrameUrl?: string
  cropImageUrl?: string
  reportedBy: string
  reporterId?: string
  reportedAt: string
  lat: number
  lng: number
  roadAddress?: string
  aiConfidence?: number
  clipPrompt?: string
  priority?: 'Cao' | 'Vá»«a' | 'Tháº¥p'
  reporterNote: string
  similarCatalogEntries: string[]
  status: 'Open' | 'Approved' | 'Rejected' | 'Merged' | 'Escalated' | 'Incomplete'
  rawStatus?: 'PENDING' | 'MERGED' | 'ESCALATED_ADMIN' | 'APPROVED' | 'REJECTED' | 'INCOMPLETE' | 'IN_REVIEW'
  candidateId?: string | null
  proposedCategoryId?: number | null
  suggestedShape?: string | null
  suggestedColorScheme?: string | null
  mergedIntoSignTypeId?: number | null
  staffNotes?: string | null
  reviewedBy?: string | null
  reporter?: UserProfileSummary | null
  reviewer?: UserProfileSummary | null
  createdAt?: string
  updatedAt?: string
  resolvedAt?: string | null
  recaptureRequest?: RecaptureRequestSummary | null
}

export const candidateRecaptureCache = new Map<string, RecaptureRequestSummary>()

export interface AvailableSignOption {
  id?: number
  code: string
  nameKey?: string
  codeTitle: string
}

export const availableCatalogSigns: AvailableSignOption[] = [
  { code: 'P.102', nameKey: 'cat_prohibitory', codeTitle: 'P.102 - Cáº¥m Ä‘i ngÆ°á»£c chiá»u' },
  { code: 'P.103a', nameKey: 'cat_prohibitory', codeTitle: 'P.103a - Cáº¥m Ã´ tÃ´' },
  { code: 'P.127', nameKey: 'cat_speed_limit', codeTitle: 'P.127 - Tá»‘c Ä‘á»™ tá»‘i Ä‘a cho phÃ©p (60 km/h)' },
  { code: 'P.124a', nameKey: 'cat_prohibitory', codeTitle: 'P.124a - Cáº¥m quay Ä‘áº§u xe' },
  { code: 'R.301a', nameKey: 'cat_mandatory', codeTitle: 'R.301a - HÆ°á»›ng Ä‘i pháº£i theo (Äi tháº³ng)' },
  { code: 'R.302a', nameKey: 'cat_mandatory', codeTitle: 'R.302a - HÆ°á»›ng pháº£i Ä‘i vÃ²ng chÆ°á»›ng ngáº¡i váº­t' },
  { code: 'W.201a', nameKey: 'cat_warning', codeTitle: 'W.201a - Chá»— ngoáº·t nguy hiá»ƒm vÃ²ng bÃªn trÃ¡i' },
  { code: 'W.205a', nameKey: 'cat_warning', codeTitle: 'W.205a - ÄÆ°á»ng giao nhau cÃ¹ng má»©c' },
  { code: 'W.207a', nameKey: 'cat_warning', codeTitle: 'W.207a - Giao nhau vá»›i Ä‘Æ°á»ng khÃ´ng Æ°u tiÃªn' },
  { code: 'I.401', nameKey: 'cat_guide', codeTitle: 'I.401 - Báº¯t Ä‘áº§u Ä‘Æ°á»ng Æ°u tiÃªn' },
  { code: 'I.407a', nameKey: 'cat_guide', codeTitle: 'I.407a - ÄÆ°á»ng má»™t chiá»u' },
  { code: 'S.501', nameKey: 'cat_additional', codeTitle: 'S.501 - Pháº¡m vi tÃ¡c dá»¥ng cá»§a biá»ƒn' },
]

