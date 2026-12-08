import React from 'react';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react-native';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, push: jest.fn() }),
  useLocalSearchParams: () => ({}),
}));

jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return {
    SafeAreaView: (p: any) => <View {...p}>{p.children}</View>,
  };
});

jest.mock('@expo/vector-icons', () => {
  const { View } = require('react-native');
  return {
    MaterialCommunityIcons: (p: any) => <View testID={`mc-${p.name}`} {...p} />,
  };
});

jest.mock('@/hooks/use-theme', () => ({
  useTheme: () => ({
    background: '#FFFFFF',
    backgroundElement: '#F8FAFC',
    surface: '#FFFFFF',
    border: '#E2E8F0',
    text: '#0F172A',
    textSecondary: '#475569',
    placeholder: '#94A3B8',
    primary: '#2563EB',
  }),
}));

const mockFetchFreshGpsLocation = jest.fn();
jest.mock('@/feature/navigation/utils/gps', () => ({
  fetchFreshGpsLocation: (...args: any[]) => mockFetchFreshGpsLocation(...args),
}));

const mockResolveLocation = jest.fn();
jest.mock('@/api/spatial/spatial', () => {
  const actual = jest.requireActual('@/api/spatial/spatial');
  return {
    ...actual,
    resolveLocation: (...args: any[]) => mockResolveLocation(...args),
  };
});

const mockRefetchAvailable = jest.fn();
const mockRefetchRevalTasks = jest.fn();
const mockRefetchEvidenceQueue = jest.fn();
const mockFetchNextRevalPage = jest.fn();
const mockRefetchClaims = jest.fn();
const mockClaimMutate = jest.fn();
const mockAbandonMutate = jest.fn();

let mockAvailableData: any = [];
let mockIsLoadingAvailable = false;
let mockIsRefetchingAvailable = false;
let mockRevalPages: any[] = [{ items: [], total: 0, page: 1, pageSize: 20, totalPages: 1 }];
let mockEvidenceQueueData: any = { items: [], total: 0, page: 1, pageSize: 50, totalPages: 0 };
let mockIsLoadingReval = false;
let mockIsRefetchingReval = false;
let mockHasNextRevalPage = false;
let mockLastRevalParams: any = null;
let mockClaimsData: any = [];
let mockIsLoadingClaims = false;
let mockIsRefetchingClaims = false;
let mockModalProps: any = null;

jest.mock('@/feature/revalidation/hooks/use-revalidation', () => ({
  useInfiniteRevalidationTasks: (params: any) => {
    mockLastRevalParams = params;
    return {
      data: mockRevalPages ? { pages: mockRevalPages } : undefined,
      isLoading: mockIsLoadingReval,
      isRefetching: mockIsRefetchingReval,
      isFetchingNextPage: false,
      hasNextPage: mockHasNextRevalPage,
      fetchNextPage: mockFetchNextRevalPage,
      refetch: mockRefetchRevalTasks,
    };
  },
  useGetRevalidationEvidenceQueue: () => ({
    data: mockEvidenceQueueData,
    isLoading: false,
    isRefetching: false,
    refetch: mockRefetchEvidenceQueue,
  }),
}));

jest.mock('@/feature/work/hooks/use-bounty-board', () => ({
  useAvailableBountyQuests: () => ({
    data: mockAvailableData,
    isLoading: mockIsLoadingAvailable,
    isRefetching: mockIsRefetchingAvailable,
    refetch: mockRefetchAvailable,
  }),
  useMyBountyClaims: () => ({
    data: mockClaimsData,
    isLoading: mockIsLoadingClaims,
    isRefetching: mockIsRefetchingClaims,
    refetch: mockRefetchClaims,
  }),
  useClaimBountyQuest: () => ({
    mutateAsync: mockClaimMutate,
    isPending: false,
  }),
  useAbandonBountyQuest: () => ({
    mutateAsync: mockAbandonMutate,
    isPending: false,
  }),
}));

jest.mock('@/feature/work/components/bounty-quest-card', () => {
  const { Pressable, Text } = require('react-native');
  return {
    BountyQuestCard: (p: any) => (
      <Pressable
        accessibilityState={{ disabled: Boolean(p.claimDisabled) }}
        disabled={Boolean(p.claimDisabled)}
        testID={`quest-card-${p.quest.targetId}`}
        onPress={() => {
          if (!p.claimDisabled) {
            p.onClaim(p.quest);
          }
        }}
      >
        <Text>{p.quest.signName || p.quest.targetId}</Text>
        {p.quest.signCropUrl ? (
          <Text testID={`quest-img-${p.quest.targetId}`}>{p.quest.signCropUrl}</Text>
        ) : null}
        {p.quest.displayAddress || p.quest.roadName || p.quest.nearestLocation ? (
          <Text testID={`quest-addr-${p.quest.targetId}`}>
            {p.quest.displayAddress || p.quest.roadName || p.quest.nearestLocation}
          </Text>
        ) : null}
      </Pressable>
    ),
  };
});

jest.mock('@/feature/work/components/active-quest-item-card', () => {
  const { Pressable, Text } = require('react-native');
  return {
    ActiveQuestItemCard: (p: any) => (
      <Pressable testID={`claim-card-${p.claim.id}`} onPress={() => p.onAbandon(p.claim)}>
        <Text>{p.claim.targetId}</Text>
      </Pressable>
    ),
  };
});

jest.mock('@/feature/work/components/quest-claim-confirm-modal', () => {
  const { View, Pressable, Text } = require('react-native');
  return {
    QuestClaimConfirmModal: (p: any) => {
      mockModalProps = p;
      return p.visible ? (
        <View testID="claim-confirm-modal">
          <Pressable testID="modal-confirm" onPress={p.onConfirm}>
            <Text>Confirm</Text>
          </Pressable>
          <Pressable testID="modal-close" onPress={p.onClose}>
            <Text>Close</Text>
          </Pressable>
        </View>
      ) : null;
    },
  };
});

jest.mock('@/components/toast', () => {
  const { Pressable, Text } = require('react-native');
  return {
    AppToast: (p: any) => (
      <Pressable testID="bounty-toast" onPress={p.onDismiss}>
        <Text>{p.message}</Text>
      </Pressable>
    ),
  };
});

import { BountyBoardScreen } from '@/feature/work/pages/bounty-board-screen';
import { clearResolvedQuestAddressCache } from '@/feature/work/hooks/use-resolved-quest-addresses';
import {
  filterQuestsByLocation,
  revalidationTaskToBountyQuest,
} from '@/feature/work/utils/bounty-quest-helpers';

describe('BountyBoardScreen branch coverage', () => {
  const sampleQuests = [
    { targetType: 'CANDIDATE_VALIDATION', targetId: 'q1', signName: 'Cấm đỗ' },
  ];
  const sampleClaims = [
    { id: 'cl1', targetType: 'CANDIDATE_VALIDATION', targetId: 'c1', status: 'CLAIMED' },
    { id: 'cl2', targetType: 'REVALIDATION_TASK', targetId: 'c2', status: 'EXPIRED' },
  ];

  beforeEach(() => {
    jest.clearAllMocks();
    clearResolvedQuestAddressCache();
    mockFetchFreshGpsLocation.mockResolvedValue({ latitude: 10.77, longitude: 106.7 });
    mockResolveLocation.mockResolvedValue(null);
    mockAvailableData = sampleQuests;
    mockIsLoadingAvailable = false;
    mockIsRefetchingAvailable = false;
    mockEvidenceQueueData = { items: [], total: 0, page: 1, pageSize: 50, totalPages: 0 };
    mockClaimsData = sampleClaims;
    mockIsLoadingClaims = false;
    mockIsRefetchingClaims = false;
    mockClaimMutate.mockResolvedValue({});
    mockAbandonMutate.mockResolvedValue({});
  });

  afterEach(async () => {
    await act(async () => {
      cleanup();
    });
  });

  it('covers loading spinners and empty lists across available and my-claims tabs', async () => {
    mockFetchFreshGpsLocation.mockRejectedValueOnce(new Error('gps err'));
    mockAvailableData = undefined;
    mockIsLoadingAvailable = true;
    mockClaimsData = undefined;
    mockIsLoadingClaims = true;

    const screen = await render(<BountyBoardScreen />);
    expect(screen.getByText('Đang tìm nhiệm vụ gần bạn...')).toBeTruthy();

    await fireEvent.press(screen.getByText('Đang thực hiện'));
    expect(screen.getByText('Đang tải nhiệm vụ của bạn...')).toBeTruthy();

    // Empty lists
    mockAvailableData = [];
    mockIsLoadingAvailable = false;
    mockClaimsData = [];
    mockIsLoadingClaims = false;
    await screen.rerender(<BountyBoardScreen />);
    expect(screen.getByText('Chưa có nhiệm vụ đang làm')).toBeTruthy();

    await fireEvent.press(screen.getByText('Có thể nhận'));
    expect(screen.getByText('Không có nhiệm vụ nào gần đây')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Quay lại'));
    expect(mockBack).toHaveBeenCalled();
  });

  it('covers filter chips, GPS refresh, claim confirmation error/success, tab badge, abandon error/success, and toast dismiss', async () => {
    const screen = await render(<BountyBoardScreen />);

    await waitFor(() => expect(screen.getByTestId('quest-card-q1')).toBeTruthy());

    // Switch filter chips ("Tất cả" removed; defaults to "Biển báo mới")
    expect(screen.queryByText('Tất cả')).toBeNull();
    await fireEvent.press(screen.getByText('Biển cần kiểm tra lại'));
    await fireEvent.press(screen.getByText('Biển báo mới'));

    // Refresh on available tab
    await fireEvent.press(screen.getByLabelText('Làm mới vị trí'));
    expect(mockRefetchAvailable).toHaveBeenCalled();

    // Open modal & close
    await fireEvent.press(screen.getByTestId('quest-card-q1'));
    expect(screen.getByTestId('claim-confirm-modal')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('modal-close'));
    expect(screen.queryByTestId('claim-confirm-modal')).toBeNull();

    // Open modal & fail claim
    await fireEvent.press(screen.getByTestId('quest-card-q1'));
    mockClaimMutate.mockRejectedValueOnce(new Error('Đã hết lượt'));
    await fireEvent.press(screen.getByTestId('modal-confirm'));
    expect(screen.getByText('Đã hết lượt')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('bounty-toast'));

    // Confirm claim success -> switches to my-claims tab & displays active count badge '1'
    await fireEvent.press(screen.getByTestId('modal-confirm'));
    expect(screen.getByText('Đã nhận nhiệm vụ thành công')).toBeTruthy();
    expect(screen.getByTestId('claim-card-cl1')).toBeTruthy();
    expect(screen.queryByTestId('claim-card-cl2')).toBeNull();

    // Refresh on my-claims tab
    await fireEvent.press(screen.getByLabelText('Làm mới vị trí'));
    expect(mockRefetchClaims).toHaveBeenCalled();

    // Abandon failure then success
    mockAbandonMutate.mockRejectedValueOnce(new Error('Không hủy được'));
    await fireEvent.press(screen.getByTestId('claim-card-cl1'));
    expect(screen.getByText('Không hủy được')).toBeTruthy();

    mockAbandonMutate.mockResolvedValueOnce({});
    await fireEvent.press(screen.getByTestId('claim-card-cl1'));
    expect(screen.getByText('Đã hủy nhiệm vụ')).toBeTruthy();
  });

  it('loads all OPEN revalidation tasks from GET /revalidation/tasks in FlatList and claims REVALIDATION_TASK', async () => {
    mockFetchFreshGpsLocation.mockResolvedValue({ latitude: 10.77, longitude: 106.7 });
    mockRevalPages = [
      {
        items: [
          {
            id: 'rev-task-1',
            verified_sign_id: 'sign-1',
            sign_code: 'P.102',
            name_vi: 'Cấm đi ngược chiều',
            latitude: 10.8358,
            longitude: 106.8089,
            reward_credits: 120,
            status: 'OPEN',
            priority: 'HIGH',
          },
          {
            id: 'rev-task-2',
            verified_sign_id: 'sign-2',
            sign_code: 'W.205d',
            name_vi: 'Giao nhau nhánh rẽ trái',
            latitude: 10.7705,
            longitude: 106.7005,
            reward_credits: 80,
            status: 'OPEN',
            priority: 'MEDIUM',
          },
        ],
        total: 2,
        page: 1,
        pageSize: 20,
        totalPages: 1,
      },
    ];

    const screen = await render(<BountyBoardScreen />);
    expect(screen.queryByText('Gần bạn nhất')).toBeNull();
    await fireEvent.press(screen.getByText('Biển cần kiểm tra lại'));

    await waitFor(() => {
      expect(screen.getByTestId('quest-card-rev-task-1')).toBeTruthy();
      expect(screen.getByTestId('quest-card-rev-task-2')).toBeTruthy();
    });

    // Queries nearby tasks within 15km sorted by distance (including EVALUATING)
    expect(mockLastRevalParams).toEqual({
      pageSize: 20,
      sort: 'distance',
      lat: 10.77,
      lon: 106.7,
      radiusMeters: 15000,
    });

    // Claiming dispatches targetType REVALIDATION_TASK
    await fireEvent.press(screen.getByTestId('quest-card-rev-task-1'));
    mockClaimMutate.mockResolvedValueOnce({ id: 'new-claim' });
    await fireEvent.press(screen.getByTestId('modal-confirm'));
    expect(mockClaimMutate).toHaveBeenCalledWith({
      targetType: 'REVALIDATION_TASK',
      targetId: 'rev-task-1',
    });
  });

  it('filters candidate quests by debounced AppInput location search and supports quick clear', async () => {
    mockAvailableData = [
      {
        targetType: 'CANDIDATE_VALIDATION',
        targetId: 'cand-1',
        signName: 'Cấm đỗ',
        nearestLocation: 'Đường Lê Lợi, Quận 1, TP.HCM',
      },
      {
        targetType: 'CANDIDATE_VALIDATION',
        targetId: 'cand-2',
        signName: 'Cấm rẽ trái',
        nearestLocation: 'Xa lộ Hà Nội, Thủ Đức, TP.HCM',
      },
    ];

    const screen = await render(<BountyBoardScreen />);
    expect(screen.getByTestId('quest-card-cand-1')).toBeTruthy();
    expect(screen.getByTestId('quest-card-cand-2')).toBeTruthy();

    const searchInput = screen.getByTestId('bounty-location-search-input');
    await fireEvent.changeText(searchInput, 'thu duc');

    await waitFor(() => {
      expect(screen.queryByTestId('quest-card-cand-1')).toBeNull();
      expect(screen.getByTestId('quest-card-cand-2')).toBeTruthy();
    });

    await fireEvent.changeText(searchInput, 'khu vuc khong ton tai');
    await waitFor(() => {
      expect(screen.getByText('Không tìm thấy nhiệm vụ phù hợp')).toBeTruthy();
    });

    await fireEvent.press(screen.getByLabelText('Xóa tìm kiếm địa điểm'));
    await waitFor(() => {
      expect(screen.getByTestId('quest-card-cand-1')).toBeTruthy();
      expect(screen.getByTestId('quest-card-cand-2')).toBeTruthy();
    });
  });

  it('resolves coordinate-only revalidation addresses with cluster deduplication, populates modal, and matches location search', async () => {
    mockFetchFreshGpsLocation.mockResolvedValue({ latitude: 10.85, longitude: 106.8 });
    mockResolveLocation.mockResolvedValue({
      latitude: 10.8637,
      longitude: 106.8157,
      roadName: 'Đường số 15',
      displayAddress: 'Đường số 15, Phường Linh Trung, TP. Thủ Đức',
    });

    mockRevalPages = [
      {
        items: [
          {
            id: 'rev-cluster-1',
            latitude: 10.86371,
            longitude: 106.81571,
            reward_credits: 120,
            status: 'OPEN',
            priority: 'HIGH',
            verifiedSign: {
              signCode: 'P.102',
              signCropUrl: 'https://cdn.signmap.site/p102.jpg',
              signType: { nameVi: 'Cấm đi ngược chiều' },
            },
          },
          {
            id: 'rev-cluster-2',
            latitude: 10.86374,
            longitude: 106.81574,
            reward_credits: 120,
            status: 'OPEN',
            priority: 'MEDIUM',
          },
          {
            id: 'rev-other-area',
            sign_code: 'W.205d',
            name_vi: 'Giao nhau',
            road_name: 'Nguyễn Huệ',
            display_address: 'Đường Nguyễn Huệ, Quận 1',
            latitude: 10.855,
            longitude: 106.805,
            reward_credits: 60,
            status: 'OPEN',
            priority: 'LOW',
          },
        ],
        total: 3,
        page: 1,
        pageSize: 20,
        totalPages: 1,
      },
    ];

    const screen = await render(<BountyBoardScreen />);
    await fireEvent.press(screen.getByText('Biển cần kiểm tra lại'));

    await waitFor(() => {
      expect(screen.getByTestId('quest-addr-rev-cluster-1').props.children).toBe(
        'Đường số 15, Phường Linh Trung, TP. Thủ Đức',
      );
      expect(screen.getByTestId('quest-addr-rev-cluster-2').props.children).toBe(
        'Đường số 15, Phường Linh Trung, TP. Thủ Đức',
      );
    });

    // Two nearby items sharing rounded coordinate cluster only trigger 1 spatial lookup
    expect(mockResolveLocation).toHaveBeenCalledTimes(1);

    // Search matches newly resolved address and passes displayAddress into confirm modal
    await fireEvent.changeText(screen.getByTestId('bounty-location-search-input'), 'linh trung');
    await waitFor(() => {
      expect(screen.getByTestId('quest-card-rev-cluster-1')).toBeTruthy();
      expect(screen.getByTestId('quest-card-rev-cluster-2')).toBeTruthy();
      expect(screen.queryByTestId('quest-card-rev-other-area')).toBeNull();
    });

    await fireEvent.press(screen.getByTestId('quest-card-rev-cluster-1'));
    expect(mockModalProps.quest.displayAddress).toBe(
      'Đường số 15, Phường Linh Trung, TP. Thủ Đức',
    );
    expect(mockModalProps.quest.signName).toBe('Cấm đi ngược chiều');
  });

  it('extracts nested verifiedSign metadata and filters quests case/accent-insensitively', () => {
    const mapped = revalidationTaskToBountyQuest({
      id: 't-nested',
      status: 'OPEN',
      priority: 'HIGH',
      latitude: 10.8,
      longitude: 106.8,
      verifiedSign: {
        signCode: 'P.130',
        signCropUrl: 'crops/p130.jpg',
        roadName: 'Võ Văn Ngân',
        displayAddress: 'Đường Võ Văn Ngân, Thủ Đức',
        signType: { nameVi: 'Cấm dừng và đỗ xe' },
      },
    } as any);

    expect(mapped.signCode).toBe('P.130');
    expect(mapped.signName).toBe('Cấm dừng và đỗ xe');
    expect(mapped.signCropUrl).toBe('crops/p130.jpg');
    expect(mapped.displayAddress).toBe('Đường Võ Văn Ngân, Thủ Đức');
    expect(filterQuestsByLocation([mapped], 'vo van ngan thu duc')).toHaveLength(1);
    expect(filterQuestsByLocation([mapped], 'quan 1')).toHaveLength(0);
  });

  it('surfaces newly uploaded evidence photos from evidence queue within 15km and excludes tasks >15km', async () => {
    mockFetchFreshGpsLocation.mockResolvedValue({ latitude: 10.7769, longitude: 106.6955 });
    mockEvidenceQueueData = {
      items: [
        {
          evidenceId: 'evi-fresh-1',
          taskId: 'task-just-uploaded',
          verifiedSign: {
            id: 'sign-99',
            signCode: 'P.102',
            nameVi: 'Cấm đi ngược chiều',
            signCropUrl: 'https://cdn.signmap.site/old-crop.jpg',
          },
          evidence: {
            mediaUrl: 'https://cdn.signmap.site/new-uploaded-evidence.jpg',
            evidenceType: 'CHANGED',
            submittedAt: new Date().toISOString(),
            latitude: 10.777,
            longitude: 106.696,
            distanceMeters: 4,
          },
          currentVoteCount: 0,
          taskStatus: 'EVALUATING',
          rewardCredits: 90,
        },
      ],
      total: 1,
      page: 1,
      pageSize: 50,
      totalPages: 1,
    };
    mockRevalPages = [
      {
        items: [
          {
            id: 'task-far-away',
            sign_code: 'W.201',
            name_vi: 'Biển ở xa >15km',
            latitude: 11.0,
            longitude: 106.9,
            reward_credits: 120,
            status: 'OPEN',
            priority: 'HIGH',
          },
          {
            id: 'task-nearby-open',
            sign_code: 'R.301',
            name_vi: 'Biển gần chưa nộp ảnh',
            latitude: 10.778,
            longitude: 106.697,
            reward_credits: 50,
            status: 'OPEN',
            priority: 'MEDIUM',
          },
        ],
        total: 2,
        page: 1,
        pageSize: 20,
        totalPages: 1,
      },
    ];

    const screen = await render(<BountyBoardScreen />);
    await fireEvent.press(screen.getByText('Biển cần kiểm tra lại'));

    await waitFor(() => {
      expect(screen.getByTestId('quest-card-task-just-uploaded')).toBeTruthy();
      expect(screen.getByTestId('quest-card-task-nearby-open')).toBeTruthy();
    });

    // Excludes tasks farther than 15km
    expect(screen.queryByTestId('quest-card-task-far-away')).toBeNull();

    // Displays newly uploaded evidence image instead of "Chưa có ảnh"
    expect(screen.getByTestId('quest-img-task-just-uploaded').props.children).toBe(
      'https://cdn.signmap.site/new-uploaded-evidence.jpg',
    );

    // Task with submitted evidence appears before OPEN task without evidence
    const order = screen.getAllByTestId(/^quest-card-/).map((n) => n.props.testID);
    expect(order[0]).toBe('quest-card-task-just-uploaded');
  });

  it('shows warning below search box and disables claim buttons when user already has 3 active claims', async () => {
    mockClaimsData = [
      { id: 'cl1', targetType: 'CANDIDATE_VALIDATION', targetId: 'c1', status: 'CLAIMED' },
      { id: 'cl2', targetType: 'CANDIDATE_VALIDATION', targetId: 'c2', status: 'CLAIMED' },
      { id: 'cl3', targetType: 'REVALIDATION_TASK', targetId: 't3', status: 'CLAIMED' },
    ];
    mockAvailableData = [
      { targetType: 'CANDIDATE_VALIDATION', targetId: 'q1', signName: 'Biển 1' },
      { targetType: 'CANDIDATE_VALIDATION', targetId: 'q2', signName: 'Biển 2' },
    ];

    const screen = await render(<BountyBoardScreen />);

    await waitFor(() => {
      expect(screen.getByTestId('quest-card-q1')).toBeTruthy();
    });

    const warning = screen.getByTestId('claim-limit-warning');
    expect(warning).toBeTruthy();
    expect(screen.getByText('Chỉ có thể nhận tối đa 3 nhiệm vụ cùng 1 lúc')).toBeTruthy();

    expect(screen.getByTestId('quest-card-q1').props.accessibilityState?.disabled).toBe(true);
    expect(screen.getByTestId('quest-card-q2').props.accessibilityState?.disabled).toBe(true);

    await fireEvent.press(screen.getByTestId('quest-card-q1'));
    expect(screen.queryByTestId('claim-confirm-modal')).toBeNull();
  });
});
