import React from 'react';
import { render, fireEvent, cleanup, act } from '@testing-library/react-native';

import { RecapturesScreen } from '@/feature/work/pages/recaptures-screen';

const mockPush = jest.fn();
const mockReplace = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
  }),
}));

jest.mock('@expo/vector-icons', () => {
  const { View } = require('react-native');
  return {
    MaterialCommunityIcons: (props: any) => <View testID={`mc-icon-${props.name}`} {...props} />,
  };
});

jest.mock('expo-image', () => {
  const { View } = require('react-native');
  return {
    Image: (props: any) => <View testID="expo-image" {...props} />,
  };
});

jest.mock('@/hooks/use-work-route', () => ({
  useWorkRoute: () => '/work',
}));

const mockNavigateToSign = jest.fn();
jest.mock('@/feature/review/hooks/use-reviewer-sign-navigation', () => ({
  useReviewerSignNavigation: () => ({
    isNavigatingToSign: false,
    navigateToSign: mockNavigateToSign,
  }),
}));

jest.mock('@/feature/upload/hooks/use-reverse-geocode', () => ({
  useReverseGeocode: () => ({
    data: {
      roadName: 'Đường Bà Hom',
      displayAddress: 'Hẻm 64B Bà Hom, Phường Phú Lâm, TP. Hồ Chí Minh',
    },
  }),
}));

const mockItems = [
  {
    request_id: 'req-1',
    candidate_id: 'cand-1',
    latitude: 10.73011,
    longitude: 106.72025,
    name_vi: 'Cấm đi ngược chiều',
    sign_code: 'P.102',
    reason: 'BLURRY',
    note: 'Ảnh mờ',
    sign_crop_url: 'crops/p102.jpg',
  },
];

jest.mock('@/feature/review/hooks/use-recapture', () => ({
  useGetMyRecaptures: () => ({
    data: { items: mockItems, total: 1 },
    isLoading: false,
    isRefetching: false,
    refetch: jest.fn(),
  }),
}));

describe('RecapturesScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders resolved road address without distance text and navigates with 5km map flow on Chỉ đường', async () => {
    const { getByText, queryByText, getByLabelText } = await render(<RecapturesScreen />);

    expect(getByText('Cấm đi ngược chiều')).toBeTruthy();
    expect(getByText('Hẻm 64B Bà Hom, Phường Phú Lâm, TP. Hồ Chí Minh')).toBeTruthy();
    expect(queryByText(/Cách /)).toBeNull();
    expect(queryByText(/10\.73011°/)).toBeNull();

    await act(async () => {
      fireEvent.press(getByLabelText('Chỉ đường tới biển báo'));
    });

    expect(mockNavigateToSign).toHaveBeenCalledWith({
      latitude: 10.73011,
      longitude: 106.72025,
      title: 'Cấm đi ngược chiều',
      subtitle: 'Hẻm 64B Bà Hom, Phường Phú Lâm, TP. Hồ Chí Minh',
      signId: 'cand-1',
      returnPath: '/work/recaptures',
    });

    await act(async () => {
      fireEvent.press(getByLabelText('Bắt đầu chụp lại ảnh biển báo'));
    });

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/work/recapture-camera',
      params: {
        candidateId: 'cand-1',
        targetLat: '10.73011',
        targetLon: '106.72025',
        signTitle: 'Cấm đi ngược chiều',
        reason: 'BLURRY',
        oldSignCropUrl: 'crops/p102.jpg',
      },
    });
  });
});
