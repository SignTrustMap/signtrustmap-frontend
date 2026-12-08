import i18n from '@/i18n'
import type { CatalogCategory, CatalogEntry } from '@/data/catalogData'
import type { CatalogSignTypeItem, SignCategoryItem, VehicleType } from '@/api/services/catalog.service'
import { resolveImageUrl, normalizeSignCodeCase } from '@/features/map/utils/signUrlHelpers'

export interface CategoryMeta {
  label: string
  badgeClass: string
  dot: string
}

export const CATALOG_RETURN_STORAGE_KEY = 'stm_ops_catalog_return'

export interface CatalogMemoryCache {
  items: CatalogEntry[]
  categories: SignCategoryItem[]
  totalCount: number
  fetchedAt: number
}

let catalogMemoryCache: CatalogMemoryCache | null = null

export function getCatalogMemoryCache(): CatalogMemoryCache | null {
  return catalogMemoryCache
}

export function setCatalogMemoryCache(data: Omit<CatalogMemoryCache, 'fetchedAt'>): void {
  catalogMemoryCache = {
    ...data,
    fetchedAt: Date.now(),
  }
}

export function upsertCatalogCacheEntry(updated: CatalogEntry): void {
  if (!catalogMemoryCache) return
  catalogMemoryCache = {
    ...catalogMemoryCache,
    items: catalogMemoryCache.items.map((item) => (item.id === updated.id ? updated : item)),
  }
}

export function prependCatalogCacheEntry(created: CatalogEntry): void {
  if (!catalogMemoryCache) return
  const exists = catalogMemoryCache.items.some((item) => item.id === created.id)
  if (exists) {
    upsertCatalogCacheEntry(created)
    return
  }
  catalogMemoryCache = {
    ...catalogMemoryCache,
    items: [created, ...catalogMemoryCache.items],
    totalCount: catalogMemoryCache.totalCount + 1,
  }
}

export const CATEGORY_OPTIONS: Array<{ value: CatalogCategory; labelKey: string; id: number }> = [
  { value: 'prohibitory', labelKey: 'ops:catalog_pages.category_prohibitory', id: 1 },
  { value: 'warning', labelKey: 'ops:catalog_pages.category_warning', id: 2 },
  { value: 'mandatory', labelKey: 'ops:catalog_pages.category_mandatory', id: 3 },
  { value: 'speed_limit', labelKey: 'ops:catalog_pages.category_speed_limit', id: 1 },
  { value: 'guide', labelKey: 'ops:catalog_pages.category_guide', id: 4 },
  { value: 'additional', labelKey: 'ops:catalog_pages.category_additional', id: 5 },
]

export const CATEGORY_MAP: Record<string, number> = {
  prohibitory: 1,
  warning: 2,
  mandatory: 3,
  guide: 4,
  speed_limit: 1,
  additional: 5,
}

export const VEHICLE_OPTIONS: Array<{ value: VehicleType; labelKey: string }> = [
  { value: 'CAR', labelKey: 'ops:catalog_pages.vehicle_car' },
  { value: 'MOTORCYCLE', labelKey: 'ops:catalog_pages.vehicle_motorcycle' },
  { value: 'TRUCK', labelKey: 'ops:catalog_pages.vehicle_truck' },
  { value: 'BUS', labelKey: 'ops:catalog_pages.vehicle_bus' },
  { value: 'BICYCLE', labelKey: 'ops:catalog_pages.vehicle_bicycle' },
  { value: 'PEDESTRIAN', labelKey: 'ops:catalog_pages.vehicle_pedestrian' },
]

export const DEFAULT_ALLOWED_VEHICLES: VehicleType[] = VEHICLE_OPTIONS.map((v) => v.value)

/**
 * Extracts numeric database ID from either a raw number string or "CAT-123" ID.
 */
export function extractNumericSignId(rawId?: string | number | null): number {
  if (rawId === undefined || rawId === null) return NaN
  const cleaned = String(rawId).replace(/^CAT-/i, '').trim()
  return /^\d+$/.test(cleaned) ? Number(cleaned) : NaN
}

/**
 * Resolves the canonical catalog detail route path for a sign entry.
 */
export function getCatalogSignPath(sign: Pick<CatalogEntry, 'id' | 'code'>): string {
  const numericId = extractNumericSignId(sign.id)
  if (!Number.isNaN(numericId)) {
    return `/catalog/${numericId}`
  }
  return `/catalog/${encodeURIComponent(sign.code || sign.id)}`
}

/**
 * Resolves standard QCVN 41 sign prefix for a given catalog category.
 */
export function getPrefixForCatalogCategory(cat: CatalogCategory): string {
  switch (cat) {
    case 'prohibitory':
    case 'speed_limit':
      return 'P.'
    case 'warning':
      return 'W.'
    case 'mandatory':
      return 'R.'
    case 'guide':
      return 'I.'
    case 'additional':
      return 'S.'
    default:
      return 'P.'
  }
}

/**
 * Splits a full sign code into prefix and numeric/alphanumeric suffix.
 */
export function splitSignCode(code?: string): { prefix: string; number: string } {
  if (!code) return { prefix: 'P.', number: '' }
  const clean = normalizeSignCodeCase(code)
  const match = clean.match(/^([A-Za-z]+)\.?([0-9]+[a-zA-Z]*)$/)
  if (match) {
    return { prefix: `${match[1].toUpperCase()}.`, number: match[2] }
  }
  return { prefix: 'P.', number: clean }
}

/**
 * Resolves backend categoryId from a CatalogCategory and loaded category list.
 */
export function resolveCategoryId(
  category: CatalogCategory,
  categories: SignCategoryItem[] = []
): number {
  const matched = categories.find((c) => {
    const cUpper = (c.code || '').toUpperCase()
    if ((category === 'prohibitory' || category === 'speed_limit') && (cUpper.includes('PROHIB') || cUpper === 'P')) {
      return true
    }
    if (category === 'warning' && (cUpper.includes('WARN') || cUpper === 'W')) return true
    if (category === 'mandatory' && (cUpper.includes('MANDAT') || cUpper === 'R')) return true
    if (category === 'guide' && (cUpper.includes('GUIDE') || cUpper.includes('INFO') || cUpper === 'I')) return true
    if (category === 'additional' && (cUpper.includes('ADD') || cUpper === 'S')) return true
    return false
  })
  return matched?.id || CATEGORY_MAP[category] || categories[0]?.id || 1
}

/**
 * Maps NestJS backend CatalogSignType entity to UI-consumable CatalogEntry.
 */
export function mapBackendSignTypeToEntry(s: CatalogSignTypeItem): CatalogEntry {
  const catCode = s.category?.code?.toUpperCase() || ''
  let category: CatalogCategory = 'prohibitory'
  if (catCode.includes('WARN') || catCode === 'W') category = 'warning'
  else if (catCode.includes('MANDAT') || catCode.includes('ORDER') || catCode === 'R') category = 'mandatory'
  else if (catCode.includes('GUIDE') || catCode.includes('INFO') || catCode === 'I') category = 'guide'
  else if (catCode.includes('SPEED')) category = 'speed_limit'
  else if (catCode.includes('TEMP')) category = 'temporary'
  else if (catCode.includes('ADD') || catCode === 'S') category = 'additional'
  else if (s.category?.code) category = s.category.code.toLowerCase()

  return {
    id: `CAT-${s.id}`,
    code: s.signCode,
    name: s.nameVi || s.nameEn || s.signCode,
    nameVi: s.nameVi || s.signCode,
    nameEn: s.nameEn || s.nameVi || s.signCode,
    categoryId: s.categoryId,
    category,
    shape: (s.shape as any) || 'Circle',
    color: s.colorScheme || 'Red-White',
    description: s.description || i18n.t('ops:catalog_pages.default_description'),
    descriptionVi: s.description || i18n.t('ops:catalog_pages.default_description'),
    descriptionEn: s.description || i18n.t('ops:catalog_pages.default_description'),
    aiPrompt: s.aiLabelPrompt || `${(s.shape || 'circle').toLowerCase()} road traffic sign for ${s.signCode}`,
    clipPrompt: s.aiLabelPrompt || `${(s.shape || 'circle').toLowerCase()} road traffic sign for ${s.signCode}`,
    osmMapping: s.osmMapping || `traffic_sign=VN:${s.signCode}`,
    standardRef: 'QCVN 41:2019/BGTVT',
    status: s.isActive ? 'Active' : 'Inactive',
    version: 'v2.5',
    imageUrl: resolveImageUrl(s.representativeImageKey, s.signCode) || undefined,
    representativeImageKey: resolveImageUrl(s.representativeImageKey, s.signCode) || undefined,
    allowedVehicles: (s.allowedVehicles || (s as any).allowed_vehicles || undefined) as any,
  }
}
