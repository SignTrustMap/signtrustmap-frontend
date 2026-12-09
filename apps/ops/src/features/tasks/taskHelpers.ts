import type { RevalidationTask } from '@/data';
import type { RevalidationTaskItem } from '@/api/services/revalidation.service';
import { resolveImageUrl } from '@/features/map/utils/signUrlHelpers';
import i18n from '@/i18n';

export const TASKS_RETURN_STORAGE_KEY = 'stm_ops_tasks_return';

export interface ExtendedRevalidationTask extends RevalidationTask {
  verifiedSignId?: string;
  status?: string;
  priority?: string;
  urgency?: number;
  freshnessScore?: number;
  latitude?: number;
  longitude?: number;
  trafficDirection?: number | null;
  cardinalDirection?: string | null;
  rawBackendItem?: RevalidationTaskItem;
}

export function formatTaskDateTime(value?: string | Date | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${hours}:${minutes} • ${day}/${month}/${year}`;
}

export function mapBackendTaskToRevalidation(t: RevalidationTaskItem): ExtendedRevalidationTask {
  const isUrgent =
    t.priority === 'HIGH' ||
    t.priority === 'URGENT' ||
    (t.urgency !== undefined && t.urgency > 0.5);
  const hasPendingEvidence =
    t.status === 'EVALUATING' || (Array.isArray(t.evidences) && t.evidences.length > 0);

  let freshness: RevalidationTask['freshnessStatus'] = 'Stale';
  if (hasPendingEvidence) {
    freshness = 'Pending Evidence';
  } else if (isUrgent || (t.freshness_score !== undefined && t.freshness_score < 0.2)) {
    freshness = 'Critical';
  }

  const sign = t.sign || {};
  const signCode = t.sign_code || t.signCode || sign.sign_code || sign.signCode || 'P.102';
  const signName = t.name_vi || t.nameVi || sign.name_vi || sign.nameVi || i18n.t('ops:tasks_i18n.default_sign_name');

  const lat = t.latitude ?? t.location?.lat;
  const lon = t.longitude ?? t.location?.lon;
  const location = lat && lon ? `${lat.toFixed(5)}, ${lon.toFixed(5)}` : i18n.t('ops:tasks_i18n.default_location');

  const origCrop = t.sign_crop_url || t.signCropUrl || sign.sign_crop_url || sign.image_url;
  const origImageUrl = origCrop ? resolveImageUrl(origCrop) : '';

  const rewardCredits = t.reward_credits ?? t.rewardCredits ?? t.bounty ?? 20;
  const submittedEvidenceCount = Array.isArray(t.evidences)
    ? t.evidences.length
    : t.status === 'EVALUATING' || t.status === 'EVIDENCE_SUBMITTED'
      ? 1
      : 0;

  const createdDate = t.created_at || t.createdAt;
  const lastVerifiedDate = formatTaskDateTime(createdDate);

  return {
    id: t.id,
    verifiedSignId: t.verified_sign_id || t.verifiedSignId,
    signCode,
    signName,
    location,
    latitude: lat,
    longitude: lon,
    trafficDirection: t.trafficDirection ?? (t as any).traffic_direction ?? null,
    cardinalDirection: t.cardinalDirection ?? (t as any).cardinal_direction ?? null,
    lastVerifiedDate,
    freshnessStatus: freshness,
    status: t.status,
    priority: t.priority,
    urgency: t.urgency,
    freshnessScore: t.freshness_score ?? t.freshnessScore,
    rewardCredits,
    submittedEvidenceCount,
    assignedSurveyor:
      t.assignedSurveyor ||
      t.surveyorName ||
      t.surveyor?.fullName ||
      t.evidences?.[0]?.surveyorName ||
      t.evidences?.[0]?.surveyor?.fullName ||
      t.evidences?.[0]?.surveyor_name ||
      undefined,
    origImageUrl,
    rawBackendItem: t,
  };
}
