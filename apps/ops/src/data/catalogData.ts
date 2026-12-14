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
  priority?: 'Cao' | 'Vừa' | 'Thấp'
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
  { code: 'P.102', nameKey: 'cat_prohibitory', codeTitle: 'P.102 - Cấm đi ngược chiều' },
  { code: 'P.103a', nameKey: 'cat_prohibitory', codeTitle: 'P.103a - Cấm ô tô' },
  { code: 'P.127', nameKey: 'cat_speed_limit', codeTitle: 'P.127 - Tốc độ tối đa cho phép (60 km/h)' },
  { code: 'P.124a', nameKey: 'cat_prohibitory', codeTitle: 'P.124a - Cấm quay đầu xe' },
  { code: 'R.301a', nameKey: 'cat_mandatory', codeTitle: 'R.301a - Hướng đi phải theo (Đi thẳng)' },
  { code: 'R.302a', nameKey: 'cat_mandatory', codeTitle: 'R.302a - Hướng phải đi vòng chướng ngại vật' },
  { code: 'W.201a', nameKey: 'cat_warning', codeTitle: 'W.201a - Chỗ ngoặt nguy hiểm vòng bên trái' },
  { code: 'W.205a', nameKey: 'cat_warning', codeTitle: 'W.205a - Đường giao nhau cùng mức' },
  { code: 'W.207a', nameKey: 'cat_warning', codeTitle: 'W.207a - Giao nhau với đường không ưu tiên' },
  { code: 'I.401', nameKey: 'cat_guide', codeTitle: 'I.401 - Bắt đầu đường ưu tiên' },
  { code: 'I.407a', nameKey: 'cat_guide', codeTitle: 'I.407a - Đường một chiều' },
  { code: 'S.501', nameKey: 'cat_additional', codeTitle: 'S.501 - Phạm vi tác dụng của biển' },
]

