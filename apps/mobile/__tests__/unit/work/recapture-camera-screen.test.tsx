import React from 'react';
import { render, fireEvent, waitFor, cleanup, act } from '@testing-library/react-native';
import { Alert, Platform } from 'react-native';
import * as LegacyMediaLibrary from 'expo-media-library/legacy';
import * as ImagePicker from 'expo-image-picker';
import { RecaptureCameraScreen } from '@/feature/work/pages/recapture-camera-screen';
import { fetchFreshGpsPosition } from '@/feature/navigation/utils/gps';
import { extractGpsFromImageFile } from '@/feature/upload/utils/image-file-gps';
import { extractImageGpsCoordinates } from '@/feature/upload/utils/image-gps';

const mockBack = jest.fn();
let mockSearchParams: Record<string, string | undefined> = {
  candidateId: 'cand-123',
  targetLat: '10.7769',
  targetLon: '106.7009',
  signTitle: 'Biển báo nguy hiểm 201',
  signCode: 'P.102',
  reason: 'BLURRY',
  note: 'Ảnh mờ cần chụp lại',
};

jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: mockBack,
    push: jest.fn(),
  }),
  useLocalSearchParams: () => mockSearchParams,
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

jest.mock('expo-symbols', () => {
  const { View } = require('react-native');
  return {
    SymbolView: (props: any) => <View testID="symbol-view" {...props} />,
  };
});

jest.mock('expo-file-system/legacy', () => ({
  getInfoAsync: jest.fn().mockResolvedValue({ exists: true, size: 1024 * 100 }),
  readAsStringAsync: jest.fn(),
  EncodingType: { Base64: 'base64' },
}));

jest.mock('expo-image-manipulator', () => ({
  manipulateAsync: jest.fn((uri: string) => Promise.resolve({ uri, width: 1280, height: 960 })),
  SaveFormat: { JPEG: 'jpeg', PNG: 'png' },
}));

const mockSubmitRecapture = jest.fn();
jest.mock('@/feature/review/hooks/use-recapture', () => ({
  useSubmitRecaptureMutation: () => ({
    mutateAsync: mockSubmitRecapture,
    isPending: false,
  }),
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
      roadName: 'Đường Lê Lợi',
      displayAddress: 'Đường Lê Lợi, Phường Bến Nghé, TP. Hồ Chí Minh',
    },
  }),
}));

jest.mock('@/feature/navigation/utils/gps', () => ({
  fetchFreshGpsPosition: jest.fn().mockResolvedValue([106.7009, 10.7769]),
  fetchFreshGpsLocation: jest.fn().mockResolvedValue({
    latitude: 10.7769,
    longitude: 106.7009,
    accuracy: 5,
  }),
}));

jest.mock('@/services/camera-permission', () => ({
  ensureCameraPermission: jest.fn().mockResolvedValue(true),
}));

jest.mock('@/feature/upload/utils/image-file-gps', () => ({
  extractGpsFromImageFile: jest.fn(),
}));

jest.mock('@/feature/upload/utils/image-gps', () => ({
  extractImageGpsCoordinates: jest.fn(),
}));

jest.mock('expo-image-picker', () => ({
  UIImagePickerPresentationStyle: { PAGE_SHEET: 'pageSheet' },
  requestCameraPermissionsAsync: jest.fn().mockResolvedValue({ granted: true }),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));

jest.mock('expo-media-library/legacy', () => ({
  MediaType: { photo: 'photo', video: 'video' },
  SortBy: { creationTime: 'creationTime', modificationTime: 'modificationTime' },
  getPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted', accessPrivileges: 'limited' }),
  requestPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  getAlbumsAsync: jest.fn().mockResolvedValue([
    { id: 'album-cam', title: 'Camera', assetCount: 2 },
  ]),
  getAssetsAsync: jest.fn().mockResolvedValue({
    assets: [
      {
        id: 'asset-1',
        filename: 'picked.jpg',
        mediaType: 'photo',
        uri: 'file:///cache/picked.jpg',
        duration: 0,
        creationTime: 1700000000000,
        modificationTime: 1700000000000,
      },
    ],
    endCursor: 'c1',
    hasNextPage: false,
  }),
  getAssetInfoAsync: jest.fn().mockResolvedValue({
    localUri: 'file:///cache/picked.jpg',
    location: { latitude: 10.7769, longitude: 106.7009 },
  }),
  createAssetAsync: jest.fn((uri: string) =>
    Promise.resolve({
      id: 'cam-asset-1',
      filename: 'captured.jpg',
      uri,
      mediaType: 'photo',
      duration: 0,
      creationTime: Date.now(),
      modificationTime: Date.now(),
    }),
  ),
}));

describe('RecaptureCameraScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Platform.OS = 'android';
    mockSearchParams = {
      candidateId: 'cand-123',
      targetLat: '10.7769',
      targetLon: '106.7009',
      signTitle: 'Biển báo nguy hiểm 201',
      signCode: 'P.102',
      reason: 'BLURRY',
      note: 'Ảnh mờ cần chụp lại',
    };
    (globalThis as any).fetch = jest.fn().mockResolvedValue({
      blob: () => Promise.resolve(new Blob(['fake-image-bytes'], { type: 'image/jpeg' })),
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('renders resolved road name without note, sign code, or distance text', async () => {
    const { getByText, queryByText } = await render(<RecaptureCameraScreen />);

    expect(getByText('Yêu cầu chụp lại')).toBeTruthy();
    expect(getByText('Biển báo nguy hiểm 201')).toBeTruthy();
    expect(getByText('Ảnh mờ, rung tay')).toBeTruthy();
    expect(getByText('Đường Lê Lợi, Phường Bến Nghé, TP. Hồ Chí Minh')).toBeTruthy();

    expect(queryByText('P.102')).toBeNull();
    expect(queryByText(/Ghi chú:/)).toBeNull();
    expect(queryByText(/Ảnh mờ cần chụp lại/)).toBeNull();
    expect(queryByText(/• Cách /)).toBeNull();
    expect(queryByText('Chụp ảnh')).toBeNull();
    expect(queryByText('Chọn ảnh')).toBeNull();
  });

  it('navigates via useReviewerSignNavigation (5km map navigation) when pressing Chỉ đường', async () => {
    (fetchFreshGpsPosition as jest.Mock).mockResolvedValue([106.8009, 10.8769]);

    const { findByLabelText } = await render(<RecaptureCameraScreen />);

    const dirBtn = await findByLabelText('Chỉ đường tới biển báo');
    fireEvent.press(dirBtn);

    expect(mockNavigateToSign).toHaveBeenCalledWith({
      latitude: 10.7769,
      longitude: 106.7009,
      title: 'Biển báo nguy hiểm 201',
      subtitle: 'Đường Lê Lợi, Phường Bến Nghé, TP. Hồ Chí Minh',
      signId: 'cand-123',
      returnPath: '/work/recaptures',
    });
  });

  it('opens album-filtered AndroidGalleryModal without re-prompting limited permission and submits selected photo', async () => {
    mockSubmitRecapture.mockResolvedValueOnce({});
    const spyAlert = jest.spyOn(Alert, 'alert');

    const { getByLabelText, findByText } = await render(<RecaptureCameraScreen />);

    await act(async () => {
      fireEvent.press(getByLabelText('Chọn ảnh thực địa'));
    });

    await waitFor(() => {
      expect(getByLabelText('Album Camera')).toBeTruthy();
      expect(getByLabelText('Chọn picked.jpg')).toBeTruthy();
    });

    // Limited access already granted -> does not re-trigger Android 14+ permission sheet
    expect(LegacyMediaLibrary.getPermissionsAsync).toHaveBeenCalledWith(false, ['photo', 'video']);
    expect(LegacyMediaLibrary.requestPermissionsAsync).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.press(getByLabelText('Chọn picked.jpg'));
    });

    await act(async () => {
      fireEvent.press(getByLabelText('Xác nhận chọn 1 tệp'));
    });

    expect(await findByText(/GPS từ metadata ảnh/)).toBeTruthy();

    await act(async () => {
      fireEvent.press(getByLabelText('Nộp ảnh chụp lại'));
    });

    await waitFor(() => {
      expect(mockSubmitRecapture).toHaveBeenCalledWith(
        expect.objectContaining({
          candidateId: 'cand-123',
        }),
      );
      expect(spyAlert).toHaveBeenCalledWith(
        'Nộp thành công',
        expect.any(String),
        expect.any(Array),
      );
    });

    spyAlert.mockRestore();
  });

  it('captures photo with camera inside gallery modal and alerts when picked image lacks GPS', async () => {
    const spyAlert = jest.spyOn(Alert, 'alert');
    (LegacyMediaLibrary.getAssetInfoAsync as jest.Mock).mockResolvedValueOnce({
      localUri: 'file:///cache/picked.jpg',
      location: null,
      exif: null,
    });
    (extractImageGpsCoordinates as jest.Mock).mockReturnValueOnce(null);
    (extractGpsFromImageFile as jest.Mock).mockResolvedValueOnce(null);

    const { getByLabelText, findByText } = await render(<RecaptureCameraScreen />);

    await act(async () => {
      fireEvent.press(getByLabelText('Chọn ảnh thực địa'));
    });

    await waitFor(() => {
      expect(getByLabelText('Chọn picked.jpg')).toBeTruthy();
    });

    await act(async () => {
      fireEvent.press(getByLabelText('Chọn picked.jpg'));
    });

    await act(async () => {
      fireEvent.press(getByLabelText('Xác nhận chọn 1 tệp'));
    });

    expect(spyAlert).toHaveBeenCalledWith(
      'Ảnh không có toạ độ GPS',
      expect.stringContaining('Bức ảnh này không chứa thông tin định vị'),
    );

    // Now test camera capture tile inside modal
    (ImagePicker.launchCameraAsync as jest.Mock).mockResolvedValueOnce({
      canceled: false,
      assets: [
        {
          uri: 'file:///data/user/0/cache/photo.jpg',
          fileName: 'captured.jpg',
          mimeType: 'image/jpeg',
          exif: {},
        },
      ],
    });

    await act(async () => {
      fireEvent.press(getByLabelText('Chụp ảnh mới'));
    });

    await act(async () => {
      fireEvent.press(getByLabelText('Xác nhận chọn 1 tệp'));
    });

    expect(await findByText(/GPS chụp tại chỗ/)).toBeTruthy();
    spyAlert.mockRestore();
  });
});
