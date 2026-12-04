import React from 'react';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react-native';
import { Alert, Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import * as LegacyMediaLibrary from 'expo-media-library/legacy';

const mockBack = jest.fn();
let mockSearchParams: Record<string, string | undefined> = {
  candidateId: 'cand-abc-1234',
  targetLat: '10.7769',
  targetLon: '106.7009',
  signTitle: 'Biển cấm rẽ trái',
  signCode: 'P.123',
  reason: 'BLURRY',
  note: 'Cần chụp rõ hơn',
  oldSignCropUrl: 'https://cdn.example.com/old.jpg',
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

const mockSubmitRecapture = jest.fn();
let mockIsPending = false;
jest.mock('@/feature/review/hooks/use-recapture', () => ({
  useSubmitRecaptureMutation: () => ({
    mutateAsync: mockSubmitRecapture,
    isPending: mockIsPending,
  }),
}));

const mockNavigateToSign = jest.fn();
jest.mock('@/feature/review/hooks/use-reviewer-sign-navigation', () => ({
  useReviewerSignNavigation: () => ({
    isNavigatingToSign: false,
    navigateToSign: mockNavigateToSign,
  }),
}));

let mockReverseGeocodeData: any = {
  roadName: 'Đường Nguyễn Huệ',
  displayAddress: 'Đường Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh',
};
jest.mock('@/feature/upload/hooks/use-reverse-geocode', () => ({
  useReverseGeocode: () => ({ data: mockReverseGeocodeData }),
}));

const mockFetchFreshGps = jest.fn();
jest.mock('@/feature/navigation/utils/gps', () => ({
  fetchFreshGpsPosition: (...args: any[]) => mockFetchFreshGps(...args),
  fetchFreshGpsLocation: jest.fn().mockResolvedValue({
    latitude: 10.7769,
    longitude: 106.7009,
    accuracy: 5,
  }),
}));

const mockExtractGpsFile = jest.fn();
jest.mock('@/feature/upload/utils/image-file-gps', () => ({
  extractGpsFromImageFile: (...args: any[]) => mockExtractGpsFile(...args),
}));

const mockExtractGpsExif = jest.fn();
jest.mock('@/feature/upload/utils/image-gps', () => ({
  extractImageGpsCoordinates: (...args: any[]) => mockExtractGpsExif(...args),
}));

jest.mock('@/services/camera-permission', () => ({
  ensureCameraPermission: jest.fn().mockResolvedValue(true),
}));

jest.mock('expo-image-manipulator', () => ({
  manipulateAsync: jest.fn((uri: string) => Promise.resolve({ uri, width: 1280, height: 960 })),
  SaveFormat: { JPEG: 'jpeg', PNG: 'png' },
}));

const mockLaunchLibrary = jest.fn();
jest.mock('expo-image-picker', () => ({
  UIImagePickerPresentationStyle: { PAGE_SHEET: 'pageSheet' },
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: (...args: any[]) => mockLaunchLibrary(...args),
}));

jest.mock('expo-media-library/legacy', () => ({
  MediaType: { photo: 'photo', video: 'video' },
  SortBy: { creationTime: 'creationTime', modificationTime: 'modificationTime' },
  getPermissionsAsync: jest.fn().mockResolvedValue({ status: 'undetermined' }),
  requestPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  getAlbumsAsync: jest.fn().mockResolvedValue([]),
  getAssetsAsync: jest.fn().mockResolvedValue({
    assets: [
      {
        id: 'asset-far',
        filename: 'far.jpg',
        mediaType: 'photo',
        uri: 'file:///far.jpg',
        duration: 0,
        creationTime: 1700000000000,
        modificationTime: 1700000000000,
      },
      {
        id: 'asset-near',
        filename: 'near.jpg',
        mediaType: 'photo',
        uri: 'file:///near.jpg',
        duration: 0,
        creationTime: 1700000000000,
        modificationTime: 1700000000000,
      },
    ],
    endCursor: 'c2',
    hasNextPage: false,
  }),
  getAssetInfoAsync: jest.fn(),
  createAssetAsync: jest.fn(),
}));

jest.mock('expo-file-system/legacy', () => ({
  getInfoAsync: jest.fn().mockResolvedValue({ exists: true, size: 1024 * 100 }),
  readAsStringAsync: jest.fn(),
  EncodingType: { Base64: 'base64' },
}));

import { RecaptureCameraScreen } from '@/feature/work/pages/recapture-camera-screen';

describe('RecaptureCameraScreen branch coverage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Platform.OS = 'android';
    mockIsPending = false;
    mockReverseGeocodeData = {
      roadName: 'Đường Nguyễn Huệ',
      displayAddress: 'Đường Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh',
    };
    mockSearchParams = {
      candidateId: 'cand-abc-1234',
      targetLat: '10.7769',
      targetLon: '106.7009',
      signTitle: 'Biển cấm rẽ trái',
      signCode: 'P.123',
      reason: 'BLURRY',
      note: 'Cần chụp rõ hơn',
      oldSignCropUrl: 'https://cdn.example.com/old.jpg',
    };
    mockFetchFreshGps.mockResolvedValue([106.7009, 10.7769]);
    (globalThis as any).fetch = jest.fn().mockResolvedValue({
      blob: () => Promise.resolve(new Blob(['abc'], { type: 'image/jpeg' })),
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('covers reason fallbacks, far proximity directions via navigateToSign, and back button', async () => {
    mockFetchFreshGps.mockResolvedValue([106.75, 10.82]); // > 100m away
    Platform.OS = 'ios';
    mockReverseGeocodeData = null;
    mockSearchParams = {
      candidateId: '',
      targetLat: '10.7769',
      targetLon: '106.7009',
      reason: 'CUSTOM_UNKNOWN_REASON',
    };

    const screen = await render(<RecaptureCameraScreen />);

    expect(screen.getByText('CUSTOM_UNKNOWN_REASON')).toBeTruthy();
    expect(screen.getByText('Biển báo mới đề xuất')).toBeTruthy();
    expect(screen.getByText('10.77690°, 106.70090°')).toBeTruthy();

    await waitFor(() => {
      expect(screen.getByText('Cần đến gần hơn (< 100m)')).toBeTruthy();
    });

    await act(async () => {
      fireEvent.press(screen.getByLabelText('Chỉ đường tới biển báo'));
    });
    expect(mockNavigateToSign).toHaveBeenCalledWith({
      latitude: 10.7769,
      longitude: 106.7009,
      title: 'Biển báo mới đề xuất',
      subtitle: '10.77690°, 106.70090°',
      signId: '',
      returnPath: '/work/recaptures',
    });

    await act(async () => {
      fireEvent.press(screen.getByLabelText('Quay lại danh sách chụp lại'));
    });
    expect(mockBack).toHaveBeenCalled();
  });

  it('covers iOS library flows (EXIF fallback to file GPS, missing GPS alert, library error alert)', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert');
    Platform.OS = 'ios';

    const screen = await render(<RecaptureCameraScreen />);

    // 1. iOS library pick without GPS in EXIF falls back to file GPS
    mockLaunchLibrary.mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: 'file:///ios-lib.jpg', exif: {} }],
    });
    mockExtractGpsExif.mockReturnValueOnce(null);
    mockExtractGpsFile.mockResolvedValueOnce({ latitude: 10.7769, longitude: 106.7009 });

    await act(async () => {
      fireEvent.press(screen.getByLabelText('Chọn ảnh thực địa'));
    });
    expect(screen.getByText(/GPS từ metadata ảnh/)).toBeTruthy();

    // 2. iOS library pick with missing GPS shows alert
    mockLaunchLibrary.mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: 'file:///ios-no-gps.jpg', exif: {} }],
    });
    mockExtractGpsExif.mockReturnValueOnce(null);
    mockExtractGpsFile.mockResolvedValueOnce(null);
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Đổi ảnh thực địa'));
    });
    expect(alertSpy).toHaveBeenCalledWith('Ảnh không có toạ độ GPS', expect.any(String));

    // 3. iOS library error shows alert
    mockLaunchLibrary.mockRejectedValueOnce(new Error('ios lib err'));
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Đổi ảnh thực địa'));
    });
    expect(alertSpy).toHaveBeenCalledWith('Lỗi', 'Không thể chọn ảnh từ thiết bị.');

    alertSpy.mockRestore();
  });

  it('covers geofence error, permission denied, uriToBlob FileSystem fallback, submit success & failure', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert');

    // Permission denied alert on Android when undetermined and user denies
    (LegacyMediaLibrary.getPermissionsAsync as jest.Mock).mockResolvedValueOnce({
      status: 'undetermined',
    });
    (LegacyMediaLibrary.requestPermissionsAsync as jest.Mock).mockResolvedValueOnce({
      status: 'denied',
    });

    const screen = await render(<RecaptureCameraScreen />);

    await act(async () => {
      fireEvent.press(screen.getByLabelText('Chọn ảnh thực địa'));
    });
    expect(alertSpy).toHaveBeenCalledWith('Cần quyền thư viện ảnh', expect.any(String));

    // Photo picked outside 100m geofence via AndroidGalleryModal
    (LegacyMediaLibrary.getAssetInfoAsync as jest.Mock).mockResolvedValueOnce({
      localUri: 'file:///far.jpg',
      location: { latitude: 10.9, longitude: 106.9 },
    });

    await act(async () => {
      fireEvent.press(screen.getByLabelText('Chọn ảnh thực địa'));
    });
    await waitFor(() => expect(screen.getByLabelText('Chọn far.jpg')).toBeTruthy());
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Chọn far.jpg'));
    });
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Xác nhận chọn 1 tệp'));
    });
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Nộp ảnh chụp lại'));
    });
    expect(alertSpy).toHaveBeenCalledWith('Không đủ điều kiện khoảng cách', expect.any(String));

    // Pick near photo & force fetch failure so uriToBlob falls back to FileSystem.readAsStringAsync
    (LegacyMediaLibrary.getAssetInfoAsync as jest.Mock).mockResolvedValueOnce({
      localUri: 'file:///near.jpg',
      location: { latitude: 10.7769, longitude: 106.7009 },
    });

    await act(async () => {
      fireEvent.press(screen.getByLabelText('Đổi ảnh thực địa'));
    });
    await waitFor(() => expect(screen.getByLabelText('Chọn near.jpg')).toBeTruthy());
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Chọn near.jpg'));
    });
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Xác nhận chọn 1 tệp'));
    });

    (globalThis as any).fetch = jest.fn().mockRejectedValueOnce(new Error('fetch local fail'));
    (FileSystem.readAsStringAsync as jest.Mock).mockResolvedValueOnce(
      Buffer.from('hello').toString('base64'),
    );
    mockSubmitRecapture.mockResolvedValueOnce({ ok: true });

    await act(async () => {
      fireEvent.press(screen.getByLabelText('Nộp ảnh chụp lại'));
    });

    expect(mockSubmitRecapture).toHaveBeenCalledTimes(1);
    const successCall = alertSpy.mock.calls.find((c) => c[0] === 'Nộp thành công');
    expect(successCall).toBeTruthy();
    const okBtn = (successCall?.[2] as any)?.[0];
    okBtn?.onPress?.();
    expect(mockBack).toHaveBeenCalled();

    // Failed submission error alert
    (globalThis as any).fetch = jest.fn().mockResolvedValueOnce({
      blob: () => Promise.resolve(new Blob(['abc'], { type: 'text/plain' })),
    });
    mockSubmitRecapture.mockRejectedValueOnce(new Error('Upload rejected'));
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Nộp ảnh chụp lại'));
    });
    expect(alertSpy).toHaveBeenCalledWith('Nộp thất bại', 'Upload rejected');

    alertSpy.mockRestore();
  });
});
