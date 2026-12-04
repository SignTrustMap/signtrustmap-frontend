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

const mockRefetchAvailable = jest.fn();
const mockRefetchRevalTasks = jest.fn();
const mockFetchNextRevalPage = jest.fn();
const mockRefetchClaims = jest.fn();
const mockClaimMutate = jest.fn();
const mockAbandonMutate = jest.fn();

let mockAvailableData: any = [];
let mockIsLoadingAvailable = false;
let mockIsRefetchingAvailable = false;
let mockRevalPages: any[] = [{ items: [], total: 0, page: 1, pageSize: 20, totalPages: 1 }];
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
      <Pressable testID={`quest-card-${p.quest.targetId}`} onPress={() => p.onClaim(p.quest)}>
        <Text>{p.quest.signName || p.quest.targetId}</Text>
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
    mockFetchFreshGpsLocation.mockResolvedValue({ latitude: 10.77, longitude: 106.7 });
    mockAvailableData = sampleQuests;
    mockIsLoadingAvailable = false;
    mockIsRefetchingAvailable = false;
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

  it('sorts FlatList quests by nearest current position when "Gần bạn nhất" chip is toggled', async () => {
    mockFetchFreshGpsLocation.mockResolvedValue({ latitude: 10.77, longitude: 106.7 });
    mockAvailableData = [
      {
        targetType: 'CANDIDATE_VALIDATION',
        targetId: 'q-far',
        signName: 'Biển xa',
        distanceMeters: 2400,
        latitude: 10.8,
        longitude: 106.75,
      },
      {
        targetType: 'CANDIDATE_VALIDATION',
        targetId: 'q-no-coord',
        signName: 'Biển chưa rõ vị trí',
        distanceMeters: null,
        latitude: null,
        longitude: null,
      },
      {
        targetType: 'REVALIDATION_TASK',
        targetId: 'q-near-coord',
        signName: 'Biển gần qua tọa độ',
        distanceMeters: null,
        latitude: 10.7705,
        longitude: 106.7005,
      },
      {
        targetType: 'CANDIDATE_VALIDATION',
        targetId: 'q-mid',
        signName: 'Biển trung bình',
        distanceMeters: 450,
        latitude: 10.774,
        longitude: 106.702,
      },
    ];

    const screen = await render(<BountyBoardScreen />);
    await waitFor(() => expect(screen.getByTestId('quest-card-q-far')).toBeTruthy());

    const getRenderedOrder = () =>
      screen.getAllByTestId(/^quest-card-/).map((node) => node.props.testID);

    // Initial server order
    expect(getRenderedOrder()).toEqual([
      'quest-card-q-far',
      'quest-card-q-no-coord',
      'quest-card-q-near-coord',
      'quest-card-q-mid',
    ]);

    // Toggle "Gần bạn nhất" chip on -> sorts nearest first (coords fallback + distanceMeters), unknown last
    await fireEvent.press(screen.getByText('Gần bạn nhất'));
    await waitFor(() => {
      expect(getRenderedOrder()).toEqual([
        'quest-card-q-near-coord',
        'quest-card-q-mid',
        'quest-card-q-far',
        'quest-card-q-no-coord',
      ]);
    });

    // Toggle off -> restores original order
    await fireEvent.press(screen.getByText('Gần bạn nhất'));
    await waitFor(() => {
      expect(getRenderedOrder()).toEqual([
        'quest-card-q-far',
        'quest-card-q-no-coord',
        'quest-card-q-near-coord',
        'quest-card-q-mid',
      ]);
    });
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
    await fireEvent.press(screen.getByText('Biển cần kiểm tra lại'));

    await waitFor(() => {
      expect(screen.getByTestId('quest-card-rev-task-1')).toBeTruthy();
      expect(screen.getByTestId('quest-card-rev-task-2')).toBeTruthy();
    });

    // Queries all OPEN tasks without radius cutoff
    expect(mockLastRevalParams).toEqual({
      pageSize: 20,
      status: 'OPEN',
    });

    // Nearest sort passes lat/lon/sort and reorders by distance
    await fireEvent.press(screen.getByText('Gần bạn nhất'));
    await waitFor(() => {
      const order = screen.getAllByTestId(/^quest-card-/).map((n) => n.props.testID);
      expect(order).toEqual(['quest-card-rev-task-2', 'quest-card-rev-task-1']);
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
});
