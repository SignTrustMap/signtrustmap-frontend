import { calculateDistanceMeters, isValidCoordinate } from '@/feature/navigation/utils/geo';
import type { BountyQuestItem } from '@/types/bountyBoardType';
import type { RevalidationTasksInBoundsResponse } from '@/types/revalidationType';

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
  const rawSignType = rawAny.signType ?? rawAny.sign_type;

  const signCode: string | null =
    raw.sign_code ?? raw.signCode ?? rawSignType?.signCode ?? rawSignType?.sign_code ?? null;
  const nameVi: string | null =
    raw.name_vi ?? raw.nameVi ?? rawSignType?.nameVi ?? rawSignType?.name_vi ?? null;
  const nameEn: string | null =
    raw.name_en ?? raw.nameEn ?? rawSignType?.nameEn ?? rawSignType?.name_en ?? null;
  const signName = nameVi || nameEn || signCode || null;

  const rawLat =
    raw.latitude ?? rawAny.lat ?? rawAny.location?.lat ?? rawAny.location?.latitude ?? null;
  const rawLon =
    raw.longitude ??
    rawAny.lon ??
    rawAny.lng ??
    rawAny.location?.lon ??
    rawAny.location?.lng ??
    rawAny.location?.longitude ??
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
          : null,
    signCode,
    signName,
    signCropUrl: raw.sign_crop_url ?? raw.signCropUrl ?? rawAny.cropUrl ?? rawAny.crop_url ?? null,
    bestFrameUrl: null,
    roadName: raw.road_name ?? raw.roadName ?? null,
    displayAddress: raw.display_address ?? raw.displayAddress ?? null,
    nearestLocation: rawAny.nearestLocation ?? rawAny.nearest_location ?? null,
    latitude,
    longitude,
    distanceMeters,
    votesCount: Number(raw.votes_count ?? raw.votesCount ?? 0) || 0,
    isPromoted: Boolean(raw.is_promoted ?? raw.isPromoted),
    baseRewardCredits: safeReward,
    escalatedBonusCredits: 0,
    totalRewardCredits: safeReward,
  };
}

/**
 * Sorts quest items by distance ascending using existing distanceMeters or user coordinates,
 * placing items without valid coordinates at the end while preserving original order on ties.
 */
export function sortQuestsByNearest(
  list: BountyQuestItem[],
  userCoords?: BountyCoords,
): BountyQuestItem[] {
  const hasUserCoords =
    userCoords?.latitude != null &&
    userCoords?.longitude != null &&
    isValidCoordinate([userCoords.longitude, userCoords.latitude]);

  const resolveDistance = (item: BountyQuestItem): number => {
    if (typeof item.distanceMeters === 'number' && Number.isFinite(item.distanceMeters)) {
      return item.distanceMeters;
    }
    if (
      hasUserCoords &&
      item.latitude != null &&
      item.longitude != null &&
      isValidCoordinate([item.longitude, item.latitude])
    ) {
      return calculateDistanceMeters(
        [userCoords!.longitude!, userCoords!.latitude!],
        [item.longitude, item.latitude],
      );
    }
    return Number.POSITIVE_INFINITY;
  };

  return list
    .map((item, index) => {
      const dist = resolveDistance(item);
      const enriched =
        item.distanceMeters == null && Number.isFinite(dist)
          ? { ...item, distanceMeters: dist }
          : item;
      return { item: enriched, dist, index };
    })
    .sort((a, b) => (a.dist !== b.dist ? a.dist - b.dist : a.index - b.index))
    .map((entry) => entry.item);
}
