import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';

import {
  ReturnedSubmissionsListScreen,
} from '@/feature/work/pages/returned-submissions-list-screen';
import type { SurveySubmission } from '@/types/surveySubmissionType';

const mockBack = jest.fn();
const mockPush = jest.fn();
const mockReplace = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: mockBack,
    push: mockPush,
    replace: mockReplace,
  }),
}));

let mockSubmissionsData: { items: SurveySubmission[] } | undefined = undefined;
let mockIsLoading = false;
let mockIsRefetching = false;
const mockRefetch = jest.fn();

jest.mock('@/feature/upload/hooks/use-survey-submission', () => ({
  useGetMySubmissions: () => ({
    data: mockSubmissionsData,
    isLoading: mockIsLoading,
    isRefetching: mockIsRefetching,
    refetch: mockRefetch,
  }),
}));

describe('ReturnedSubmissionsListScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSubmissionsData = undefined;
    mockIsLoading = false;
    mockIsRefetching = false;
  });

  it('renders header, back button, guideline banner, and empty state when backend returns no items', async () => {
    mockSubmissionsData = { items: [] };

    const { getByText, getByLabelText, queryByText } = await render(<ReturnedSubmissionsListScreen />);

    expect(getByText('Ảnh bị trả về')).toBeTruthy();
    expect(getByLabelText('Quay lại công việc')).toBeTruthy();
    expect(getByText('Lọc theo ngày')).toBeTruthy();
    expect(getByText('0 hồ sơ cần cập nhật hoặc khoanh vùng lại')).toBeTruthy();
    expect(getByText('Không tìm thấy ảnh bị trả về')).toBeTruthy();
    expect(getByText('Hiện chưa có ảnh khảo sát nào bị trả về.')).toBeTruthy();
    expect(queryByText('Xem & Khoanh vùng')).toBeNull();

    // Test back button
    fireEvent.press(getByLabelText('Quay lại công việc'));
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/work',
      params: { currentRole: 'surveyor' },
    });
  });

  it('renders loading state when isLoading is true', async () => {
    mockIsLoading = true;

    const { getByText } = await render(<ReturnedSubmissionsListScreen />);
    expect(getByText('Đang tải danh sách ảnh bị trả về...')).toBeTruthy();
  });

  it('triggers refetch when pressing reload button', async () => {
    mockSubmissionsData = { items: [] };

    const { getByLabelText } = await render(<ReturnedSubmissionsListScreen />);
    fireEvent.press(getByLabelText('Làm mới danh sách'));
    expect(mockRefetch).toHaveBeenCalled();
  });

  it('renders real backend submissions when available and navigates with real ID', async () => {
    const realItem: SurveySubmission = {
      id: 'sub-real-fn-001',
      surveyorId: 'surveyor-123',
      submissionType: 'SINGLE_IMAGE',
      status: 'NO_SIGN_DETECTED',
      failureReason: 'Không phát hiện biển báo nào trong ảnh chụp',
      totalCandidatesExtracted: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    mockSubmissionsData = { items: [realItem] };

    const { getByText } = await render(<ReturnedSubmissionsListScreen />);

    expect(getByText('Không có biển báo')).toBeTruthy();
    expect(getByText('Không phát hiện biển báo nào trong ảnh chụp')).toBeTruthy();

    const actionBtn = getByText('Xem & Khoanh vùng');
    fireEvent.press(actionBtn);

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/work/returned-submission-item',
      params: { id: 'sub-real-fn-001' },
    });
  });

  it('displays submitted state and prevents re-submitting for already submitted items', async () => {
    const submittedItem: SurveySubmission = {
      id: 'sub-submitted-001',
      surveyorId: 'surveyor-123',
      submissionType: 'SINGLE_IMAGE',
      status: 'NO_SIGN_DETECTED',
      failureReason: null,
      totalCandidatesExtracted: 0,
      hasManualAnnotation: true,
      manualAnnotationStatus: 'PENDING_STAFF',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const approvedItem: SurveySubmission = {
      id: 'sub-approved-002',
      surveyorId: 'surveyor-123',
      submissionType: 'SINGLE_IMAGE',
      status: 'NO_SIGN_DETECTED',
      failureReason: null,
      totalCandidatesExtracted: 0,
      hasManualAnnotation: true,
      manualAnnotationStatus: 'APPROVED',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const rejectedItem: SurveySubmission = {
      id: 'sub-rejected-003',
      surveyorId: 'surveyor-123',
      submissionType: 'SINGLE_IMAGE',
      status: 'NO_SIGN_DETECTED',
      failureReason: null,
      totalCandidatesExtracted: 0,
      hasManualAnnotation: true,
      manualAnnotationStatus: 'REJECTED',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const confirmedNegativeItem: SurveySubmission = {
      id: 'sub-negative-004',
      surveyorId: 'surveyor-123',
      submissionType: 'SINGLE_IMAGE',
      status: 'NO_SIGN_DETECTED',
      failureReason: null,
      totalCandidatesExtracted: 0,
      hasManualAnnotation: false,
      manualAnnotationStatus: 'CONFIRMED_NEGATIVE',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    mockSubmissionsData = {
      items: [submittedItem, approvedItem, rejectedItem, confirmedNegativeItem],
    };

    const { getByTestId, queryByText } = await render(<ReturnedSubmissionsListScreen />);

    expect(queryByText('Xem & Khoanh vùng')).toBeNull();

    expect(getByTestId('returned-submission-submitted-badge-sub-submitted-001')).toBeTruthy();
    expect(getByTestId('returned-submission-submitted-btn-sub-submitted-001')).toBeTruthy();
    expect(getByTestId('returned-submission-submitted-badge-sub-approved-002')).toBeTruthy();
    expect(getByTestId('returned-submission-submitted-badge-sub-rejected-003')).toBeTruthy();
    expect(getByTestId('returned-submission-submitted-badge-sub-negative-004')).toBeTruthy();

    fireEvent.press(getByTestId('returned-submission-card-sub-submitted-001'));
    fireEvent.press(getByTestId('returned-submission-submitted-btn-sub-submitted-001'));
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('disables open action and shows expired state after 72h from return timestamp', async () => {
    const expiredItem: SurveySubmission = {
      id: 'sub-expired-001',
      surveyorId: 'surveyor-123',
      submissionType: 'SINGLE_IMAGE',
      status: 'NO_SIGN_DETECTED',
      failureReason: null,
      totalCandidatesExtracted: 0,
      createdAt: new Date(Date.now() - 80 * 3600 * 1000).toISOString(),
      updatedAt: new Date(Date.now() - 73 * 3600 * 1000).toISOString(),
    };
    const withinWindowItem: SurveySubmission = {
      id: 'sub-active-002',
      surveyorId: 'surveyor-123',
      submissionType: 'SINGLE_IMAGE',
      status: 'NO_SIGN_DETECTED',
      failureReason: null,
      totalCandidatesExtracted: 0,
      createdAt: new Date(Date.now() - 90 * 3600 * 1000).toISOString(),
      updatedAt: new Date(Date.now() - 71 * 3600 * 1000).toISOString(),
    };

    mockSubmissionsData = { items: [expiredItem, withinWindowItem] };

    const { getByTestId, getByText } = await render(<ReturnedSubmissionsListScreen />);

    expect(getByText('1 hồ sơ cần cập nhật hoặc khoanh vùng lại')).toBeTruthy();
    expect(getByTestId('returned-submission-expired-badge-sub-expired-001')).toBeTruthy();
    expect(getByTestId('returned-submission-expired-btn-sub-expired-001')).toBeTruthy();
    expect(getByText('Đã hết hạn (72h)')).toBeTruthy();

    fireEvent.press(getByTestId('returned-submission-card-sub-expired-001'));
    fireEvent.press(getByTestId('returned-submission-expired-btn-sub-expired-001'));
    expect(mockPush).not.toHaveBeenCalled();

    // Item returned 71h ago (< 72h) is still actionable
    fireEvent.press(getByText('Xem & Khoanh vùng'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/work/returned-submission-item',
      params: { id: 'sub-active-002' },
    });
  });

  it('filters out non-annotatable items (VIDEO_GPX and non-NO_SIGN_DETECTED statuses) and excludes submitted items from count', async () => {
    const nowIso = new Date().toISOString();
    const items: SurveySubmission[] = [
      {
        id: 'sub-img-active',
        surveyorId: 'surveyor-123',
        submissionType: 'SINGLE_IMAGE',
        status: 'NO_SIGN_DETECTED',
        failureReason: null,
        totalCandidatesExtracted: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'sub-img-submitted',
        surveyorId: 'surveyor-123',
        submissionType: 'SINGLE_IMAGE',
        status: 'NO_SIGN_DETECTED',
        failureReason: null,
        totalCandidatesExtracted: 0,
        hasManualAnnotation: true,
        manualAnnotationStatus: 'PENDING_STAFF',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'sub-video-nsd',
        surveyorId: 'surveyor-123',
        submissionType: 'VIDEO_GPX',
        status: 'NO_SIGN_DETECTED',
        failureReason: null,
        totalCandidatesExtracted: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'sub-img-failed',
        surveyorId: 'surveyor-123',
        submissionType: 'SINGLE_IMAGE',
        status: 'FAILED',
        failureReason: 'Lỗi xử lý',
        totalCandidatesExtracted: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ];
    mockSubmissionsData = { items };

    const { getByText, queryByTestId } = await render(<ReturnedSubmissionsListScreen />);

    expect(getByText('1 hồ sơ cần cập nhật hoặc khoanh vùng lại')).toBeTruthy();
    expect(queryByTestId('returned-submission-card-sub-img-active')).toBeTruthy();
    expect(queryByTestId('returned-submission-card-sub-img-submitted')).toBeTruthy();
    expect(queryByTestId('returned-submission-card-sub-video-nsd')).toBeNull();
    expect(queryByTestId('returned-submission-card-sub-img-failed')).toBeNull();
  });
});
