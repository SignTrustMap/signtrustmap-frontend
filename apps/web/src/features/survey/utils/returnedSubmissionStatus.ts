import type { SurveySubmission } from '@shared/types'

export const RETURNED_SUBMISSION_EXPIRY_HOURS = 72
const RETURNED_SUBMISSION_EXPIRY_MS = RETURNED_SUBMISSION_EXPIRY_HOURS * 3600 * 1000

export function getReturnedSubmissionExpiryTime(
  item?: Pick<SurveySubmission, 'updatedAt' | 'createdAt'>
): number | null {
  if (!item) return null
  const returnedAtRaw = item.updatedAt || item.createdAt
  if (!returnedAtRaw) return null
  const returnedAtMs = new Date(returnedAtRaw).getTime()
  if (Number.isNaN(returnedAtMs)) return null
  return returnedAtMs + RETURNED_SUBMISSION_EXPIRY_MS
}

export function isReturnedSubmissionExpired(
  item?: Pick<SurveySubmission, 'updatedAt' | 'createdAt'>,
  nowMs: number = Date.now()
): boolean {
  const expiryMs = getReturnedSubmissionExpiryTime(item)
  if (expiryMs === null) return false
  return nowMs > expiryMs
}

export function isReturnedSubmissionSubmitted(
  item?: { hasManualAnnotation?: boolean; manualAnnotationStatus?: string | null }
): boolean {
  if (!item) return false
  return Boolean(item.hasManualAnnotation) || Boolean(item.manualAnnotationStatus)
}

export function isReturnedSubmissionAnnotatable(
  item?: Pick<SurveySubmission, 'status' | 'submissionType'>
): boolean {
  if (!item) return false
  return item.status === 'NO_SIGN_DETECTED' && item.submissionType !== 'VIDEO_GPX'
}

export function isReturnedSubmissionActionable(
  item?: SurveySubmission & { hasManualAnnotation?: boolean; manualAnnotationStatus?: string | null },
  nowMs: number = Date.now()
): boolean {
  return (
    isReturnedSubmissionAnnotatable(item) &&
    !isReturnedSubmissionSubmitted(item) &&
    !isReturnedSubmissionExpired(item, nowMs)
  )
}
