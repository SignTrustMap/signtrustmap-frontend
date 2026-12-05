import React from 'react';
import { render, fireEvent, act, cleanup } from '@testing-library/react-native';
import { RevalidationReviewScreen } from '@/feature/revalidation/pages/revalidation-review-screen';
import * as workflowContext from '@/feature/revalidation/context/revalidation-workflow-provider';
import { useLocalSearchParams, useRouter } from 'expo-router';

// Mocks
jest.mock('expo-router', () => ({
  useRouter: jest.fn(),
  useLocalSearchParams: jest.fn(() => ({})),
}));

jest.mock('@expo/vector-icons', () => ({
  MaterialCommunityIcons: 'MaterialCommunityIcons',
}));

jest.mock('expo-image', () => {
  const ReactActual = require('react');
  return {
    Image: (props: any) => ReactActual.createElement('Image', props),
  };
});

jest.mock('expo-symbols', () => ({
  SymbolView: 'SymbolView',
}));

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children, ...props }: any) => {
    const R = require('react');
    return R.createElement('SafeAreaView', props, children);
  },
  useSafeAreaInsets: () => ({ top: 0, left: 0, right: 0, bottom: 0 }),
}));

jest.mock('@/feature/review/hooks/use-review', () => ({
  useGetCatalog: () => ({ data: { categories: [], signs: [] }, isLoading: false }),
}));

jest.mock('@tanstack/react-query', () => {
  const actual = jest.requireActual('@tanstack/react-query');
  return {
    ...actual,
    useQueryClient: () => ({
      invalidateQueries: jest.fn(),
    }),
    useQuery: jest.fn(() => ({
      data: { categories: [], signs: [] },
      isLoading: false,
    })),
    useMutation: jest.fn(() => ({
      mutate: jest.fn(),
      mutateAsync: jest.fn().mockResolvedValue({}),
      isPending: false,
    })),
  };
});

jest.mock('@/context/session-provider', () => ({
  useSession: () => ({
    session: {
      accessToken: 'test-token',
      account: { id: 'reviewer-1', displayName: 'Reviewer Test', roles: ['reviewer'] },
    },
  }),
}));

jest.mock('@/hooks/use-theme', () => ({
  useTheme: () => ({
    background: '#FFFFFF',
    surface: '#F8FAFC',
    backgroundElement: '#F1F5F9',
    backgroundSelected: '#E0F2FE',
    text: '#0F172A',
    textSecondary: '#64748B',
    border: '#E2E8F0',
    placeholder: '#94A3B8',
    primary: '#0671EB',
    colors: {
      background: '#FFFFFF',
      surface: '#F8FAFC',
      text: '#0F172A',
      textSecondary: '#64748B',
      border: '#E2E8F0',
      primary: '#0671EB',
    },
  }),
}));

jest.mock('@/feature/revalidation/context/revalidation-workflow-provider', () => ({
  useRevalidationWorkflow: jest.fn(),
}));

jest.mock('@/feature/credits/hooks/use-wallet', () => ({
  useInvalidateWalletAndStats: () => jest.fn(),
}));

const mockNavigateToSign = jest.fn();
jest.mock('@/feature/review/hooks/use-reviewer-sign-navigation', () => ({
  useReviewerSignNavigation: () => ({
    navigateToSign: mockNavigateToSign,
    isNavigatingToSign: false,
  }),
}));

describe('RevalidationReviewScreen', () => {
  const mockRouter = {
    back: jest.fn(),
    push: jest.fn(),
    replace: jest.fn(),
  };

  const mockEvidenceItem = {
    evidenceId: 'ev-101',
    taskId: 'task-1',
    evidence: {
      id: 'ev-101',
      evidenceType: 'STILL_ACTIVE',
      mediaUrl: 'https://cdn.signmap.site/crops/p102.jpg',
      distanceMeters: 12,
      submittedAt: '2026-11-07T08:00:00Z',
    },
    verifiedSign: {
      id: 'sign-1',
      signCode: 'P.102',
      nameVi: 'Cấm đi ngược chiều',
      nameEn: 'No Entry',
      signCropUrl: 'https://cdn.signmap.site/crops/orig.jpg',
      lastVerifiedAt: '2026-10-01T00:00:00Z',
    },
    currentVoteCount: 3,
    rewardCredits: 10,
  };

  const createMockWorkflow = (overrides?: any) => ({
    queueItems: [mockEvidenceItem],
    reviewHistory: [],
    currentItem: mockEvidenceItem,
    nextItem: undefined,
    totalCount: 5,
    reviewPosition: 1,
    progressPercent: 20,
    counts: {
      STILL_ACTIVE: 0,
      REMOVED: 0,
      CHANGED: 0,
      UNCLEAR: 0,
      INVALID: 0,
    },
    handleVote: jest.fn().mockResolvedValue(true),
    handleSkip: jest.fn().mockReturnValue(true),
    finishReviews: jest.fn().mockReturnValue(1),
    refetchQueue: jest.fn(),
    resetWorkflow: jest.fn(),
    isLoading: false,
    ...overrides,
  });

  beforeEach(() => {
    jest.clearAllMocks();
    (useRouter as jest.Mock).mockReturnValue(mockRouter);
    (useLocalSearchParams as jest.Mock).mockReturnValue({});
    (workflowContext.useRevalidationWorkflow as jest.Mock).mockReturnValue(createMockWorkflow());
  });

  afterEach(async () => {
    cleanup();
  });

  it('renders loading skeleton with a back button when workflow is loading with empty queue', async () => {
    (workflowContext.useRevalidationWorkflow as jest.Mock).mockReturnValue(
      createMockWorkflow({ isLoading: true, queueItems: [], currentItem: undefined }),
    );

    const { getByLabelText } = await render(<RevalidationReviewScreen />);

    expect(getByLabelText('Đang tải các lượt tái thẩm định')).toBeTruthy();
    const backBtn = getByLabelText('Quay lại');
    expect(backBtn).toBeTruthy();

    await act(async () => {
      fireEvent.press(backBtn);
    });

    expect(mockRouter.replace).toHaveBeenCalledWith({
      pathname: '/work',
      params: { currentRole: 'reviewer' },
    });
  });

  it('renders empty queue state when there are no items and no review history', async () => {
    (workflowContext.useRevalidationWorkflow as jest.Mock).mockReturnValue(
      createMockWorkflow({ queueItems: [], currentItem: undefined, reviewHistory: [] }),
    );

    const { getByText } = await render(<RevalidationReviewScreen />);

    expect(getByText('Chưa có nhiệm vụ tái thẩm định')).toBeTruthy();
    expect(getByText('Bạn chỉ có thể duyệt minh chứng của các nhiệm vụ đã nhận từ bảng nhiệm vụ.')).toBeTruthy();

    const returnBtn = getByText('Quay lại công việc');
    await act(async () => {
      fireEvent.press(returnBtn);
    });

    expect(mockRouter.replace).toHaveBeenCalledWith({
      pathname: '/work',
      params: { currentRole: 'reviewer' },
    });
  });

  it('renders active evidence item details with sign name, comparison telemetry, and reward credits', async () => {
    const { getByText } = await render(<RevalidationReviewScreen />);

    expect(getByText('Cấm đi ngược chiều')).toBeTruthy();
    expect(getByText('P.102')).toBeTruthy();
    expect(getByText('Báo cáo thực địa:')).toBeTruthy();
    expect(getByText('Biển báo vẫn còn hoạt động')).toBeTruthy();
  });

  it('triggers handleAgree when pressing Agree button', async () => {
    const mockWorkflow = createMockWorkflow();
    (workflowContext.useRevalidationWorkflow as jest.Mock).mockReturnValue(mockWorkflow);

    const { getByLabelText } = await render(<RevalidationReviewScreen />);

    const agreeBtn = getByLabelText('Đồng ý với kết luận của điều tra viên');
    await act(async () => {
      fireEvent.press(agreeBtn);
    });

    expect(mockWorkflow.handleVote).toHaveBeenCalledWith('STILL_ACTIVE', undefined, undefined, 'AGREE');
  });

  it('triggers handleSkip when pressing Skip button', async () => {
    const mockWorkflow = createMockWorkflow();
    (workflowContext.useRevalidationWorkflow as jest.Mock).mockReturnValue(mockWorkflow);

    const { getByLabelText } = await render(<RevalidationReviewScreen />);

    const skipBtn = getByLabelText('Bỏ qua minh chứng này');
    await act(async () => {
      fireEvent.press(skipBtn);
    });

    expect(mockWorkflow.handleSkip).toHaveBeenCalled();
  });

  it('opens decline modal when pressing Decline button and confirms vote', async () => {
    const mockWorkflow = createMockWorkflow();
    (workflowContext.useRevalidationWorkflow as jest.Mock).mockReturnValue(mockWorkflow);

    const { getByLabelText, getByText } = await render(<RevalidationReviewScreen />);

    const declineBtn = getByLabelText('Từ chối kết luận của điều tra viên');
    await act(async () => {
      fireEvent.press(declineBtn);
    });

    expect(getByText('Xác nhận từ chối')).toBeTruthy();

    const confirmBtn = getByText('Xác nhận từ chối');
    await act(async () => {
      fireEvent.press(confirmBtn);
    });

    expect(mockWorkflow.handleVote).toHaveBeenCalledWith('STILL_ACTIVE', undefined, undefined, 'DECLINE');
  });

  it('renders summary review screen when review history is present', async () => {
    const mockHistory = [
      {
        action: 'STILL_ACTIVE' as const,
        item: mockEvidenceItem,
        userVerdict: 'AGREE' as const,
      },
    ];

    (workflowContext.useRevalidationWorkflow as jest.Mock).mockReturnValue(
      createMockWorkflow({
        currentItem: undefined,
        queueItems: [],
        reviewHistory: mockHistory,
        counts: { STILL_ACTIVE: 1, REMOVED: 0, CHANGED: 0, UNCLEAR: 0, INVALID: 0 },
      }),
    );

    const { getByText } = await render(<RevalidationReviewScreen />);

    expect(getByText('Đã đánh giá tất cả minh chứng')).toBeTruthy();
    expect(
      getByText('Bạn đã xem xét tất cả các minh chứng tái thẩm định thực địa trong hàng đợi.'),
    ).toBeTruthy();

    const returnBtn = getByText('Quay lại công việc');
    await act(async () => {
      fireEvent.press(returnBtn);
    });

    expect(mockRouter.replace).toHaveBeenCalledWith({
      pathname: '/work',
      params: { currentRole: 'reviewer' },
    });
  });

  it('displays voted result card during recheck, hiding 4 voting buttons until "Sửa kết quả" is pressed', async () => {
    const mockCancelEvidenceCheck = jest.fn();
    const mockWorkflow = createMockWorkflow({
      isCheckingEvidence: true,
      recheckingPreviousReview: {
        action: 'STILL_ACTIVE',
        item: mockEvidenceItem,
        userVerdict: 'AGREE',
      },
      cancelEvidenceCheck: mockCancelEvidenceCheck,
    });
    (workflowContext.useRevalidationWorkflow as jest.Mock).mockReturnValue(mockWorkflow);

    const { getByText, getAllByText, queryByLabelText, getByLabelText, getByTestId } = await render(
      <RevalidationReviewScreen />,
    );

    // Verify voted result card is shown
    expect(getByText('Kết quả đã đánh giá')).toBeTruthy();
    expect(getAllByText('ĐÃ XÁC NHẬN HOẠT ĐỘNG').length).toBeGreaterThanOrEqual(1);

    // 4 voting buttons are hidden
    expect(queryByLabelText('Đồng ý với kết luận của điều tra viên')).toBeNull();
    expect(queryByLabelText('Từ chối kết luận của điều tra viên')).toBeNull();
    expect(queryByLabelText('Bỏ qua minh chứng này')).toBeNull();
    expect(queryByLabelText('Báo cáo minh chứng này')).toBeNull();

    // Verify "Sửa kết quả" button is present
    const fixResultBtn = getByTestId('reval-fix-result-button');
    expect(fixResultBtn).toBeTruthy();

    // Press "Sửa kết quả"
    await act(async () => {
      fireEvent.press(fixResultBtn);
    });

    // Now 4 voting buttons appear
    expect(getByLabelText('Đồng ý với kết luận của điều tra viên')).toBeTruthy();
    expect(getByLabelText('Từ chối kết luận của điều tra viên')).toBeTruthy();
    expect(getByLabelText('Bỏ qua minh chứng này')).toBeTruthy();
    expect(getByLabelText('Báo cáo minh chứng này')).toBeTruthy();
    expect(getByText('Chọn kết quả mới bên dưới')).toBeTruthy();
  });

  it('displays voted result card for a SKIPPED evidence during recheck, and keeping it restores workflow', async () => {
    const mockKeepCurrentEvidenceAndNext = jest.fn().mockReturnValue(true);
    const mockCancelEvidenceCheck = jest.fn();
    const mockWorkflow = createMockWorkflow({
      isCheckingEvidence: true,
      recheckingPreviousReview: {
        action: 'UNCLEAR',
        item: mockEvidenceItem,
        userVerdict: 'SKIP',
      },
      cancelEvidenceCheck: mockCancelEvidenceCheck,
      keepCurrentEvidenceAndNext: mockKeepCurrentEvidenceAndNext,
    });
    (workflowContext.useRevalidationWorkflow as jest.Mock).mockReturnValue(mockWorkflow);

    const { getByText, getAllByText, queryByLabelText, getByTestId } = await render(
      <RevalidationReviewScreen />,
    );

    // Verify "ĐÃ BỎ QUA" is shown
    expect(getByText('Kết quả đã đánh giá')).toBeTruthy();
    expect(getAllByText('ĐÃ BỎ QUA').length).toBeGreaterThanOrEqual(1);

    // 4 voting buttons are hidden
    expect(queryByLabelText('Đồng ý với kết luận của điều tra viên')).toBeNull();

    // Verify "Giữ nguyên" button calls keepCurrentEvidenceAndNext
    const keepBtn = getByTestId('reval-keep-result-button');
    await act(async () => {
      fireEvent.press(keepBtn);
    });

    expect(mockKeepCurrentEvidenceAndNext).toHaveBeenCalled();
  });

  it('keeps current evidence and advances to next when more recheck items exist', async () => {
    const mockKeepCurrentEvidenceAndNext = jest.fn().mockReturnValue(false);
    const mockWorkflow = createMockWorkflow({
      isCheckingEvidence: true,
      recheckingPreviousReview: {
        action: 'STILL_ACTIVE',
        item: mockEvidenceItem,
        userVerdict: 'AGREE',
      },
      keepCurrentEvidenceAndNext: mockKeepCurrentEvidenceAndNext,
    });
    (workflowContext.useRevalidationWorkflow as jest.Mock).mockReturnValue(mockWorkflow);

    const { getByTestId } = await render(<RevalidationReviewScreen />);

    const keepBtn = getByTestId('reval-keep-result-button');
    await act(async () => {
      fireEvent.press(keepBtn);
    });

    expect(mockKeepCurrentEvidenceAndNext).toHaveBeenCalled();
  });

  it('navigates to sign location on map when location button is pressed', async () => {
    const mockWorkflow = createMockWorkflow({
      reviewHistory: [
        {
          action: 'STILL_ACTIVE',
          item: mockEvidenceItem,
          userVerdict: 'AGREE',
        },
      ],
    });
    (workflowContext.useRevalidationWorkflow as jest.Mock).mockReturnValue(mockWorkflow);

    const { getByTestId } = await render(<RevalidationReviewScreen />);

    const locationBtn = getByTestId('reval-move-to-sign-location-button');
    await act(async () => {
      fireEvent.press(locationBtn);
    });

    expect(mockNavigateToSign).toHaveBeenCalled();
  });

  it('opens report modal when pressing Report button and submits report', async () => {
    const mockWorkflow = createMockWorkflow();
    (workflowContext.useRevalidationWorkflow as jest.Mock).mockReturnValue(mockWorkflow);

    const { getByLabelText, getByText } = await render(<RevalidationReviewScreen />);

    const reportBtn = getByLabelText('Báo cáo minh chứng này');
    await act(async () => {
      fireEvent.press(reportBtn);
    });

    expect(getByText('Báo cáo sự cố minh chứng')).toBeTruthy();

    const sendReportBtn = getByText('Gửi báo cáo');
    await act(async () => {
      fireEvent.press(sendReportBtn);
    });

    expect(mockWorkflow.handleVote).toHaveBeenCalledWith('UNCLEAR', expect.any(String), undefined, 'REPORT');
  });

  it('declines with CHANGED action in decline modal', async () => {
    const mockWorkflow = createMockWorkflow();
    (workflowContext.useRevalidationWorkflow as jest.Mock).mockReturnValue(mockWorkflow);

    const { getByLabelText, getByText } = await render(<RevalidationReviewScreen />);

    const declineBtn = getByLabelText('Từ chối kết luận của điều tra viên');
    await act(async () => {
      fireEvent.press(declineBtn);
    });

    const changedRadio = getByText('Biển báo đã thay đổi');
    await act(async () => {
      fireEvent.press(changedRadio);
    });

    const confirmBtn = getByText('Xác nhận từ chối');
    await act(async () => {
      fireEvent.press(confirmBtn);
    });

    expect(mockWorkflow.handleVote).toHaveBeenCalledWith('CHANGED', undefined, undefined, 'DECLINE');
  });

  it('navigates to work dashboard when pressing "Quay lại công việc" from summary screen', async () => {
    const mockHistory = [
      {
        action: 'STILL_ACTIVE' as const,
        item: mockEvidenceItem,
        userVerdict: 'AGREE' as const,
      },
    ];

    (workflowContext.useRevalidationWorkflow as jest.Mock).mockReturnValue(
      createMockWorkflow({
        currentItem: undefined,
        queueItems: [],
        reviewHistory: mockHistory,
        counts: { STILL_ACTIVE: 1, REMOVED: 0, CHANGED: 0, UNCLEAR: 0, INVALID: 0 },
      }),
    );

    const { getByText } = await render(<RevalidationReviewScreen />);

    const backToWorkBtn = getByText('Quay lại công việc');
    await act(async () => {
      fireEvent.press(backToWorkBtn);
    });

    expect(mockRouter.replace).toHaveBeenCalled();
  });

  it('triggers navigateToSign when pressing "Vị trí biển báo" button', async () => {
    const { getByTestId } = await render(<RevalidationReviewScreen />);

    const moveBtn = getByTestId('reval-move-to-sign-location-button');
    await act(async () => {
      fireEvent.press(moveBtn);
    });

    expect(mockNavigateToSign).toHaveBeenCalledWith(
      expect.objectContaining({
        title: expect.any(String),
      }),
    );
  });

  it('declines with REMOVED action in decline modal', async () => {
    const mockWorkflow = createMockWorkflow();
    (workflowContext.useRevalidationWorkflow as jest.Mock).mockReturnValue(mockWorkflow);

    const { getByLabelText, getByText } = await render(<RevalidationReviewScreen />);

    const declineBtn = getByLabelText('Từ chối kết luận của điều tra viên');
    await act(async () => {
      fireEvent.press(declineBtn);
    });

    const removedRadio = getByText('Biển báo đã bị gỡ bỏ');
    await act(async () => {
      fireEvent.press(removedRadio);
    });

    const confirmBtn = getByText('Xác nhận từ chối');
    await act(async () => {
      fireEvent.press(confirmBtn);
    });

    expect(mockWorkflow.handleVote).toHaveBeenCalledWith('REMOVED', undefined, undefined, 'DECLINE');
  });

  it('opens and closes swipe gesture help modal', async () => {
    const { getByText, queryByText, getByLabelText } = await render(<RevalidationReviewScreen />);

    expect(queryByText('Hướng dẫn quẹt thẻ')).toBeNull();

    // Open help modal
    const helpBtn = getByLabelText('Hướng dẫn thao tác quẹt');
    await act(async () => {
      fireEvent.press(helpBtn);
    });

    expect(getByText('Hướng dẫn quẹt thẻ')).toBeTruthy();
    expect(getByText('Quẹt sang PHẢI: Đồng ý')).toBeTruthy();

    // Close help modal
    const closeBtn = getByText('Đã hiểu');
    await act(async () => {
      fireEvent.press(closeBtn);
    });

    expect(queryByText('Hướng dẫn quẹt thẻ')).toBeNull();
  });

  it('jumps to claimed taskId when queue loads and passes questClaimId on vote', async () => {
    const mockJumpToEvidenceById = jest.fn();
    const mockWorkflow = createMockWorkflow({
      jumpToEvidenceById: mockJumpToEvidenceById,
    });
    (workflowContext.useRevalidationWorkflow as jest.Mock).mockReturnValue(mockWorkflow);
    (useLocalSearchParams as jest.Mock).mockReturnValue({
      taskId: 'task-1',
      questClaimId: 'claim-123',
    });

    const { getByLabelText } = await render(<RevalidationReviewScreen />);

    expect(mockJumpToEvidenceById).toHaveBeenCalledWith('task-1');

    const agreeBtn = getByLabelText('Đồng ý với kết luận của điều tra viên');
    await act(async () => {
      fireEvent.press(agreeBtn);
    });

    expect(mockWorkflow.handleVote).toHaveBeenCalledWith(
      'STILL_ACTIVE',
      undefined,
      undefined,
      'AGREE',
      'claim-123',
    );
  });

  it('shows clear message when claimed taskId has no surveyor evidence yet', async () => {
    const mockEnsureTaskEvidenceInQueue = jest.fn().mockResolvedValue('no_evidence');
    const mockWorkflow = createMockWorkflow({
      queueItems: [],
      currentItem: undefined,
      reviewHistory: [],
      ensureTaskEvidenceInQueue: mockEnsureTaskEvidenceInQueue,
    });
    (workflowContext.useRevalidationWorkflow as jest.Mock).mockReturnValue(mockWorkflow);
    (useLocalSearchParams as jest.Mock).mockReturnValue({
      taskId: 'task-open-no-ev',
      questClaimId: 'claim-open-1',
    });

    const { findByText } = await render(<RevalidationReviewScreen />);

    expect(mockEnsureTaskEvidenceInQueue).toHaveBeenCalledWith('task-open-no-ev');
    expect(await findByText('Nhiệm vụ chưa có minh chứng')).toBeTruthy();
  });

  it('shows claim-quest prompt and navigates to bounty-board when no active tasks exist', async () => {
    const mockWorkflow = createMockWorkflow({
      queueItems: [],
      currentItem: undefined,
      reviewHistory: [],
    });
    (workflowContext.useRevalidationWorkflow as jest.Mock).mockReturnValue(mockWorkflow);

    const { getByText } = await render(<RevalidationReviewScreen />);

    expect(getByText('Chưa có nhiệm vụ tái thẩm định')).toBeTruthy();
    await act(async () => {
      fireEvent.press(getByText('Nhận nhiệm vụ'));
    });

    expect(mockRouter.replace).toHaveBeenCalledWith({
      pathname: '/work/bounty-board',
      params: { targetType: 'REVALIDATION_TASK' },
    });
  });

  it('hides image toggle and shows only old/baseline image for STILL_ACTIVE and REMOVED', async () => {
    const activeWithWholeFrame = {
      ...mockEvidenceItem,
      evidence: {
        ...mockEvidenceItem.evidence,
        evidenceType: 'STILL_ACTIVE',
        mediaUrl: 'https://cdn.signmap.site/crops/should-not-display.jpg',
      },
      verifiedSign: {
        ...mockEvidenceItem.verifiedSign,
        actualFrameUrl: 'https://cdn.signmap.site/frames/orig-full.jpg',
        signCropUrl: 'https://cdn.signmap.site/crops/orig.jpg',
      },
    };
    (workflowContext.useRevalidationWorkflow as jest.Mock).mockReturnValue(
      createMockWorkflow({ currentItem: activeWithWholeFrame, queueItems: [activeWithWholeFrame] }),
    );

    const screen = await render(<RevalidationReviewScreen />);
    expect(screen.queryByLabelText('Xem ảnh mới')).toBeNull();
    expect(screen.queryByLabelText('Xem ảnh gốc')).toBeNull();
    expect(screen.getByLabelText('P.102').props.source.uri).toBe(
      'https://s3.signmap.site/stm-sign-crops/frames/orig-full.jpg',
    );
    expect(screen.getByLabelText('P.102').props.contentFit).toBe('contain');

    const removedItem = {
      ...activeWithWholeFrame,
      evidenceId: 'ev-removed-1',
      evidence: {
        ...activeWithWholeFrame.evidence,
        evidenceType: 'REMOVED',
      },
    };
    (workflowContext.useRevalidationWorkflow as jest.Mock).mockReturnValue(
      createMockWorkflow({ currentItem: removedItem, queueItems: [removedItem] }),
    );
    await screen.rerender(<RevalidationReviewScreen />);
    expect(screen.queryByLabelText('Xem ảnh mới')).toBeNull();
    expect(screen.queryByLabelText('Xem ảnh gốc')).toBeNull();
    expect(screen.getByLabelText('P.102').props.source.uri).toBe(
      'https://s3.signmap.site/stm-sign-crops/frames/orig-full.jpg',
    );
  });

  it('shows image toggle and defaults to new evidence image when evidenceType is CHANGED', async () => {
    const changedItem = {
      ...mockEvidenceItem,
      evidenceId: 'ev-changed-1',
      evidence: {
        ...mockEvidenceItem.evidence,
        evidenceType: 'CHANGED',
        mediaUrl: 'https://cdn.signmap.site/crops/new-changed.jpg',
      },
      verifiedSign: {
        ...mockEvidenceItem.verifiedSign,
        actualFrameUrl: 'https://cdn.signmap.site/frames/orig-full.jpg',
      },
    };
    (workflowContext.useRevalidationWorkflow as jest.Mock).mockReturnValue(
      createMockWorkflow({ currentItem: changedItem, queueItems: [changedItem] }),
    );

    const screen = await render(<RevalidationReviewScreen />);
    expect(screen.getByLabelText('Xem ảnh mới')).toBeTruthy();
    expect(screen.getByLabelText('Xem ảnh gốc')).toBeTruthy();
    expect(screen.getByLabelText('P.102').props.source.uri).toBe(
      'https://s3.signmap.site/stm-sign-crops/crops/new-changed.jpg',
    );

    await act(async () => {
      fireEvent.press(screen.getByLabelText('Xem ảnh gốc'));
    });
    expect(screen.getByLabelText('P.102').props.source.uri).toBe(
      'https://s3.signmap.site/stm-sign-crops/frames/orig-full.jpg',
    );
  });
});
