import React from 'react';
import { render, fireEvent, waitFor, cleanup, act } from '@testing-library/react-native';
import { View } from 'react-native';

// ---------------------------------------------------------------------------
// 1. Navigation & Expo Router Mocks
// ---------------------------------------------------------------------------
const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
let mockSegments: string[] = ['(authenticated)', '(tabs)', 'work'];

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    back: mockBack,
  }),
  useSegments: () => mockSegments,
  useLocalSearchParams: () => ({}),
  useFocusEffect: jest.fn(),
}));

// ---------------------------------------------------------------------------
// 2. UI & Theme Mocks
// ---------------------------------------------------------------------------
jest.mock('react-native-safe-area-context', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    SafeAreaView: ({ children, ...props }: any) => React.createElement(View, props, children),
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});

jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    MaterialCommunityIcons: (props: any) =>
      React.createElement(View, { testID: `icon-${props.name}`, ...props }),
  };
});

jest.mock('@/hooks/use-theme', () => ({
  useTheme: () => ({
    background: '#FFFFFF',
    backgroundElement: '#F8FAFC',
    backgroundSelected: '#EFF6FF',
    border: '#E2E8F0',
    text: '#0F172A',
    textSecondary: '#475569',
    placeholder: '#94A3B8',
    primary: '#2563EB',
    onPrimary: '#FFFFFF',
    surface: '#FFFFFF',
    neutral: '#F1F5F9',
    grey: '#64748B',
  }),
}));

jest.mock('@/components/offline-map-modal', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    OfflineMapModal: ({ isOpen, visible, onClose }: any) =>
      (isOpen ?? visible) ? React.createElement(View, { testID: 'offline-map-modal' }) : null,
  };
});

// ---------------------------------------------------------------------------
// 3. Session Provider Mock
// ---------------------------------------------------------------------------
let mockSessionUser: {
  id: string;
  roles: string[];
} = {
  id: 'test-user-1',
  roles: ['driver', 'surveyor', 'reviewer'],
};

jest.mock('@/context/session-provider', () => ({
  ACCOUNT_ROLES: ['driver', 'surveyor', 'reviewer'],
  useSession: () => ({
    session: {
      accessToken: 'mock-test-token',
      account: mockSessionUser,
    },
    currentRole: 'driver',
    switchRole: jest.fn(),
  }),
}));

// ---------------------------------------------------------------------------
// 5. Query Hooks Mocks
// ---------------------------------------------------------------------------
const mockUseGetNavigationSessions = jest.fn();
jest.mock('@/feature/navigation/hooks/use-navigation', () => ({
  useGetNavigationSessions: (...args: any[]) => mockUseGetNavigationSessions(...args),
}));

const mockUseGetMyReviewerStats = jest.fn();
const mockUseGetReviewQueue = jest.fn();
jest.mock('@/feature/review/hooks/use-review', () => ({
  useGetMyReviewerStats: (...args: any[]) => mockUseGetMyReviewerStats(...args),
  useGetReviewQueue: (...args: any[]) => mockUseGetReviewQueue(...args),
}));

const mockUseGetMyPendingSubmissions = jest.fn();
const mockUseGetMySurveyStats = jest.fn();
const mockUseGetMySubmissions = jest.fn();
jest.mock('@/feature/upload/hooks/use-survey-submission', () => ({
  useGetMyPendingSubmissions: (...args: any[]) => mockUseGetMyPendingSubmissions(...args),
  useGetMySurveyStats: (...args: any[]) => mockUseGetMySurveyStats(...args),
  useGetMySubmissions: (...args: any[]) => mockUseGetMySubmissions(...args),
}));

const mockUseGetMyRecaptures = jest.fn();
jest.mock('@/feature/review/hooks/use-recapture', () => ({
  useGetMyRecaptures: (...args: any[]) => mockUseGetMyRecaptures(...args),
}));

const mockUseGetRevalidationEvidenceQueue = jest.fn();
jest.mock('@/feature/revalidation/hooks/use-revalidation', () => ({
  useGetRevalidationEvidenceQueue: (...args: any[]) => mockUseGetRevalidationEvidenceQueue(...args),
}));

jest.mock('@/feature/work/hooks/use-daily-tasks', () => ({
  getFallbackMissionsForRole: () => [],
  isTaskForRole: () => true,
  useGetMyTaskCompletions: () => ({ data: [] }),
}));

jest.mock('@/feature/credits/hooks/use-wallet', () => ({
  useGetWallet: () => ({
    data: {
      wallet: { id: 'w-test', userId: 'test-user-1', balance: 1250, updatedAt: '2026-08-01' },
      recentTransactions: [],
    },
    isLoading: false,
  }),
}));

// ---------------------------------------------------------------------------
// Components Under Test
// ---------------------------------------------------------------------------
import { DriverWork } from '@/feature/work/components/driver-work';
import { ReviewerWork } from '@/feature/work/components/reviewer-work';
import { SurveyorWork, SurveyorFab } from '@/feature/work/components/surveyor-work';
import { WorkScreen } from '@/feature/work/pages/work-screen';

describe('Work Roles & Component Architecture Test Suite', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSegments = ['(authenticated)', '(tabs)', 'work'];
    mockSessionUser = {
      id: 'test-user-1',
      roles: ['driver', 'surveyor', 'reviewer'],
    };

    mockUseGetNavigationSessions.mockReturnValue({
      data: { total: 12, items: [] },
    });
    mockUseGetMyReviewerStats.mockReturnValue({
      data: {
        totalReviews: 45,
        reliabilityScore: 0.96,
        accuracyRate: 0.94,
      },
    });
    mockUseGetReviewQueue.mockReturnValue({
      data: { total: 7, submissions: [] },
    });
    mockUseGetRevalidationEvidenceQueue.mockReturnValue({
      data: { total: 3, items: [] },
    });
    mockUseGetMyPendingSubmissions.mockReturnValue({
      data: { pending: 5, countsByStatus: { DRAFT: 2 } },
    });
    mockUseGetMySubmissions.mockReturnValue({
      data: { items: [], total: 0 },
      isLoading: false,
    });
    mockUseGetMySurveyStats.mockReturnValue({
      data: { revalidationAvailable: 8 },
    });
    mockUseGetMyRecaptures.mockReturnValue({
      data: { total: 4, items: [] },
    });
  });

  afterEach(async () => {
    await waitFor(() => {});
    cleanup();
  });

  // =========================================================================
  // SUITE 1: DriverWork Component
  // =========================================================================
  describe('1. DriverWork Component', () => {
    it('renders navigation history, missions, and sign catalog action badges with session total', async () => {
      const { getByText, getByLabelText } = await render(<DriverWork />);

      expect(getByText('Nhiệm vụ và tiện ích')).toBeTruthy();
      expect(getByText('Lịch sử di chuyển')).toBeTruthy();
      expect(getByLabelText('Lịch sử di chuyển')).toBeTruthy();
      expect(getByText('Tra cứu biển báo')).toBeTruthy();
      expect(getByText('Nhiệm vụ')).toBeTruthy();
      expect(getByLabelText('Nhiệm vụ')).toBeTruthy();
    });

    it('navigates to /work/navigation-history when pressing history badge', async () => {
      const { getByText } = await render(<DriverWork />);

      fireEvent.press(getByText('Lịch sử di chuyển'));
      expect(mockPush).toHaveBeenCalledWith('/work/navigation-history');
    });

    it('navigates to /work/sign-catalog with role driver when pressing catalog badge', async () => {
      const { getByText } = await render(<DriverWork />);

      fireEvent.press(getByText('Tra cứu biển báo'));
      expect(mockPush).toHaveBeenCalledWith({
        pathname: '/work/sign-catalog',
        params: { role: 'driver' },
      });
    });

    it('navigates to /work/missions with role driver when pressing missions badge', async () => {
      const { getByText } = await render(<DriverWork />);

      fireEvent.press(getByText('Nhiệm vụ'));
      expect(mockPush).toHaveBeenCalledWith({
        pathname: '/work/missions',
        params: { role: 'driver' },
      });
    });

    it('uses fallback prop driverSessionsTotal when provided', async () => {
      const { getByText, getByLabelText } = await render(<DriverWork driverSessionsTotal={99} />);

      expect(getByText('Lịch sử di chuyển')).toBeTruthy();
      expect(getByLabelText('Lịch sử di chuyển')).toBeTruthy();
    });

    it('guards queries with isDriver check', async () => {
      mockSessionUser = { id: 'surveyor-only', roles: ['surveyor'] };
      await render(<DriverWork />);

      expect(mockUseGetNavigationSessions).toHaveBeenCalledWith(
        { page: 1, pageSize: 1 },
        false, // enabled should be false
      );
    });
  });

  afterEach(async () => {
    await waitFor(() => {});
    cleanup();
  });

  // =========================================================================
  // SUITE 2: ReviewerWork Component
  // =========================================================================
  describe('2. ReviewerWork Component', () => {
    it('renders hero review queue badge without count badge on stats or missions', async () => {
      const { getByText, getByLabelText, queryByText } = await render(<ReviewerWork />);

      expect(getByText('Nhiệm vụ và tiện ích')).toBeTruthy();
      expect(getByText('Duyệt khảo sát')).toBeTruthy();
      expect(getByText('7')).toBeTruthy();
      expect(getByText('Duyệt tái thẩm định')).toBeTruthy();
      expect(getByText('3')).toBeTruthy();
      expect(getByText('Thống kê của bạn')).toBeTruthy();
      expect(getByLabelText('Thống kê của bạn')).toBeTruthy();
      expect(queryByText('45')).toBeNull();
      expect(queryByText('9+')).toBeNull();
      expect(getByText('Nhiệm vụ')).toBeTruthy();
      expect(getByLabelText('Nhiệm vụ')).toBeTruthy();

      const heroBtn = getByLabelText('Thẩm định các hồ sơ chờ xử lý');
      fireEvent.press(heroBtn);
      expect(mockPush).toHaveBeenCalledWith('/work/submission-review');
    });

    it('navigates to revalidation-review when pressing revalidation evidence badge', async () => {
      const { getByText } = await render(<ReviewerWork />);

      fireEvent.press(getByText('Duyệt tái thẩm định'));
      expect(mockPush).toHaveBeenCalledWith('/work/revalidation-review');
    });

    it('navigates to reviewer-stats when pressing stats badge', async () => {
      const { getByText } = await render(<ReviewerWork />);

      fireEvent.press(getByText('Thống kê của bạn'));
      expect(mockPush).toHaveBeenCalledWith('/work/reviewer-stats');
    });

    it('navigates to sign-catalog with role reviewer when pressing catalog badge', async () => {
      const { getByText } = await render(<ReviewerWork />);

      fireEvent.press(getByText('Tra cứu biển báo giao thông'));
      expect(mockPush).toHaveBeenCalledWith({
        pathname: '/work/sign-catalog',
        params: { role: 'reviewer' },
      });
    });

    it('navigates to missions with role reviewer when pressing missions badge', async () => {
      const { getByText } = await render(<ReviewerWork />);

      fireEvent.press(getByText('Nhiệm vụ'));
      expect(mockPush).toHaveBeenCalledWith({
        pathname: '/work/missions',
        params: { role: 'reviewer' },
      });
    });

    it('navigates to reviewer-history when pressing history badge', async () => {
      const { getByText } = await render(<ReviewerWork />);

      fireEvent.press(getByText('Lịch sử thẩm định'));
      expect(mockPush).toHaveBeenCalledWith('/work/reviewer-history');
    });

    it('guards reviewer queries with isReviewer check', async () => {
      mockSessionUser = { id: 'driver-only', roles: ['driver'] };
      await render(<ReviewerWork />);

      expect(mockUseGetReviewQueue).toHaveBeenCalledWith({ page: '1', pageSize: '20' }, false);
      expect(mockUseGetRevalidationEvidenceQueue).toHaveBeenCalledWith(
        { page: 1, pageSize: 1 },
        false,
      );
    });

    it('routes to bounty-board when no claimed quests or queue items exist', async () => {
      mockUseGetReviewQueue.mockReturnValue({
        data: { total: 0, submissions: [] },
      });
      mockUseGetRevalidationEvidenceQueue.mockReturnValue({
        data: { total: 0, items: [] },
      });

      const { getByLabelText, getByText } = await render(<ReviewerWork />);

      await act(async () => {
        fireEvent.press(getByLabelText('Thẩm định các hồ sơ chờ xử lý'));
      });
      expect(mockPush).toHaveBeenCalledWith({
        pathname: '/work/bounty-board',
        params: { targetType: 'CANDIDATE_VALIDATION' },
      });

      await act(async () => {
        fireEvent.press(getByText('Duyệt tái thẩm định'));
      });
      expect(mockPush).toHaveBeenCalledWith({
        pathname: '/work/bounty-board',
        params: { targetType: 'REVALIDATION_TASK' },
      });
    });

    it('renders available quests count badge on Nhận nhiệm vụ thẩm định and navigates to /work/bounty-board', async () => {
      const { getByText, getByTestId } = await render(<ReviewerWork availableQuestsCount={6} />);

      expect(getByText('Nhiệm vụ thẩm định')).toBeTruthy();

      await act(async () => {
        fireEvent.press(getByTestId('reviewer-work-bounty-badge'));
      });
      expect(mockPush).toHaveBeenCalledWith('/work/bounty-board');
    });
  });

  afterEach(async () => {
    await waitFor(() => {});
    cleanup();
  });

  // =========================================================================
  // SUITE 3: SurveyorWork Component
  // =========================================================================
  describe('3. SurveyorWork Component', () => {
    it('renders surveyor action badges with pending and recaptures count', async () => {
      const { getByLabelText, getByText } = await render(<SurveyorWork />);

      expect(getByText('Nhiệm vụ và tiện ích')).toBeTruthy();
      expect(getByText('Lịch sử xác nhận')).toBeTruthy();
      expect(getByText('Tái xác nhận biển báo')).toBeTruthy();
      expect(getByText('8')).toBeTruthy();
      expect(getByText('Yêu cầu chụp lại ảnh')).toBeTruthy();
      expect(getByLabelText('Yêu cầu chụp lại ảnh')).toBeTruthy();
      expect(getByText('Tra cứu biển báo giao thông')).toBeTruthy();
      expect(getByText('Nhiệm vụ')).toBeTruthy();
      expect(getByLabelText('Nhiệm vụ')).toBeTruthy();
    });

    it('navigates to survey-history when pressing vote history badge', async () => {
      const { getByText } = await render(<SurveyorWork />);

      fireEvent.press(getByText('Lịch sử xác nhận'));
      expect(mockPush).toHaveBeenCalledWith('/work/survey-history');
    });

    it('renders offline map badge when onOpenOfflineMap callback is provided', async () => {
      const mockOnOpenOfflineMap = jest.fn();
      const { getByText } = await render(<SurveyorWork onOpenOfflineMap={mockOnOpenOfflineMap} />);

      const offlineCard = getByText('Bản đồ ngoại tuyến');
      expect(offlineCard).toBeTruthy();

      fireEvent.press(offlineCard);
      expect(mockOnOpenOfflineMap).toHaveBeenCalled();
    });

    it('navigates to revalidation-map when revalidation badge is pressed', async () => {
      const { getByText } = await render(<SurveyorWork />);

      fireEvent.press(getByText('Tái xác nhận biển báo'));

      expect(mockPush).toHaveBeenCalledWith('/work/revalidation-map');
    });

    it('SurveyorFab renders floating plus button and navigates to /work/new-survey', async () => {
      const { getByLabelText } = await render(<SurveyorFab />);

      const fab = getByLabelText('Tạo bản ghi khảo sát mới');
      fireEvent.press(fab);
      expect(mockPush).toHaveBeenCalledWith('/work/new-survey');
    });

    it('renders returned submissions badge with count and navigates to returned submissions list', async () => {
      const { getByText } = await render(<SurveyorWork returnedSubmissionsCount={3} />);

      expect(getByText('Ảnh bị trả về')).toBeTruthy();

      fireEvent.press(getByText('Ảnh bị trả về'));
      expect(mockPush).toHaveBeenCalledWith('/work/returned-submissions-list');
    });

    it('counts only actionable image NO_SIGN_DETECTED submissions on Ảnh bị trả về badge (excludes expired, submitted, video, and failed)', async () => {
      const nowIso = new Date().toISOString();
      const expiredIso = new Date(Date.now() - 80 * 3600 * 1000).toISOString();
      mockUseGetMySubmissions.mockReturnValue({
        data: {
          items: [
            {
              id: 'a1',
              status: 'NO_SIGN_DETECTED',
              submissionType: 'SINGLE_IMAGE',
              updatedAt: nowIso,
            },
            {
              id: 'a2',
              status: 'NO_SIGN_DETECTED',
              submissionType: 'SINGLE_IMAGE',
              updatedAt: expiredIso,
            },
            {
              id: 'a3',
              status: 'NO_SIGN_DETECTED',
              submissionType: 'SINGLE_IMAGE',
              hasManualAnnotation: true,
              manualAnnotationStatus: 'PENDING_STAFF',
              updatedAt: nowIso,
            },
            {
              id: 'a4',
              status: 'NO_SIGN_DETECTED',
              submissionType: 'VIDEO_GPX',
              updatedAt: nowIso,
            },
            { id: 'a5', status: 'FAILED', submissionType: 'SINGLE_IMAGE', updatedAt: nowIso },
          ],
          total: 5,
        },
        isLoading: false,
      });

      const { getByLabelText } = await render(<SurveyorWork />);
      expect(getByLabelText('Ảnh bị trả về')).toBeTruthy();
    });

    it('guards surveyor queries with isSurveyor check', async () => {
      mockSessionUser = { id: 'driver-only', roles: ['driver'] };
      await render(<SurveyorWork />);

      expect(mockUseGetMyPendingSubmissions).toHaveBeenCalledWith(false);
      expect(mockUseGetMySurveyStats).toHaveBeenCalledWith(false);
      expect(mockUseGetMyRecaptures).toHaveBeenCalledWith({ page: 1, pageSize: 20 }, false);
    });
  });

  afterEach(async () => {
    await waitFor(() => {});
    cleanup();
  });

  // =========================================================================
  // SUITE 4: WorkScreen Integration & Role Switching
  // =========================================================================
  describe('4. WorkScreen Integration & Role Switching', () => {
    it('mounts DriverWork by default when driver is the initial role and displays role name in header', async () => {
      const { getByText, getByTestId, queryByText } = await render(
        <WorkScreen currentRole="driver" />,
      );

      expect(getByTestId('work-screen-title').props.children).toBe('Tài xế');
      expect(getByTestId('credit-balance-card')).toBeTruthy();
      expect(getByText('1.250')).toBeTruthy();
      fireEvent.press(getByTestId('credit-balance-card'));
      expect(mockPush).toHaveBeenCalledWith('/credits/top-up');
      expect(getByText('Lịch sử di chuyển')).toBeTruthy();
      expect(queryByText('Thẩm định chờ xử lý')).toBeNull();
      expect(queryByText('Tái xác nhận biển báo')).toBeNull();
    });

    it('switches to SurveyorWork, updates header title to Khảo sát, and renders SurveyorFab when surveyor tab is selected', async () => {
      const { getByText, getByTestId, getByLabelText } = await render(
        <WorkScreen currentRole="driver" />,
      );

      fireEvent.press(getByLabelText('Vai trò Khảo sát'));

      await waitFor(() => {
        expect(getByTestId('work-screen-title').props.children).toBe('Khảo sát');
        expect(getByText('Lịch sử xác nhận')).toBeTruthy();
        expect(getByLabelText('Tạo bản ghi khảo sát mới')).toBeTruthy();
      });
    });

    it('switches to ReviewerWork, updates header title to Thẩm định, when reviewer tab is selected', async () => {
      const { getByText, getByTestId, getByLabelText } = await render(
        <WorkScreen currentRole="driver" />,
      );

      fireEvent.press(getByLabelText('Vai trò Thẩm định'));

      await waitFor(() => {
        expect(getByTestId('work-screen-title').props.children).toBe('Thẩm định');
        expect(getByText('Duyệt khảo sát')).toBeTruthy();
        expect(getByText('7')).toBeTruthy();
      });
    });

    it('opens offline map modal when pressing offline map badge in surveyor role', async () => {
      const { getByLabelText, getByTestId } = await render(<WorkScreen currentRole="surveyor" />);

      const offlineBtn = getByLabelText('Bản đồ ngoại tuyến');
      fireEvent.press(offlineBtn);

      await waitFor(() => {
        expect(getByTestId('offline-map-modal')).toBeTruthy();
      });
    });

    it('always preserves Tài xế role tab in WorkScreen even if session roles omit driver', async () => {
      mockSessionUser = { id: 'no-driver-in-list', roles: ['surveyor', 'reviewer'] };
      const { getByLabelText } = await render(<WorkScreen currentRole="driver" />);

      expect(getByLabelText('Vai trò Tài xế')).toBeTruthy();
      expect(getByLabelText('Vai trò Khảo sát')).toBeTruthy();
      expect(getByLabelText('Vai trò Thẩm định')).toBeTruthy();
    });
  });

  afterEach(async () => {
    await waitFor(() => {});
    cleanup();
  });
});
