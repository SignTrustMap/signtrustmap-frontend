import type { SurveySubmission } from '@/types/surveySubmissionType';

export const RETURNED_SUBMISSION_EXPIRY_HOURS = 72;
const RETURNED_SUBMISSION_EXPIRY_MS = RETURNED_SUBMISSION_EXPIRY_HOURS * 3600 * 1000;

/** Returns the 72-hour expiration timestamp (ms) from when the submission was returned. */
export function getReturnedSubmissionExpiryTime(
  item?: Pick<SurveySubmission, 'updatedAt' | 'createdAt'>,
): number | null {
  if (!item) return null;
  const returnedAtRaw = item.updatedAt || item.createdAt;
  if (!returnedAtRaw) return null;
  const returnedAtMs = new Date(returnedAtRaw).getTime();
  if (Number.isNaN(returnedAtMs)) return null;
  return returnedAtMs + RETURNED_SUBMISSION_EXPIRY_MS;
}

/** Returns true when more than 72 hours have elapsed since the submission was returned. */
export function isReturnedSubmissionExpired(
  item?: Pick<SurveySubmission, 'updatedAt' | 'createdAt'>,
  nowMs: number = Date.now(),
): boolean {
  const expiryMs = getReturnedSubmissionExpiryTime(item);
  if (expiryMs === null) return false;
  return nowMs > expiryMs;
}

/** Returns true when the surveyor has already submitted manual feedback for this submission. */
export function isReturnedSubmissionSubmitted(
  item?: Pick<SurveySubmission, 'hasManualAnnotation' | 'manualAnnotationStatus'>,
): boolean {
  if (!item) return false;
  return Boolean(item.hasManualAnnotation) || Boolean(item.manualAnnotationStatus);
}

/**
 * Returns true when a submission is eligible for manual bounding-box annotation
 * (image submissions with NO_SIGN_DETECTED status; backend rejects non-NO_SIGN_DETECTED
 * and the annotation canvas does not support VIDEO_GPX).
 */
export function isReturnedSubmissionAnnotatable(
  item?: Pick<SurveySubmission, 'status' | 'submissionType'>,
): boolean {
  if (!item) return false;
  return item.status === 'NO_SIGN_DETECTED' && item.submissionType !== 'VIDEO_GPX';
}

/**
 * Returns true when a returned submission can currently be annotated and should be counted
 * in actionable badges (annotatable, not yet submitted, and within the 72-hour window).
 */
export function isReturnedSubmissionActionable(
  item?: Pick<
    SurveySubmission,
    | 'status'
    | 'submissionType'
    | 'hasManualAnnotation'
    | 'manualAnnotationStatus'
    | 'updatedAt'
    | 'createdAt'
  >,
  nowMs: number = Date.now(),
): boolean {
  return (
    isReturnedSubmissionAnnotatable(item) &&
    !isReturnedSubmissionSubmitted(item) &&
    !isReturnedSubmissionExpired(item, nowMs)
  );
}

/** Returns badge label, colors, and icon for a submitted returned submission. */
export function getSubmittedAnnotationBadge(
  item: Pick<SurveySubmission, 'hasManualAnnotation' | 'manualAnnotationStatus'>,
): {
  label: string;
  color: string;
  bg: string;
  icon: 'check-circle-outline' | 'close-circle-outline';
} {
  switch ((item.manualAnnotationStatus || '').toUpperCase()) {
    case 'APPROVED':
      return {
        label: 'Đã được duyệt',
        color: '#16A34A',
        bg: 'rgba(22, 163, 74, 0.12)',
        icon: 'check-circle-outline',
      };
    case 'REJECTED':
      return {
        label: 'Chú thích bị từ chối',
        color: '#DC2626',
        bg: 'rgba(220, 38, 38, 0.12)',
        icon: 'close-circle-outline',
      };
    case 'CONFIRMED_NEGATIVE':
      return {
        label: 'Đã xác nhận không có biển',
        color: '#64748B',
        bg: 'rgba(100, 116, 139, 0.12)',
        icon: 'check-circle-outline',
      };
    case 'PENDING_STAFF':
    default:
      return {
        label: 'Đã gửi duyệt',
        color: '#0284C7',
        bg: 'rgba(2, 132, 199, 0.12)',
        icon: 'check-circle-outline',
      };
  }
}
