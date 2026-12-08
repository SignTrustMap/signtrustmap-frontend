import type { RouteSign, VerifiedMapSign } from '@shared/types'
import i18n from '@/i18n'

const S3_BASE = (
  import.meta.env.VITE_STORAGE_URL ||
  import.meta.env.VITE_S3_URL ||
  import.meta.env.VITE_CDN_URL ||
  (import.meta.env.DEV ? '/storage' : 'https://s3.signmap.site')
).replace(/\/$/, '')

export function normalizeSignCodeCase(code?: string): string {
  if (!code) return ''
  const trimmed = code.trim().replace(/\s+/g, '')
  const m = trimmed.match(/^([A-Za-z]+)\.?([0-9]+)([A-Za-z]*)$/)
  if (m) {
    return `${m[1].toUpperCase()}.${m[2]}${m[3].toLowerCase()}`
  }
  return trimmed
}

/**
 * Resolves standard representative traffic sign image URL (SVG vector) from S3 CDN.
 */
export function resolveRepresentativeSignUrl(nameEn?: string, signCode?: string): string {
  const code = normalizeSignCodeCase(signCode)
  if (code) {
    return `${S3_BASE}/stm-catalog-images/representative/${code}.svg`
  }
  if (nameEn) {
    const slug = nameEn
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
    if (slug) {
      return `${S3_BASE}/stm-catalog-images/representative/${slug}.svg`
    }
  }
  return ''
}

/**
 * Resolves image URL from S3 bucket, with auto-normalization for catalog representative SVGs.
 */
export function resolveImageUrl(signCropUrl?: string | null, signCode?: string): string {
  const cleanCode = normalizeSignCodeCase(signCode)
  const canonicalCatalogUrl = cleanCode
    ? `${S3_BASE}/stm-catalog-images/representative/${cleanCode}.svg`
    : ''

  if (!signCropUrl || signCropUrl.includes('mock/') || signCropUrl.startsWith('mock')) {
    return canonicalCatalogUrl
  }

  const raw = signCropUrl.trim()

  // Rewrite old /svg/ catalog URLs, MinIO console browser URLs, or old .png paths to canonical SVG
  if (
    cleanCode &&
    (raw.includes('minio.signmap.site/browser') ||
      raw.includes('/stm-catalog-images/svg/'))
  ) {
    return canonicalCatalogUrl
  }

  // Normalize case-sensitivity for existing S3 representative URLs
  if (raw.includes('/stm-catalog-images/representative/')) {
    return raw.replace(/\/representative\/([^/?#]+)\.svg$/i, (_, name) => {
      return `/representative/${normalizeSignCodeCase(name)}.svg`
    })
  }

  if (raw.startsWith('https://cdn.signmap.site/')) {
    const rawPath = raw.slice('https://cdn.signmap.site/'.length).replace(/^\/+/, '')
    const hasBucket = ['stm-catalog-images', 'stm-sign-crops', 'stm-raw-videos', 'stm-gpx-logs'].some((b) => rawPath.startsWith(b + '/'))
    return `${S3_BASE}/${hasBucket ? '' : 'stm-sign-crops/'}${rawPath}`
  }
  if (raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('data:') || raw.startsWith('blob:')) {
    return raw
  }
  const clean = raw.replace(/^\/+/, '')
  if (clean.startsWith('representative/')) {
    return `${S3_BASE}/stm-catalog-images/${clean}`
  }
  const hasBucket = ['stm-catalog-images', 'stm-sign-crops', 'stm-raw-videos', 'stm-gpx-logs'].some((b) => clean.startsWith(b + '/'))
  return `${S3_BASE}/${hasBucket ? '' : 'stm-sign-crops/'}${clean}`
}

/**
 * Determine sign category from sign code (P, W, R, I, S).
 */
export function determineSignCategory(signCode?: string): RouteSign['category'] {
  if (!signCode) return 'OTHER'
  const upper = signCode.toUpperCase()
  if (upper.startsWith('P')) return 'PROHIBITORY'
  if (upper.startsWith('W')) return 'WARNING'
  if (upper.startsWith('R')) return 'MANDATORY'
  if (upper.startsWith('I')) return 'INFORMATION'
  if (upper.startsWith('S')) return 'TEMPORARY'
  if (upper.startsWith('T')) return 'OTHER'
  return 'OTHER'
}

const catalogImageCache = new Map<string, string>()

export function registerCatalogSignImages(
  items: Array<{ signCode?: string; representativeImageKey?: string | null }>
): void {
  for (const item of items) {
    const code = normalizeSignCodeCase(item.signCode)
    if (code && item.representativeImageKey) {
      const resolved = resolveImageUrl(item.representativeImageKey, code)
      if (resolved) catalogImageCache.set(code, resolved)
    }
  }
}

export function getCatalogSignImageUrl(signCode?: string): string | undefined {
  const code = normalizeSignCodeCase(signCode)
  return code ? catalogImageCache.get(code) : undefined
}

export function hasCatalogSignImagesLoaded(): boolean {
  return catalogImageCache.size > 0
}

/**
 * Convert backend VerifiedMapSign into client RouteSign.
 */
export function toRouteSign(sign: VerifiedMapSign): RouteSign {
  const signCode = sign.signType?.signCode ?? ''
  const nameEn = sign.signType?.nameEn ?? ''
  const nameVi = sign.signType?.nameVi ?? ''
  const name =
    (i18n.language?.startsWith('en') ? nameEn || nameVi : nameVi || nameEn) ||
    signCode ||
    i18n.t('ops:map_svc.traffic_sign_default')
  const repKey = sign.signType?.representativeImageKey?.trim()
  const imageUrl = repKey
    ? (/^https?:\/\//i.test(repKey) ? repKey : resolveImageUrl(repKey, signCode))
    : getCatalogSignImageUrl(signCode) || resolveRepresentativeSignUrl(nameEn, signCode)

  return {
    id: sign.id,
    coordinate: [sign.longitude, sign.latitude],
    imageUrl,
    actualCropUrl: resolveImageUrl(sign.signCropUrl),
    name,
    signCode,
    trafficDirection: sign.trafficDirection ?? null,
    cardinalDirection: sign.cardinalDirection ?? null,
    category: determineSignCategory(signCode),
  }
}
