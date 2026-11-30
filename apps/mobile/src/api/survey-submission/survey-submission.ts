import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import { API_PATHS } from '@/api/api';

import { apiBaseUrl, ApiError, apiRequest, jsonApiRequest } from '@/api/api-client';
import type {
  CompleteUploadResponse,
  CreateSubmissionDto,
  CreateSubmissionResponse,
  InitializeUploadDto,
  InitializeUploadResponse,
  ListMySubmissionsParams,
  ListMySubmissionsResponse,
  PendingSubmissionsResponse,
  SubmissionMediaItem,
  SubmissionStatusResponse,
  SubmitManualAnnotationDto,
  SubmitManualAnnotationResponse,
  SubmitSubmissionResponse,
  SurveyorStatsResponse,
  UploadChunkRequest,
  UploadChunkResponse,
  UploadSessionResponse,
  UpdateSubmissionDto,
  UpdateSubmissionResponse,
} from '@/types/surveySubmissionType';


export function isUuid(value?: string | null): boolean {
  if (!value) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export function createSurveySubmission(
  request: CreateSubmissionDto,
  accessToken: string,
  signal?: AbortSignal,
): Promise<CreateSubmissionResponse> {
  return jsonApiRequest<CreateSubmissionResponse>(
    API_PATHS.SUBMISSIONS, request, accessToken, signal,
  );
}

export function updateSurveySubmission(
  submissionId: string,
  request: UpdateSubmissionDto,
  accessToken: string,
  signal?: AbortSignal,
): Promise<UpdateSubmissionResponse> {
  if (!isUuid(submissionId)) {
    return Promise.resolve({
      id: submissionId,
      surveyorId: 'mock-surveyor',
      submissionType: 'SINGLE_IMAGE',
      status: 'PENDING_CORRECTION',
      note: request.note ?? '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } as unknown as UpdateSubmissionResponse);
  }
  return apiRequest<UpdateSubmissionResponse>(
    `${API_PATHS.SUBMISSIONS}/${encodeURIComponent(submissionId)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      signal,
    },
    accessToken,
  );
}

export function initializeSurveyUpload(
  submissionId: string,
  request: InitializeUploadDto,
  accessToken: string,
  signal?: AbortSignal,
): Promise<InitializeUploadResponse> {
  return jsonApiRequest<InitializeUploadResponse>(
    `${API_PATHS.SUBMISSIONS}/${encodeURIComponent(submissionId)}/uploads`, request, accessToken, signal,
  );
}

export async function uploadSurveyChunk(
  sessionId: string,
  request: UploadChunkRequest,
  accessToken: string,
  signal?: AbortSignal,
): Promise<UploadChunkResponse> {
  // On native platforms (Android & iOS), when uploading a file by local URI,
  // use FileSystem.uploadAsync instead of fetch(FormData).
  // Expo's fetch module throws "Unsupported FormDataPart implementation"
  // when given a plain { uri, name, type } object in FormData.
  if (Platform.OS !== 'web' && 'uri' in request.file) {
    const baseUrl = apiBaseUrl();
    const url = `${baseUrl}${API_PATHS.SUBMISSIONS}/uploads/${encodeURIComponent(sessionId)}/chunks`;
    console.log(`[SurveyUpload] Native uploadAsync -> POST ${url} (chunkIndex=${request.chunkIndex}, file=${request.file.uri})`);

    const result = await FileSystem.uploadAsync(url, request.file.uri, {
      fieldName: 'file',
      httpMethod: 'POST',
      uploadType: FileSystem.FileSystemUploadType.MULTIPART,
      mimeType: request.file.type || 'video/mp4',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      parameters: {
        chunkIndex: String(request.chunkIndex),
        ...(request.checksum !== undefined ? { checksum: request.checksum } : {}),
      },
    });

    let body: unknown;
    try {
      body = JSON.parse(result.body);
    } catch {
      body = result.body;
    }

    if (result.status >= 200 && result.status < 300) {
      console.log(`[SurveyUpload] Native uploadAsync <- [HTTP ${result.status}] OK`);
      return body as UploadChunkResponse;
    }

    console.error(`[SurveyUpload] Native uploadAsync FAILED [HTTP ${result.status}]:`, body);
    const message = typeof body === 'object' && body && 'message' in body
      ? (Array.isArray((body as any).message) ? (body as any).message.join(' ') : String((body as any).message))
      : `Tải phân đoạn lên thất bại với mã trạng thái ${result.status}`;
    throw new ApiError(message, result.status);
  }

  // Web or Blob-based upload (e.g. expo-blob instances)
  const form = new FormData();
  if ('uri' in request.file) {
    // React Native accepts URI file descriptors; DOM FormData types only list Blob.
    form.append('file', request.file as unknown as Blob);
  } else if (request.fileName !== undefined) {
    form.append('file', request.file, request.fileName);
  } else {
    form.append('file', request.file);
  }
  form.append('chunkIndex', String(request.chunkIndex));
  if (request.checksum !== undefined) form.append('checksum', request.checksum);

  // Let fetch supply the multipart boundary in Content-Type.
  return apiRequest<UploadChunkResponse>(
    `${API_PATHS.SUBMISSIONS}/uploads/${encodeURIComponent(sessionId)}/chunks`,
    { method: 'POST', body: form, signal },
    accessToken,
  );
}

export function completeSurveyUpload(
  sessionId: string,
  accessToken: string,
  signal?: AbortSignal,
): Promise<CompleteUploadResponse> {
  return apiRequest<CompleteUploadResponse>(
    `${API_PATHS.SUBMISSIONS}/uploads/${encodeURIComponent(sessionId)}/complete`,
    { method: 'POST', signal },
    accessToken,
  );
}

export function submitSurveySubmission(
  submissionId: string,
  accessToken: string,
  signal?: AbortSignal,
): Promise<SubmitSubmissionResponse> {
  if (!isUuid(submissionId)) {
    return Promise.resolve({
      submissionId,
      status: 'SUBMITTED',
      message: 'Hồ sơ đã được gửi lại thành công',
    } as SubmitSubmissionResponse);
  }
  return apiRequest<SubmitSubmissionResponse>(
    `${API_PATHS.SUBMISSIONS}/${encodeURIComponent(submissionId)}/submit`,
    { method: 'POST', signal },
    accessToken,
  );
}

export function submitManualAnnotation(
  submissionId: string,
  request: SubmitManualAnnotationDto,
  accessToken: string,
  signal?: AbortSignal,
): Promise<SubmitManualAnnotationResponse> {
  if (!isUuid(submissionId)) {
    return Promise.resolve({
      candidateId: `mock-candidate-${submissionId}`,
      caseId: null,
      status: 'SUBMITTED_FOR_STAFF_VERIFICATION',
      message: 'Manual annotation submitted successfully and queued for staff verification.',
    });
  }
  return jsonApiRequest<SubmitManualAnnotationResponse>(
    `${API_PATHS.SUBMISSIONS}/${encodeURIComponent(submissionId)}/manual-annotation`,
    request,
    accessToken,
    signal,
  );
}

export function getSubmissionMediaFiles(
  submissionId: string,
  accessToken: string,
  signal?: AbortSignal,
): Promise<SubmissionMediaItem[]> {
  if (!isUuid(submissionId)) {
    return Promise.resolve([]);
  }
  return apiRequest<SubmissionMediaItem[]>(
    `${API_PATHS.SUBMISSIONS}/${encodeURIComponent(submissionId)}/media-files`,
    { signal },
    accessToken,
  );
}

export function getMySubmissions(
  params: ListMySubmissionsParams,
  accessToken: string,
  signal?: AbortSignal,
): Promise<ListMySubmissionsResponse> {
  const query = new URLSearchParams({ page: params.page, pageSize: params.pageSize });
  return apiRequest<ListMySubmissionsResponse>(
    `${API_PATHS.SUBMISSIONS}/me?${query}`, { signal }, accessToken,
  );
}

export function getMyPendingSubmissions(
  accessToken: string,
  signal?: AbortSignal,
): Promise<PendingSubmissionsResponse> {
  return apiRequest<PendingSubmissionsResponse>(
    `${API_PATHS.SUBMISSIONS}/me/pending`, { signal }, accessToken,
  );
}

export function getMySurveyStats(
  accessToken: string,
  signal?: AbortSignal,
): Promise<SurveyorStatsResponse> {
  return apiRequest<SurveyorStatsResponse>(
    `${API_PATHS.SUBMISSIONS}/me/stats`, { signal }, accessToken,
  );
}

export function createMockSubmissionStatus(submissionId: string): SubmissionStatusResponse {
  return {
    submission: {
      id: submissionId,
      surveyorId: 'mock-surveyor',
      submissionType: 'SINGLE_IMAGE',
      status: 'PENDING_CORRECTION',
      failureReason: null,
      totalCandidatesExtracted: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    totalCandidates: 0,
    mediaFiles: [],
    sessions: [],
    history: [],
    candidates: [],
  };
}

export function getSurveySubmissionStatus(
  submissionId: string,
  accessToken: string,
  signal?: AbortSignal,
): Promise<SubmissionStatusResponse> {
  if (!isUuid(submissionId)) {
    return Promise.resolve(createMockSubmissionStatus(submissionId));
  }
  return apiRequest<SubmissionStatusResponse>(
    `${API_PATHS.SUBMISSIONS}/status/${encodeURIComponent(submissionId)}`,
    { signal },
    accessToken,
  );
}

export function getSurveyUploadSession(
  sessionId: string,
  accessToken: string,
  signal?: AbortSignal,
): Promise<UploadSessionResponse> {
  return apiRequest<UploadSessionResponse>(
    `${API_PATHS.SUBMISSIONS}/uploads/${encodeURIComponent(sessionId)}`, { signal }, accessToken,
  );
}
