import type { MyReviewHistoryResponse, RemedySignDto, ReviewCandidate, ReviewQueueResponse } from '@/types/reviewsType';

export type RemedySign = RemedySignDto;

export type ReviewSubmission = {
  captured: string;
  id: string;
  image: any;
  location: string;
  predictedSignTypeId?: number;
  remedySigns?: RemedySign[];
  surveyorId: string;
  title: string;
  latitude?: number | null;
  longitude?: number | null;
  status?: string;
  targetStatus?: string;
  verificationMode?: 'GPS_ONLY' | 'CLASS_AND_GPS' | 'REVALIDATION';
  requiresClassVote?: boolean;
  requiredGpsVerifications?: number | null;
  votesCount?: number;
  rawCandidate?: any;
};

export type ReviewDecision = {
  action: 'approved' | 'declined' | 'reported';
  declineNote?: string;
  declineReason?: string;
  suggestedSignTypeId?: number | string;
};

export type ReviewHistoryItem = {
  action: 'approved' | 'declined';
  submission: ReviewSubmission;
};

import { env } from '@/config/env';

const S3_BASE = env.storageUrl;

const KNOWN_BUCKETS = [
  'stm-catalog-images',
  'stm-sign-crops',
  'stm-raw-videos',
  'stm-gpx-logs',
  'stm-raw-images',
];

export function resolveS3Url(url?: string | null): string {
  if (!url) return '';
  let cleanInput = url.trim();
  if (!cleanInput) return '';
  if (cleanInput.startsWith('file://') || cleanInput.startsWith('content://')) return cleanInput;
  // Upgrade known signmap HTTP URLs to HTTPS to avoid Android/iOS cleartext blocks
  if (
    cleanInput.startsWith('http://s3.signmap.site') ||
    cleanInput.startsWith('http://cdn.signmap.site') ||
    cleanInput.startsWith('http://api.signmap.site')
  ) {
    cleanInput = cleanInput.replace(/^http:\/\//, 'https://');
  }
  if (cleanInput.startsWith('https://cdn.signmap.site/')) {
    const rawPath = cleanInput.slice('https://cdn.signmap.site/'.length).replace(/^\/+/, '');
    const hasBucket = KNOWN_BUCKETS.some((b) => rawPath.startsWith(b + '/'));
    return `${S3_BASE}/${hasBucket ? '' : 'stm-sign-crops/'}${rawPath}`;
  }
  if (cleanInput.startsWith('http://') || cleanInput.startsWith('https://')) return cleanInput;
  const clean = cleanInput.replace(/^\/+/, '');
  if (clean.startsWith('representative/')) {
    return `${S3_BASE}/stm-catalog-images/${clean}`;
  }
  const hasBucket = KNOWN_BUCKETS.some((b) => clean.startsWith(b + '/'));
  return `${S3_BASE}/${hasBucket ? '' : 'stm-sign-crops/'}${clean}`;
}

export const resolveCdnUrl = resolveS3Url;

export function normalizeSignCodeCase(code?: string | null): string {
  if (!code) return '';
  const trimmed = code.trim().replace(/\s+/g, '');
  const m = trimmed.match(/^([A-Za-z]+)\.?([0-9]+)([A-Za-z]*)$/);
  if (m) {
    return `${m[1].toUpperCase()}.${m[2]}${m[3].toLowerCase()}`;
  }
  return trimmed;
}

export function getCanonicalSignFallbackUrl(signCode?: string | null): string {
  const cleanCode = normalizeSignCodeCase(signCode);
  return cleanCode ? `${S3_BASE}/stm-catalog-images/representative/${cleanCode}.svg` : '';
}

/**
 * Normalizes catalog representative sign image URLs to match Ops & Web portals.
 */
export function resolveCatalogSignImageUrl(
  rawUrl?: string | null,
  signCode?: string | null,
): string {
  const fallbackUrl = getCanonicalSignFallbackUrl(signCode);

  if (!rawUrl || typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return fallbackUrl;
  }

  const trimmed = rawUrl.trim();
  if (
    trimmed.includes('mock/') ||
    trimmed.startsWith('mock') ||
    trimmed.includes('signtrustmap.vn')
  ) {
    return fallbackUrl;
  }

  if (
    fallbackUrl &&
    (trimmed.includes('minio.signmap.site/browser') ||
      trimmed.includes('/stm-catalog-images/svg/'))
  ) {
    return fallbackUrl;
  }

  if (trimmed.includes('/stm-catalog-images/representative/')) {
    return trimmed.replace(/\/representative\/([^/?#]+)\.svg$/i, (_, name) => {
      return `/representative/${normalizeSignCodeCase(name)}.svg`;
    });
  }

  if (trimmed.startsWith('representative/')) {
    const filename = trimmed.replace(/^representative\//, '');
    const cleanName = normalizeSignCodeCase(filename.replace(/\.svg$/i, ''));
    return `${S3_BASE}/stm-catalog-images/representative/${cleanName}.svg`;
  }

  return resolveS3Url(trimmed) || fallbackUrl;
}

function formatCaptured(value?: string) {
  if (!value) return 'Capture time unavailable';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, {
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    month: 'short',
  });
}

export function extractCoordinateFromCandidate(candidate: any): { latitude: number | null; longitude: number | null } {
  if (!candidate || typeof candidate !== 'object') return { latitude: null, longitude: null };

  const parseNumber = (val: any): number | null => {
    if (val === null || val === undefined || val === '') return null;
    const num = typeof val === 'number' ? val : parseFloat(String(val));
    return Number.isFinite(num) ? num : null;
  };

  // 1. Direct latitude / longitude or lat / lng / lon
  let lat = parseNumber(candidate.latitude ?? candidate.lat);
  let lon = parseNumber(candidate.longitude ?? candidate.lng ?? candidate.lon);

  // 2. locationContext.coordinates
  if (lat == null || lon == null) {
    const locCoord = candidate.locationContext?.coordinates;
    if (Array.isArray(locCoord) && locCoord.length >= 2) {
      lon = parseNumber(locCoord[0]);
      lat = parseNumber(locCoord[1]);
    } else if (locCoord && typeof locCoord === 'object') {
      lat = parseNumber(locCoord.latitude ?? locCoord.lat);
      lon = parseNumber(locCoord.longitude ?? locCoord.lng ?? locCoord.lon);
    }
  }

  // 3. locationContext direct
  if (lat == null || lon == null) {
    lat = parseNumber(candidate.locationContext?.latitude ?? candidate.locationContext?.lat);
    lon = parseNumber(candidate.locationContext?.longitude ?? candidate.locationContext?.lng ?? candidate.locationContext?.lon);
  }

  // 4. location object or coordinates array
  if (lat == null || lon == null) {
    const loc = candidate.location;
    if (Array.isArray(loc) && loc.length >= 2) {
      lon = parseNumber(loc[0]);
      lat = parseNumber(loc[1]);
    } else if (loc && typeof loc === 'object') {
      if (Array.isArray(loc.coordinates) && loc.coordinates.length >= 2) {
        lon = parseNumber(loc.coordinates[0]);
        lat = parseNumber(loc.coordinates[1]);
      } else {
        lat = parseNumber(loc.latitude ?? loc.lat);
        lon = parseNumber(loc.longitude ?? loc.lng ?? loc.lon);
      }
    }
  }

  // 5. coordinates array on candidate
  if (lat == null || lon == null) {
    if (Array.isArray(candidate.coordinates) && candidate.coordinates.length >= 2) {
      lon = parseNumber(candidate.coordinates[0]);
      lat = parseNumber(candidate.coordinates[1]);
    }
  }

  // 6. candidate.candidateSign
  if (lat == null || lon == null) {
    const cs = candidate.candidateSign;
    if (cs && typeof cs === 'object') {
      const csCoord = extractCoordinateFromCandidate(cs);
      if (csCoord.latitude != null && csCoord.longitude != null) {
        lat = csCoord.latitude;
        lon = csCoord.longitude;
      }
    }
  }

  // 7. submission nested
  if (lat == null || lon == null) {
    const sub = candidate.submission;
    if (sub && typeof sub === 'object') {
      const subCoord = extractCoordinateFromCandidate(sub);
      if (subCoord.latitude != null && subCoord.longitude != null) {
        lat = subCoord.latitude;
        lon = subCoord.longitude;
      }
    }
  }

  // 8. rawCandidate nested
  if (lat == null || lon == null) {
    if (candidate.rawCandidate && candidate.rawCandidate !== candidate) {
      const rawCoord = extractCoordinateFromCandidate(candidate.rawCandidate);
      if (rawCoord.latitude != null && rawCoord.longitude != null) {
        lat = rawCoord.latitude;
        lon = rawCoord.longitude;
      }
    }
  }

  return { latitude: lat, longitude: lon };
}

export function toSubmission(candidate: ReviewCandidate): ReviewSubmission {
  const type = candidate.selectedSignType ?? candidate.predictedSignType;
  const cropUrl = resolveS3Url(candidate.signCropUrl);
  const frameUrl = resolveS3Url(candidate.bestFrameUrl);
  const imageSource = cropUrl ? { uri: cropUrl } : (frameUrl ? { uri: frameUrl } : undefined);
  const coord = extractCoordinateFromCandidate(candidate);
  const locationText =
    candidate.locationContext?.displayLocation ||
    candidate.locationContext?.nearbyRoad ||
    (typeof (candidate as any).location === 'string' ? (candidate as any).location : '');
  const resolvedStatus = candidate.targetStatus ?? candidate.status;
  const isGpsOnly =
    candidate.verificationMode === 'GPS_ONLY' ||
    resolvedStatus === 'WAITING_FOR_GPS' ||
    candidate.requiresClassVote === false;

  return {
    captured: formatCaptured(candidate.submission?.createdAt ?? candidate.createdAt),
    id: candidate.id,
    image: imageSource,
    location: locationText,
    predictedSignTypeId: type?.id,
    remedySigns: candidate.remedySigns,
    surveyorId: candidate.submission?.surveyorId ?? candidate.submissionId,
    title: type?.nameVi ? `${type.nameVi} (${type.signCode})` : (type?.nameEn || type?.signCode || 'Unidentified sign'),
    latitude: coord.latitude,
    longitude: coord.longitude,
    status: candidate.status,
    targetStatus: resolvedStatus,
    verificationMode: candidate.verificationMode ?? (isGpsOnly ? 'GPS_ONLY' : 'CLASS_AND_GPS'),
    requiresClassVote: candidate.requiresClassVote ?? !isGpsOnly,
    requiredGpsVerifications: candidate.requiredGpsVerifications ?? (isGpsOnly ? 3 : null),
    votesCount: candidate.votesCount,
    rawCandidate: candidate,
  };
}

export const REVIEWABLE_CANDIDATE_STATUSES = [
  'PENDING_REVIEW',
  'IN_CONSENSUS',
  'WAITING_FOR_GPS',
] as const;

export function isCandidateReviewableStatus(status?: string | null): boolean {
  if (!status) return true;
  return (REVIEWABLE_CANDIDATE_STATUSES as readonly string[]).includes(status);
}

export function isGpsOnlySubmission(submission?: {
  verificationMode?: string | null;
  targetStatus?: string | null;
  status?: string | null;
  requiresClassVote?: boolean | null;
} | null): boolean {
  if (!submission) return false;
  return (
    submission.verificationMode === 'GPS_ONLY' ||
    submission.targetStatus === 'WAITING_FOR_GPS' ||
    submission.status === 'WAITING_FOR_GPS' ||
    submission.requiresClassVote === false
  );
}

/**
 * Builds distinct, plain-language proposedName and description for a missing sign report
 * so reviewers can submit in one tap without manual text entry.
 */
export function buildAutoMissingSignReportPayload(params: {
  candidateId: string;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  aiTitle?: string | null;
  customNote?: string | null;
}): { candidateId: string; proposedName: string; description: string } {
  const shortId = params.candidateId.slice(0, 6).toUpperCase();
  const note = params.customNote?.trim() || '';
  const cleanAddress = params.address?.trim() || '';
  const hasCoords =
    params.latitude != null &&
    params.longitude != null &&
    Number.isFinite(params.latitude) &&
    Number.isFinite(params.longitude);
  const coordText = hasCoords
    ? `${params.latitude!.toFixed(4)}, ${params.longitude!.toFixed(4)}`
    : '';
  const locationLabel = cleanAddress || coordText;

  let proposedName = note
    ? note
    : locationLabel
      ? `Biển mới tại ${locationLabel}`
      : 'Biển mới ngoài danh mục';

  if (proposedName.length > 255) {
    proposedName = proposedName.slice(0, 255).trim();
  }

  let description = note;
  if (!description) {
    const rawAiTitle = params.aiTitle?.trim() || '';
    let aiLabel = '';
    if (rawAiTitle && rawAiTitle.toLowerCase() !== 'unidentified sign') {
      const codeMatch = rawAiTitle.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
      if (codeMatch) {
        const namePart = codeMatch[1].trim();
        const codePart = codeMatch[2].trim();
        aiLabel = namePart ? `${codePart} - ${namePart}` : codePart;
      } else {
        aiLabel = rawAiTitle;
      }
    }

    const parts = [
      locationLabel
        ? `Reviewer báo cáo biển báo chưa có trong danh mục tại ${locationLabel}.`
        : 'Reviewer báo cáo biển báo thực tế chưa có trong danh mục.',
      aiLabel ? `AI nhận diện: ${aiLabel}.` : '',
      `Mã Candidate #${shortId}.`,
    ].filter(Boolean);

    description = parts.join(' ');
  }

  return {
    candidateId: params.candidateId,
    proposedName,
    description,
  };
}

export function selectReviewQueue(response: ReviewQueueResponse) {
  return {
    submissions: (response?.items || []).map(toSubmission),
    total: response?.total ?? (response?.items || []).length,
  };
}

export function selectReviewHistory(response: MyReviewHistoryResponse): ReviewHistoryItem[] {
  return (response?.items || []).map((record) => ({
    action: record.vote === 1 ? 'approved' : 'declined',
    submission: toSubmission(record.candidate),
  }));
}
