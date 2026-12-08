import { calculateDistanceMeters, isValidCoordinate } from '@/feature/navigation/utils/geo';
import type { BountyQuestItem } from '@/types/bountyBoardType';
import type {
  RevalidationQueueEvidenceItem,
  RevalidationTasksInBoundsResponse,
} from '@/types/revalidationType';

type RawRevalidationTask = RevalidationTasksInBoundsResponse['items'][number];

export type BountyCoords = {
  latitude?: number;
  longitude?: number;
};

/**
 * Converts a raw revalidation task item into a BountyQuestItem so both quest lists
 * share the exact same card UI and claim confirmation modal.
 */
export function revalidationTaskToBountyQuest(
  raw: RawRevalidationTask,
  userCoords?: BountyCoords,
): BountyQuestItem {
  const rawAny = raw as Record<string, any>;
  const rawVerifiedSign = rawAny.verifiedSign ?? rawAny.verified_sign ?? rawAny.sign;
  const rawSignType =
    rawAny.signType ??
    rawAny.sign_type ??
    rawVerifiedSign?.signType ??
    rawVerifiedSign?.sign_type;

  const signCode: string | null =
    raw.sign_code ??
    raw.signCode ??
    rawSignType?.signCode ??
    rawSignType?.sign_code ??
    rawVerifiedSign?.signCode ??
    rawVerifiedSign?.sign_code ??
    null;
  const nameVi: string | null =
    raw.name_vi ??
    raw.nameVi ??
    rawSignType?.nameVi ??
    rawSignType?.name_vi ??
    rawVerifiedSign?.nameVi ??
    rawVerifiedSign?.name_vi ??
    null;
  const nameEn: string | null =
    raw.name_en ??
    raw.nameEn ??
    rawSignType?.nameEn ??
    rawSignType?.name_en ??
    rawVerifiedSign?.nameEn ??
    rawVerifiedSign?.name_en ??
    null;
  const signName = nameVi || nameEn || signCode || null;

  const rawLat =
    raw.latitude ??
    rawAny.lat ??
    rawAny.location?.lat ??
    rawAny.location?.latitude ??
    rawVerifiedSign?.latitude ??
    rawVerifiedSign?.lat ??
    rawVerifiedSign?.location?.lat ??
    rawVerifiedSign?.location?.latitude ??
    null;
  const rawLon =
    raw.longitude ??
    rawAny.lon ??
    rawAny.lng ??
    rawAny.location?.lon ??
    rawAny.location?.lng ??
    rawAny.location?.longitude ??
    rawVerifiedSign?.longitude ??
    rawVerifiedSign?.lon ??
    rawVerifiedSign?.lng ??
    rawVerifiedSign?.location?.lon ??
    rawVerifiedSign?.location?.lng ??
    rawVerifiedSign?.location?.longitude ??
    null;

  const latestRawEvidence =
    rawAny.latestEvidence ??
    rawAny.latest_evidence ??
    (Array.isArray(rawAny.evidences) && rawAny.evidences.length > 0
      ? rawAny.evidences[rawAny.evidences.length - 1]
      : null);
  const latestEvidenceUrl: string | null =
    latestRawEvidence?.mediaUrl ??
    latestRawEvidence?.media_url ??
    rawAny.evidenceMediaUrl ??
    rawAny.evidence_media_url ??
    null;
  const baseCropUrl: string | null =
    raw.sign_crop_url ??
    raw.signCropUrl ??
    rawAny.cropUrl ??
    rawAny.crop_url ??
    rawVerifiedSign?.signCropUrl ??
    rawVerifiedSign?.sign_crop_url ??
    rawVerifiedSign?.cropUrl ??
    rawVerifiedSign?.crop_url ??
    null;

  const parsedLat = rawLat != null ? Number(rawLat) : NaN;
  const parsedLon = rawLon != null ? Number(rawLon) : NaN;
  const latitude =
    Number.isFinite(parsedLat) && parsedLat >= -90 && parsedLat <= 90 ? parsedLat : null;
  const longitude =
    Number.isFinite(parsedLon) && parsedLon >= -180 && parsedLon <= 180 ? parsedLon : null;

  const rawDistance = rawAny.distanceMeters ?? rawAny.distance_meters;
  let distanceMeters: number | null =
    typeof rawDistance === 'number' && Number.isFinite(rawDistance) ? rawDistance : null;

  if (
    distanceMeters === null &&
    userCoords?.latitude != null &&
    userCoords?.longitude != null &&
    latitude !== null &&
    longitude !== null &&
    isValidCoordinate([userCoords.longitude, userCoords.latitude]) &&
    isValidCoordinate([longitude, latitude])
  ) {
    distanceMeters = calculateDistanceMeters(
      [userCoords.longitude, userCoords.latitude],
      [longitude, latitude],
    );
  }

  const reward = Number(raw.reward_credits ?? raw.rewardCredits ?? rawAny.bounty ?? 0);
  const safeReward = Number.isFinite(reward) ? reward : 0;

  return {
    targetType: 'REVALIDATION_TASK',
    targetId: raw.id,
    timeLimitMinutes: null,
    targetStatus: raw.status ?? null,
    verificationMode: 'REVALIDATION',
    title: signName ? `Kiểm tra lại ${signName}` : 'Kiểm tra lại biển báo',
    signTypeId:
      raw.sign_type_id != null
        ? Number(raw.sign_type_id)
        : raw.signTypeId != null
          ? Number(raw.signTypeId)
          : rawSignType?.id != null
            ? Number(rawSignType.id)
            : null,
    signCode,
    signName,
    signCropUrl: baseCropUrl ?? latestEvidenceUrl,
    bestFrameUrl:
      latestEvidenceUrl ??
      rawAny.bestFrameUrl ??
      rawAny.best_frame_url ??
      rawAny.frameUrl ??
      rawAny.frame_url ??
      rawVerifiedSign?.bestFrameUrl ??
      rawVerifiedSign?.frameUrl ??
      null,
    roadName:
      raw.road_name ??
      raw.roadName ??
      rawVerifiedSign?.roadName ??
      rawVerifiedSign?.road_name ??
      null,
    displayAddress:
      raw.display_address ??
      raw.displayAddress ??
      rawVerifiedSign?.displayAddress ??
      rawVerifiedSign?.display_address ??
      null,
    nearestLocation:
      rawAny.nearestLocation ??
      rawAny.nearest_location ??
      rawVerifiedSign?.nearestLocation ??
      rawVerifiedSign?.nearest_location ??
      null,
    latitude,
    longitude,
    distanceMeters,
    votesCount: Number(raw.votes_count ?? raw.votesCount ?? 0) || 0,
    isPromoted: Boolean(raw.is_promoted ?? raw.isPromoted),
    baseRewardCredits: safeReward,
    escalatedBonusCredits: 0,
    totalRewardCredits: safeReward,
    createdAt: raw.createdAt ?? raw.created_at ?? null,
  };
}

/**
 * Converts a pending evidence queue item into a BountyQuestItem so newly uploaded
 * revalidation evidence photos show up directly in the reviewer's revalidation list.
 */
export function revalidationEvidenceToBountyQuest(
  item: RevalidationQueueEvidenceItem,
  userCoords?: BountyCoords,
): BountyQuestItem {
  const signAny = (item.verifiedSign ?? {}) as Record<string, any>;
  const evidenceAny = (item.evidence ?? {}) as Record<string, any>;

  const signCode: string | null = signAny.signCode ?? signAny.sign_code ?? null;
  const nameVi: string | null = signAny.nameVi ?? signAny.name_vi ?? null;
  const nameEn: string | null = signAny.nameEn ?? signAny.name_en ?? null;
  const signName = nameVi || nameEn || signCode || null;

  const rawLat = evidenceAny.latitude ?? signAny.latitude ?? null;
  const rawLon = evidenceAny.longitude ?? signAny.longitude ?? null;
  const parsedLat = rawLat != null ? Number(rawLat) : NaN;
  const parsedLon = rawLon != null ? Number(rawLon) : NaN;
  const latitude =
    Number.isFinite(parsedLat) && parsedLat >= -90 && parsedLat <= 90 ? parsedLat : null;
  const longitude =
    Number.isFinite(parsedLon) && parsedLon >= -180 && parsedLon <= 180 ? parsedLon : null;

  let distanceMeters: number | null =
    typeof evidenceAny.distanceMeters === 'number' && Number.isFinite(evidenceAny.distanceMeters)
      ? evidenceAny.distanceMeters
      : null;

  if (
    userCoords?.latitude != null &&
    userCoords?.longitude != null &&
    latitude !== null &&
    longitude !== null &&
    isValidCoordinate([userCoords.longitude, userCoords.latitude]) &&
    isValidCoordinate([longitude, latitude])
  ) {
    distanceMeters = calculateDistanceMeters(
      [userCoords.longitude, userCoords.latitude],
      [longitude, latitude],
    );
  }

  const evidenceMediaUrl: string | null =
    evidenceAny.mediaUrl ?? evidenceAny.media_url ?? null;
  const signCropUrl: string | null =
    signAny.signCropUrl ?? signAny.sign_crop_url ?? null;
  const reward = Number(item.rewardCredits ?? 0);
  const safeReward = Number.isFinite(reward) ? reward : 0;

  return {
    targetType: 'REVALIDATION_TASK',
    targetId: item.taskId,
    timeLimitMinutes: null,
    targetStatus: item.taskStatus ?? 'EVALUATING',
    verificationMode: 'REVALIDATION',
    title: signName ? `Kiểm tra lại ${signName}` : 'Kiểm tra lại biển báo',
    signTypeId: null,
    signCode,
    signName,
    signCropUrl: evidenceMediaUrl ?? signCropUrl,
    bestFrameUrl: evidenceMediaUrl,
    roadName: signAny.roadName ?? signAny.road_name ?? null,
    displayAddress: signAny.displayAddress ?? signAny.display_address ?? null,
    nearestLocation: signAny.nearestLocation ?? signAny.nearest_location ?? null,
    latitude,
    longitude,
    distanceMeters,
    votesCount: Number(item.currentVoteCount ?? 0) || 0,
    isPromoted: false,
    baseRewardCredits: safeReward,
    escalatedBonusCredits: 0,
    totalRewardCredits: safeReward,
    createdAt: evidenceAny.submittedAt ?? evidenceAny.submitted_at ?? evidenceAny.capturedAt ?? null,
  };
}

/**
 * Normalizes text for accent-insensitive Vietnamese search matching.
 */
export function normalizeQuestSearchText(value?: string | null): string {
  if (!value) return '';
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

/**
 * Filters bounty quest items by location keywords across resolved address, road name,
 * and nearest location fields (accent-insensitive).
 */
export function filterQuestsByLocation(
  list: BountyQuestItem[],
  query?: string | null,
): BountyQuestItem[] {
  const normalizedQuery = normalizeQuestSearchText(query);
  if (!normalizedQuery) return list;

  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return list;

  return list.filter((item) => {
    const haystack = normalizeQuestSearchText(
      [item.nearestLocation, item.displayAddress, item.roadName].filter(Boolean).join(' '),
    );
    if (!haystack) return false;
    return tokens.every((token) => haystack.includes(token));
  });
}
