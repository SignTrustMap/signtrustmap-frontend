import type {
  QuestTargetType,
  QuestVerificationMode,
  ReviewerQuestClaim,
} from '@/types/bountyBoardType';

/**
 * Returns true when a bounty quest claim is still active and not expired.
 */
export function isActiveQuestClaim(
  claim?: ReviewerQuestClaim | null,
  nowMs = Date.now(),
): claim is ReviewerQuestClaim {
  if (!claim || claim.status !== 'CLAIMED' || claim.isExpired) return false;
  if (typeof claim.remainingSeconds === 'number' && claim.remainingSeconds <= 0) return false;
  if (!claim.expiresAt) return true;
  const expiresAtMs = new Date(claim.expiresAt).getTime();
  return Number.isFinite(expiresAtMs) ? expiresAtMs > nowMs : true;
}

/**
 * Maps backend quest-claim / review errors into clear Vietnamese user-facing messages.
 */
export function mapQuestReviewErrorMessage(
  err: unknown,
  fallback = 'Đã xảy ra lỗi, vui lòng thử lại',
): { message: string; isClaimStateError: boolean } {
  const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  const lower = raw.toLowerCase();

  if (lower.includes('accepted a quest for') || lower.includes('must claim')) {
    return {
      message: 'Bạn cần nhận nhiệm vụ trên bảng nhiệm vụ trước khi thẩm định biển báo này.',
      isClaimStateError: true,
    };
  }
  if (lower.includes('claimed by another reviewer')) {
    return {
      message: 'Nhiệm vụ này đang được người thẩm định khác nhận.',
      isClaimStateError: true,
    };
  }
  if (lower.includes('expired') && lower.includes('quest')) {
    return {
      message: 'Nhiệm vụ đã hết hạn. Bạn không thể gửi kết quả trễ hạn.',
      isClaimStateError: true,
    };
  }
  if (lower.includes('already completed') || lower.includes('already abandoned')) {
    return {
      message: 'Nhiệm vụ này đã được hoàn tất hoặc hủy trước đó.',
      isClaimStateError: true,
    };
  }
  if (lower.includes('update window expired') || lower.includes('consensus has already finalized')) {
    return {
      message: 'Đã quá thời hạn sửa đánh giá hoặc biển báo đã chốt kết quả.',
      isClaimStateError: false,
    };
  }
  if (lower.includes('physical on-site verification failed') || lower.includes('physical coordinates')) {
    return {
      message: 'Bạn cần có mặt gần vị trí biển báo để xác thực.',
      isClaimStateError: false,
    };
  }
  return { message: raw || fallback, isClaimStateError: false };
}

/**
 * Formats a distance in meters into a short, plain Vietnamese label without parentheses.
 */
export function formatQuestDistance(distanceMeters?: number | null): string | null {
  if (distanceMeters == null || !Number.isFinite(distanceMeters)) return null;
  if (distanceMeters >= 1000) {
    return `Cách ${(distanceMeters / 1000).toFixed(1)} km`;
  }
  return `Cách ${Math.round(distanceMeters)} m`;
}

/**
 * Resolves a human-readable location label from enriched quest fields or coordinates.
 */
export function formatQuestLocation(item: {
  nearestLocation?: string | null;
  displayAddress?: string | null;
  roadName?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}): string {
  const address =
    item.nearestLocation?.trim() || item.displayAddress?.trim() || item.roadName?.trim();
  if (address) return address;
  if (item.latitude != null && item.longitude != null) {
    return `${item.latitude.toFixed(4)}, ${item.longitude.toFixed(4)}`;
  }
  return 'Chưa rõ địa điểm';
}

/**
 * Maps a quest target type and optional verification mode to a simple Vietnamese label.
 */
export function getQuestTypeLabel(
  targetType: QuestTargetType,
  verificationMode?: QuestVerificationMode | string | null,
  targetStatus?: string | null,
): string {
  if (verificationMode === 'GPS_ONLY' || targetStatus === 'WAITING_FOR_GPS') {
    return 'Xác thực GPS';
  }
  return targetType === 'CANDIDATE_VALIDATION' ? 'Biển báo mới' : 'Biển cần kiểm tra lại';
}

/**
 * Formats an ISO timestamp or Date from the backend into a compact DD/MM/YYYY HH:mm label.
 */
export function formatQuestDateTime(value?: string | Date | null): string | null {
  if (!value) return null;
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return null;
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${day}/${month}/${year} ${hours}:${minutes}`;
}

/**
 * Formats GPS verification progress for WAITING_FOR_GPS quests without parentheses.
 */
export function formatGpsQuestProgress(
  votesCount?: number | null,
  requiredGpsVerifications?: number | null,
): string {
  const current = typeof votesCount === 'number' && Number.isFinite(votesCount) ? votesCount : 0;
  const total =
    typeof requiredGpsVerifications === 'number' && requiredGpsVerifications > 0
      ? requiredGpsVerifications
      : 3;
  return `${current}/${total} lượt`;
}
