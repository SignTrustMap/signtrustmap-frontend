import i18n from '@/i18n'
import {
  normalizeRecaptureRequestSummary,
  type MissingTypeReportItem,
} from '@/api/services/catalog.service'
import { resolveImageUrl } from '@/features/map/utils/signUrlHelpers'
import type { MissingSignTypeReport } from '@/data'

export const NEW_TYPES_RETURN_STORAGE_KEY = 'stm_ops_new_types_return'

export function mapBackendReportToMissingSign(r: MissingTypeReportItem | any): MissingSignTypeReport {
  let status: MissingSignTypeReport['status'] = 'Open'
  const rawStatus = String(r.status || r.rawStatus || 'PENDING').toUpperCase()
  if (rawStatus === 'APPROVED' || rawStatus === 'RESOLVED') status = 'Approved'
  else if (rawStatus === 'REJECTED' || rawStatus === 'DISMISSED') status = 'Rejected'
  else if (rawStatus === 'MERGED') status = 'Merged'
  else if (rawStatus === 'ESCALATED_ADMIN' || rawStatus === 'ESCALATED' || rawStatus === 'IN_REVIEW') status = 'Escalated'
  else if (rawStatus === 'INCOMPLETE' || rawStatus === 'NEEDS_INFO' || rawStatus === 'REQUEST_RECAPTURE') status = 'Incomplete'
  else status = 'Open'

  const candidate = r.candidate
  const rawCrop =
    candidate?.signCropUrl ||
    candidate?.sign_crop_url ||
    r.cropImageUrl ||
    r.crop_image_url ||
    r.signCropUrl ||
    r.sign_crop_url ||
    r.sampleImageUrl ||
    r.sample_image_url ||
    null

  const sampleImageUrl = resolveImageUrl(rawCrop) || ''
  const bestFrameUrl =
    resolveImageUrl(candidate?.bestFrameUrl || candidate?.best_frame_url || r.bestFrameUrl || r.best_frame_url) ||
    undefined
  const cropImageUrl = resolveImageUrl(rawCrop) || undefined

  const lat =
    candidate?.latitude ??
    candidate?.lat ??
    r.latitude ??
    r.lat ??
    10.7769
  const lng =
    candidate?.longitude ??
    candidate?.lng ??
    r.longitude ??
    r.lng ??
    106.7009

  const proposedCatId =
    r.proposedCategoryId ??
    r.proposed_category_id ??
    r.categoryId ??
    r.category_id ??
    null

  const category = proposedCatId
    ? `cat_${proposedCatId}`
    : r.category
      ? String(r.category)
      : 'prohibitory'

  const reporterId = r.reporterId || r.reporter_id || r.userId || r.user_id || undefined
  const reportedBy =
    r.reporter?.fullName ||
    r.reporter?.email ||
    r.reportedBy ||
    r.reported_by ||
    r.submittedBy ||
    r.submitted_by ||
    r.user?.name ||
    r.userName ||
    (reporterId ? i18n.t('ops:catalog_pages.reviewer_with_id', { id: reporterId.slice(0, 8) }) : i18n.t('ops:catalog_pages.reviewer_default'))

  const createdAt = r.createdAt || r.created_at || '2026-10-01'

  const aiConf =
    typeof candidate?.confidenceScore === 'number'
      ? candidate.confidenceScore
      : typeof candidate?.confidence_score === 'number'
        ? candidate.confidence_score
        : typeof r.aiConfidence === 'number'
          ? r.aiConfidence
          : typeof r.confidenceScore === 'number'
            ? r.confidenceScore
            : typeof r.confidence === 'number'
              ? r.confidence
              : undefined

  const roadAddress =
    r.roadAddress ||
    r.road_address ||
    r.address ||
    r.location ||
    candidate?.location ||
    candidate?.displayLocation ||
    (lat != null && lng != null ? `${Number(lat).toFixed(5)}°, ${Number(lng).toFixed(5)}°` : i18n.t('ops:catalog_pages.default_location'))

  return {
    id: String(r.id),
    tempLabel:
      r.proposedName ||
      r.proposed_name ||
      r.suggestedNameVi ||
      r.suggested_name_vi ||
      r.suggestedCode ||
      r.suggested_code ||
      r.tempLabel ||
      i18n.t('ops:catalog_pages.default_proposed_sign_label'),
    category,
    reportedBy,
    reporterId,
    reportedAt: createdAt,
    createdAt,
    updatedAt: r.updatedAt || r.updated_at,
    resolvedAt: r.resolvedAt || r.resolved_at,
    reviewedBy: r.reviewedBy || r.reviewed_by,
    lat: Number(lat),
    lng: Number(lng),
    roadAddress,
    aiConfidence: aiConf != null ? (aiConf <= 1 ? Math.round(aiConf * 1000) / 10 : aiConf) : undefined,
    status,
    rawStatus: rawStatus as any,
    sampleImageUrl,
    bestFrameUrl,
    cropImageUrl,
    reporterNote:
      r.description ||
      r.reporterNote ||
      r.reporter_note ||
      r.note ||
      i18n.t('ops:catalog_pages.default_reporter_note'),
    similarCatalogEntries: Array.isArray(r.similarCatalogEntries)
      ? r.similarCatalogEntries
      : Array.isArray(r.similar_catalog_entries)
        ? r.similar_catalog_entries
        : ['P.102', 'P.103a'],
    clipPrompt:
      r.suggestedNameEn ||
      r.suggested_name_en ||
      r.proposedName ||
      r.proposed_name ||
      i18n.t('ops:catalog_pages.default_clip_prompt'),
    candidateId: r.candidateId || r.candidate_id || (candidate?.id ? String(candidate.id) : null),
    proposedCategoryId: proposedCatId,
    suggestedShape:
      r.suggestedShape ||
      r.suggested_shape ||
      r.shape ||
      candidate?.shape ||
      candidate?.predictedSignType?.shape ||
      null,
    suggestedColorScheme:
      r.suggestedColorScheme ||
      r.suggested_color_scheme ||
      r.colorScheme ||
      r.color_scheme ||
      r.color ||
      candidate?.colorScheme ||
      candidate?.color_scheme ||
      candidate?.predictedSignType?.colorScheme ||
      candidate?.predictedSignType?.color ||
      null,
    mergedIntoSignTypeId: r.mergedIntoSignTypeId || r.merged_into_sign_type_id || null,
    staffNotes: r.staffNotes || r.staff_notes || null,
    reporter: r.reporter || null,
    reviewer: r.reviewer || null,
    recaptureRequest: normalizeRecaptureRequestSummary(
      r.recaptureRequest ||
      (r.assignedSurveyor || r.surveyorId || r.surveyor_id
        ? {
            surveyorId: r.surveyorId || r.surveyor_id || r.assignedSurveyor?.id,
            assignedSurveyor: r.assignedSurveyor,
          }
        : null)
    ),
  }
}

export function removeAccents(str?: string | null): string {
  if (!str) return ''
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim()
}
