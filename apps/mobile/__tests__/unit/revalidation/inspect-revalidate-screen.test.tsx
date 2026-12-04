import React from 'react';
import { render, fireEvent, waitFor, act, cleanup } from '@testing-library/react-native';
import {
  InspectRevalidateScreen,
  isCapturedBeforeTaskCreation,
} from '@/feature/revalidation/pages/inspect-revalidate-screen';
import * as navigationGps from '@/feature/navigation/utils/gps';
import * as revalHooks from '@/feature/revalidation/hooks/use-revalidation';
import { useRouter, useLocalSearchParams } from 'expo-router';

// Mocks
jest.mock('expo-router', () => ({
  useRouter: jest.fn(),
  useLocalSearchParams: jest.fn(),
}));

jest.mock('@expo/vector-icons', () => ({
  MaterialCommunityIcons: 'MaterialCommunityIcons',
}));

jest.mock('expo-image', () => ({
  Image: 'Image',
}));

jest.mock('expo-symbols', () => ({
  SymbolView: 'SymbolView',
}));

jest.mock('@/services/camera-permission', () => ({
  ensureCameraPermission: jest.fn(() => Promise.resolve(true)),
}));

jest.mock('@/feature/upload/utils/survey-image', () => ({
  compressAndResizeSurveyImage: jest.fn((uri: string) =>
    Promise.resolve({ uri: `${uri}-downsized.jpg`, width: 1280, height: 960 }),
  ),
}));

jest.mock('expo-file-system/legacy', () => ({
  getInfoAsync: jest.fn(() => Promise.resolve({ exists: true, size: 1024 * 100 })),
}));

jest.mock('expo-image-picker', () => ({
  UIImagePickerPresentationStyle: { PAGE_SHEET: 'pageSheet' },
  getCameraPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true, canAskAgain: true })),
  requestCameraPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true, canAskAgain: true })),
  launchCameraAsync: jest.fn(() =>
    Promise.resolve({
      canceled: false,
      assets: [
        {
          uri: 'file:///data/camera-raw.jpg',
          fileName: 'camera-raw.jpg',
          mimeType: 'image/jpeg',
          exif: { GPSLatitude: 10.7769, GPSLongitude: 106.7009 },
        },
      ],
    }),
  ),
}));

jest.mock('expo-media-library/legacy', () => ({
  createAssetAsync: jest.fn((uri: string) =>
    Promise.resolve({
      id: 'captured-asset-1',
      uri,
      filename: 'camera-raw.jpg',
      mediaType: 'photo',
      creationTime: 1700000000000,
      modificationTime: 1700000000000,
      duration: 0,
    }),
  ),
  getAssetsAsync: jest.fn(() =>
    Promise.resolve({
      assets: [
        {
          id: 'asset-1',
          uri: 'file:///data/gallery-pic.jpg',
          filename: 'gallery-pic.jpg',
          mediaType: 'photo',
          creationTime: 1700000000000,
        },
      ],
      endCursor: null,
      hasNextPage: false,
    }),
  ),
  getAssetInfoAsync: jest.fn((asset) =>
    Promise.resolve({
      id: asset.id,
      uri: asset.uri,
      localUri: asset.uri,
      filename: asset.filename,
      location: { latitude: 10.7769, longitude: 106.7009 },
    }),
  ),
  getAlbumsAsync: jest.fn(() =>
    Promise.resolve([
      { id: 'album-camera', title: 'Camera', assetCount: 10 },
      { id: 'album-download', title: 'Download', assetCount: 4 },
    ]),
  ),
  requestPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted' })),
  MediaType: { photo: 'photo', video: 'video' },
  SortBy: { creationTime: 'creationTime', modificationTime: 'modificationTime' },
}));

jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({
    invalidateQueries: jest.fn(),
  }),
  useQuery: () => ({
    data: null,
    isLoading: false,
  }),
}));

jest.mock('@/feature/upload/hooks/use-reverse-geocode', () => ({
  useReverseGeocode: () => ({
    data: null,
    isLoading: false,
  }),
}));

jest.mock('@/context/session-provider', () => ({
  useSession: () => ({
    session: {
      accessToken: 'test-token',
      account: { id: 'user-1', displayName: 'Surveyor A' },
    },
  }),
}));

jest.mock('@/hooks/use-theme', () => ({
  useTheme: () => ({
    colors: {
      background: '#FFFFFF',
      surface: '#F8FAFC',
      text: '#0F172A',
      textSecondary: '#64748B',
      border: '#E2E8F0',
      primary: '#0671EB',
      success: '#16A34A',
      error: '#EF4444',
      warning: '#F59E0B',
      info: '#3B82F6',
    },
  }),
}));

jest.mock('@/feature/revalidation/hooks/use-revalidation', () => ({
  useSubmitRevalidation: jest.fn(),
  useGetAllRevalidationTasks: jest.fn().mockReturnValue({ data: [] }),
}));

jest.mock('@/feature/navigation/utils/gps', () => ({
  fetchFreshGpsPosition: jest.fn(),
  fetchFreshGpsLocation: jest.fn(),
}));

describe('InspectRevalidateScreen', () => {
  const mockRouter = {
    back: jest.fn(),
    push: jest.fn(),
    replace: jest.fn(),
  };

  const mockSubmitRevalidation = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (useRouter as jest.Mock).mockReturnValue(mockRouter);
    (useLocalSearchParams as jest.Mock).mockReturnValue({
      signId: 'sign-101',
      taskId: 'task-55',
      signCode: 'P.102',
      nameVi: 'Cấm đi ngược chiều',
      latitude: '10.7769',
      longitude: '106.7009',
      freshnessScore: '0.45',
      roadName: 'Đường Nguyễn Huệ, Quận 1',
      imageUrl: 'https://cdn.signmap.site/crops/p102.jpg',
    });
    (revalHooks.useSubmitRevalidation as jest.Mock).mockReturnValue({
      mutateAsync: mockSubmitRevalidation,
    });
  });

  afterEach(async () => {
    cleanup();
  });

  it('renders target sign metadata, code, freshness score and road address', async () => {
    const { getByText, getAllByText } = await render(<InspectRevalidateScreen />);

    expect(getByText('P.102')).toBeTruthy();
    expect(getByText('Cấm đi ngược chiều')).toBeTruthy();
    expect(getAllByText('Đường Nguyễn Huệ, Quận 1').length).toBeGreaterThanOrEqual(1);
  });

  it('navigates back to revalidation map with snap coordinates on header back press', async () => {
    const { getByLabelText } = await render(<InspectRevalidateScreen />);

    const backBtn = getByLabelText('Quay lại bản đồ tái thẩm định');
    await act(async () => {
      fireEvent.press(backBtn);
    });

    expect(mockRouter.replace).toHaveBeenCalledWith(
      expect.objectContaining({
        pathname: '/work/revalidation-map',
        params: expect.objectContaining({
          selectedSignId: 'sign-101',
          snapLat: '10.7769',
          snapLon: '106.7009',
        }),
      }),
    );
  });

  it('uses router.back and prevents double-tap when navigation history exists', async () => {
    const canGoBack = jest.fn(() => true);
    (useRouter as jest.Mock).mockReturnValue({
      ...mockRouter,
      canGoBack,
    });

    const { getByLabelText } = await render(<InspectRevalidateScreen />);

    const backBtn = getByLabelText('Quay lại bản đồ tái thẩm định');
    await act(async () => {
      fireEvent.press(backBtn);
      fireEvent.press(backBtn);
    });

    expect(canGoBack).toHaveBeenCalledTimes(1);
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it('allows user to select different status options (STILL_ACTIVE, REMOVED, CHANGED)', async () => {
    const { getByLabelText } = await render(<InspectRevalidateScreen />);

    const missingOption = getByLabelText('Đã gỡ bỏ');
    await act(async () => {
      fireEvent.press(missingOption);
    });

    const changedOption = getByLabelText('Đã thay đổi');
    await act(async () => {
      fireEvent.press(changedOption);
    });

    const activeOption = getByLabelText('Vẫn hoạt động');
    await act(async () => {
      fireEvent.press(activeOption);
    });

    expect(activeOption).toBeTruthy();
  });

  it('allows user to enter custom surveyor note', async () => {
    const { getByLabelText } = await render(<InspectRevalidateScreen />);

    const noteInput = getByLabelText('Ghi chú của người kiểm tra');
    await act(async () => {
      fireEvent.changeText(noteInput, 'Biển báo rõ ràng, không bị cành cây che');
    });

    expect(noteInput.props.value).toBe('Biển báo rõ ràng, không bị cành cây che');
  });

  async function captureLivePhotoWithoutExifGps(
    getByLabelText: (matcher: any) => any,
  ) {
    const { Platform } = require('react-native');
    const ImagePicker = require('expo-image-picker');
    Platform.OS = 'android';

    (navigationGps.fetchFreshGpsLocation as jest.Mock)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);

    (ImagePicker.launchCameraAsync as jest.Mock).mockResolvedValueOnce({
      canceled: false,
      assets: [
        {
          uri: 'file:///data/camera-no-exif.jpg',
          fileName: 'camera-no-exif.jpg',
          mimeType: 'image/jpeg',
          exif: {},
        },
      ],
    });
    const LegacyMediaLibrary = require('expo-media-library/legacy');
    (LegacyMediaLibrary.getAssetInfoAsync as jest.Mock).mockResolvedValueOnce({
      id: 'captured-asset-1',
      uri: 'file:///data/camera-no-exif.jpg',
      localUri: 'file:///data/camera-no-exif.jpg',
      filename: 'camera-no-exif.jpg',
      location: null,
      exif: null,
    });

    await act(async () => {
      fireEvent.press(getByLabelText('Đã thay đổi'));
    });
    await act(async () => {
      fireEvent.press(getByLabelText(/Chọn ảnh từ thư viện/i));
    });
    await act(async () => {
      fireEvent.press(getByLabelText('Chụp ảnh mới'));
    });
    await act(async () => {
      fireEvent.press(getByLabelText('Xác nhận chọn 1 tệp'));
    });
    (navigationGps.fetchFreshGpsLocation as jest.Mock).mockClear();
  }

  it('fetches fresh GPS position when user requests current location stamp on a live camera capture', async () => {
    const { Platform } = require('react-native');
    const originalOS = Platform.OS;

    try {
      const { getByLabelText } = await render(<InspectRevalidateScreen />);
      await captureLivePhotoWithoutExifGps(getByLabelText);

      (navigationGps.fetchFreshGpsLocation as jest.Mock).mockResolvedValueOnce({
        latitude: 10.7769,
        longitude: 106.7009,
        accuracy: 5,
        heading: 0,
      });

      const gpsStampBtn = getByLabelText('Sử dụng GPS thiết bị hiện tại');
      await act(async () => {
        fireEvent.press(gpsStampBtn);
      });

      expect(navigationGps.fetchFreshGpsLocation).toHaveBeenCalledTimes(1);
    } finally {
      Platform.OS = originalOS;
    }
  });

  it('requires selecting status first and prompts for media upload only when CHANGED is selected', async () => {
    const { getByLabelText, getByText, queryByLabelText } = await render(
      <InspectRevalidateScreen />,
    );

    // Status is required first; uploader is hidden until CHANGED is selected
    expect(getByText('Vui lòng chọn kết luận tái thẩm định')).toBeTruthy();
    expect(queryByLabelText(/Chọn ảnh từ thư viện/i)).toBeNull();

    await act(async () => {
      fireEvent.press(getByLabelText('Vẫn hoạt động'));
    });
    expect(queryByLabelText(/Chọn ảnh từ thư viện/i)).toBeNull();

    await act(async () => {
      fireEvent.press(getByLabelText('Đã thay đổi'));
    });
    expect(getByLabelText(/Chọn ảnh từ thư viện/i)).toBeTruthy();
    expect(getByText('Tải lên ảnh hoặc video bằng chứng')).toBeTruthy();
  });

  it('enforces on-site device GPS (<= 50m) for STILL_ACTIVE and submits without requiring media upload', async () => {
    (navigationGps.fetchFreshGpsLocation as jest.Mock).mockResolvedValueOnce({
      latitude: 10.7769,
      longitude: 106.7009,
      accuracy: 6,
      heading: 90,
    });
    mockSubmitRevalidation.mockResolvedValueOnce({ id: 'ev-still-active' });

    const { getByLabelText, getByText, queryByLabelText } = await render(
      <InspectRevalidateScreen />,
    );

    await act(async () => {
      fireEvent.press(getByLabelText('Vẫn hoạt động'));
    });
    expect(queryByLabelText(/Chọn ảnh từ thư viện/i)).toBeNull();

    await waitFor(() => {
      expect(getByText('Gửi kết quả tái thẩm định')).toBeTruthy();
    });

    await act(async () => {
      fireEvent.press(getByText('Gửi kết quả tái thẩm định'));
    });

    expect(mockSubmitRevalidation).toHaveBeenCalledWith(
      expect.objectContaining({
        taskIdOrSignId: 'task-55',
        data: expect.objectContaining({
          evidenceType: 'STILL_ACTIVE',
          latitude: 10.7769,
          longitude: 106.7009,
          isLiveCapture: true,
        }),
        mediaFile: undefined,
      }),
    );
  });

  it('displays proximity distance and prevents submit when location is too far (> 50m)', async () => {
    const { Platform } = require('react-native');
    const originalOS = Platform.OS;

    try {
      const { getByLabelText, getByText } = await render(<InspectRevalidateScreen />);
      await captureLivePhotoWithoutExifGps(getByLabelText);

      // 10.7900, 106.7009 is ~1.4km away (> 50m)
      (navigationGps.fetchFreshGpsLocation as jest.Mock).mockResolvedValueOnce({
        latitude: 10.79,
        longitude: 106.7009,
        accuracy: 5,
        heading: 0,
      });

      const gpsStampBtn = getByLabelText('Sử dụng GPS thiết bị hiện tại');
      await act(async () => {
        fireEvent.press(gpsStampBtn);
      });

      await waitFor(() => {
        expect(getByText(/Cách vị trí biển báo cũ/i)).toBeTruthy();
        const alertMsg = getByText(/Tối đa cho phép 50m/i);
        expect(alertMsg).toBeTruthy();
        expect(alertMsg.props.accessibilityRole).toBe('alert');
      });
    } finally {
      Platform.OS = originalOS;
    }
  });

  it('downsizes captured photo before submitting revalidation evidence', async () => {
    const { Platform } = require('react-native');
    const originalOS = Platform.OS;
    Platform.OS = 'android';

    try {
      const { getByLabelText, getByText } = await render(<InspectRevalidateScreen />);

      // 1. Select CHANGED status option (only CHANGED reveals photo uploader)
      const changedOption = getByLabelText('Đã thay đổi');
      await act(async () => {
        fireEvent.press(changedOption);
      });

      // 2. Open Android gallery modal
      const pickBtn = getByLabelText(/Chọn ảnh từ thư viện/i);
      await act(async () => {
        fireEvent.press(pickBtn);
      });

      // 3. Tap camera tile inside gallery modal and confirm selection
      const cameraBtn = getByLabelText('Chụp ảnh mới');
      await act(async () => {
        fireEvent.press(cameraBtn);
      });
      await act(async () => {
        fireEvent.press(getByLabelText('Xác nhận chọn 1 tệp'));
      });

      // Verify compressAndResizeSurveyImage was invoked on raw camera URI
      const surveyImageUtils = require('@/feature/upload/utils/survey-image');
      expect(surveyImageUtils.compressAndResizeSurveyImage).toHaveBeenCalledWith('file:///data/camera-raw.jpg');

      // 4. Submit evidence
      const submitBtn = getByText('Gửi bằng chứng tái thẩm định');
      await act(async () => {
        fireEvent.press(submitBtn);
      });

      expect(mockSubmitRevalidation).toHaveBeenCalledWith(
        expect.objectContaining({
          taskIdOrSignId: 'task-55',
          data: expect.objectContaining({
            confirmedSignId: 'sign-101',
            evidenceType: 'CHANGED',
          }),
          mediaFile: expect.objectContaining({
            fileName: expect.stringMatching(/camera-raw\.jpg$/),
          }),
        }),
      );
    } finally {
      Platform.OS = originalOS;
    }
  });

  it('handles GPS errors and displays message when acquiring live location', async () => {
    const { Platform } = require('react-native');
    const originalOS = Platform.OS;

    try {
      const { getByLabelText, getByText } = await render(<InspectRevalidateScreen />);
      await captureLivePhotoWithoutExifGps(getByLabelText);

      (navigationGps.fetchFreshGpsLocation as jest.Mock)
        .mockResolvedValueOnce(null)
        .mockRejectedValueOnce(new Error('GPS Timeout'));

      const gpsStampBtn = getByLabelText('Sử dụng GPS thiết bị hiện tại');
      await act(async () => {
        fireEvent.press(gpsStampBtn);
      });

      expect(getByText(/Không thể lấy tọa độ GPS hiện tại/i)).toBeTruthy();

      // Now test rejection
      await act(async () => {
        fireEvent.press(gpsStampBtn);
      });

      expect(getByText(/Không thể lấy vị trí GPS hiện tại/i)).toBeTruthy();
    } finally {
      Platform.OS = originalOS;
    }
  });

  it('prevents device GPS override on library photos, sends isLiveCapture=false, and blocks photos captured before task creation', async () => {
    const { Platform } = require('react-native');
    const LegacyMediaLibrary = require('expo-media-library/legacy');
    const originalOS = Platform.OS;
    Platform.OS = 'android';

    (useLocalSearchParams as jest.Mock).mockReturnValue({
      signId: 'sign-101',
      taskId: 'task-55',
      signCode: 'P.102',
      nameVi: 'Cấm đi ngược chiều',
      latitude: '10.835812',
      longitude: '106.80893',
      taskCreatedAt: '2026-12-04T07:00:00.015Z',
      freshnessScore: '0.45',
    });

    // Helper check
    expect(
      isCapturedBeforeTaskCreation('2026-12-04T06:59:00.000Z', '2026-12-04T07:00:00.015Z'),
    ).toBe(true);
    expect(
      isCapturedBeforeTaskCreation('2026-12-04T07:05:00.000Z', '2026-12-04T07:00:00.015Z'),
    ).toBe(false);

    try {
      // 1. Library photo missing EXIF GPS -> does not show device GPS override button
      (LegacyMediaLibrary.getAssetsAsync as jest.Mock).mockResolvedValueOnce({
        assets: [
          {
            id: 'lib-no-gps',
            uri: 'file:///data/lib-no-gps.jpg',
            filename: 'lib-no-gps.jpg',
            mediaType: 'photo',
            creationTime: new Date('2026-12-04T08:00:00.000Z').getTime(),
          },
        ],
        endCursor: null,
        hasNextPage: false,
      });
      (LegacyMediaLibrary.getAssetInfoAsync as jest.Mock).mockResolvedValueOnce({
        id: 'lib-no-gps',
        uri: 'file:///data/lib-no-gps.jpg',
        localUri: 'file:///data/lib-no-gps.jpg',
        location: null,
        exif: null,
      });

      const { getByLabelText, getByText, queryByLabelText } = await render(
        <InspectRevalidateScreen />,
      );

      await act(async () => {
        fireEvent.press(getByLabelText('Đã thay đổi'));
      });
      await act(async () => {
        fireEvent.press(getByLabelText(/Chọn ảnh từ thư viện/i));
      });
      await act(async () => {
        fireEvent.press(getByLabelText('Chọn lib-no-gps.jpg'));
      });
      await act(async () => {
        fireEvent.press(getByLabelText('Xác nhận chọn 1 tệp'));
      });

      expect(getByText('Ảnh thư viện thiếu tọa độ EXIF GPS')).toBeTruthy();
      expect(queryByLabelText('Sử dụng GPS thiết bị hiện tại')).toBeNull();

      // 2. Library photo captured BEFORE task creation -> blocks submission
      (LegacyMediaLibrary.getAssetsAsync as jest.Mock).mockResolvedValueOnce({
        assets: [
          {
            id: 'lib-old',
            uri: 'file:///data/lib-old.jpg',
            filename: 'lib-old.jpg',
            mediaType: 'photo',
            creationTime: new Date('2026-12-03T10:00:00.000Z').getTime(),
          },
        ],
        endCursor: null,
        hasNextPage: false,
      });
      (LegacyMediaLibrary.getAssetInfoAsync as jest.Mock).mockResolvedValueOnce({
        id: 'lib-old',
        uri: 'file:///data/lib-old.jpg',
        localUri: 'file:///data/lib-old.jpg',
        location: { latitude: 10.835812, longitude: 106.80893 },
      });

      await act(async () => {
        fireEvent.press(getByLabelText(/Đổi tệp đã chọn/i));
      });
      await act(async () => {
        fireEvent.press(getByLabelText('Chọn lib-old.jpg'));
      });
      await act(async () => {
        fireEvent.press(getByLabelText('Xác nhận chọn 1 tệp'));
      });

      expect(getByText(/Ảnh được chụp trước thời điểm tạo nhiệm vụ/i)).toBeTruthy();
      expect(getByLabelText('Ảnh chụp trước khi nhiệm vụ được tạo').props.accessibilityState?.disabled).toBe(true);

      // 3. Valid library photo captured AFTER task creation within 50m -> submits with isLiveCapture: false
      (LegacyMediaLibrary.getAssetsAsync as jest.Mock).mockResolvedValueOnce({
        assets: [
          {
            id: 'lib-fresh',
            uri: 'file:///data/lib-fresh.jpg',
            filename: 'lib-fresh.jpg',
            mediaType: 'photo',
            creationTime: new Date('2026-12-04T07:30:00.000Z').getTime(),
          },
        ],
        endCursor: null,
        hasNextPage: false,
      });
      (LegacyMediaLibrary.getAssetInfoAsync as jest.Mock).mockResolvedValueOnce({
        id: 'lib-fresh',
        uri: 'file:///data/lib-fresh.jpg',
        localUri: 'file:///data/lib-fresh.jpg',
        location: { latitude: 10.835812, longitude: 106.80893 },
      });

      await act(async () => {
        fireEvent.press(getByLabelText(/Đổi tệp đã chọn/i));
      });
      await act(async () => {
        fireEvent.press(getByLabelText('Chọn lib-fresh.jpg'));
      });
      await act(async () => {
        fireEvent.press(getByLabelText('Xác nhận chọn 1 tệp'));
      });
      await act(async () => {
        fireEvent.press(getByText('Gửi bằng chứng tái thẩm định'));
      });

      expect(mockSubmitRevalidation).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            isLiveCapture: false,
            capturedAt: '2026-12-04T07:30:00.000Z',
          }),
        }),
      );
    } finally {
      Platform.OS = originalOS;
    }
  });

  it('shows permission error when media library permission is denied', async () => {
    const LegacyMediaLibrary = require('expo-media-library/legacy');
    (LegacyMediaLibrary.requestPermissionsAsync as jest.Mock).mockResolvedValueOnce({ status: 'denied' });

    const { Platform } = require('react-native');
    const originalOS = Platform.OS;
    Platform.OS = 'android';

    try {
      const { getByLabelText, getByText } = await render(<InspectRevalidateScreen />);

      await act(async () => {
        fireEvent.press(getByLabelText('Đã thay đổi'));
      });

      const pickBtn = getByLabelText(/Chọn ảnh từ thư viện/i);
      await act(async () => {
        fireEvent.press(pickBtn);
      });

      expect(getByText(/Cần cấp quyền truy cập thư viện phương tiện để chọn ảnh/i)).toBeTruthy();
    } finally {
      Platform.OS = originalOS;
    }
  });

  it('handles submitRevalidation rejection and displays submit error', async () => {
    mockSubmitRevalidation.mockRejectedValueOnce(new Error('Network error 500'));

    const { Platform } = require('react-native');
    const originalOS = Platform.OS;
    Platform.OS = 'android';

    try {
      const { getByLabelText, getByText } = await render(<InspectRevalidateScreen />);

      // Select CHANGED status option
      await act(async () => {
        fireEvent.press(getByLabelText('Đã thay đổi'));
      });

      // Open Android gallery modal and tap camera
      await act(async () => {
        fireEvent.press(getByLabelText(/Chọn ảnh từ thư viện/i));
      });
      await act(async () => {
        fireEvent.press(getByLabelText('Chụp ảnh mới'));
      });
      await act(async () => {
        fireEvent.press(getByLabelText('Xác nhận chọn 1 tệp'));
      });

      // Submit
      await act(async () => {
        fireEvent.press(getByText('Gửi bằng chứng tái thẩm định'));
      });

      expect(mockSubmitRevalidation).toHaveBeenCalled();
      expect(getByText('Network error 500')).toBeTruthy();
    } finally {
      Platform.OS = originalOS;
    }
  });

  it('supports album filtering, X close button, and backdrop dismiss in Android gallery modal', async () => {
    const LegacyMediaLibrary = require('expo-media-library/legacy');
    const { Platform } = require('react-native');
    const originalOS = Platform.OS;
    Platform.OS = 'android';

    try {
      const { getByLabelText, getByTestId, queryByText } = await render(
        <InspectRevalidateScreen />,
      );

      await act(async () => {
        fireEvent.press(getByLabelText('Đã thay đổi'));
      });
      await act(async () => {
        fireEvent.press(getByLabelText(/Chọn ảnh từ thư viện/i));
      });

      await waitFor(() => {
        expect(getByLabelText('Album Camera')).toBeTruthy();
        expect(getByLabelText('Album Download')).toBeTruthy();
      });

      expect(queryByText('Đóng')).toBeNull();

      await act(async () => {
        fireEvent.press(getByLabelText('Album Camera'));
      });

      expect(LegacyMediaLibrary.getAssetsAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          album: 'album-camera',
        }),
      );

      await act(async () => {
        fireEvent.press(getByLabelText('Tất cả ảnh và video'));
      });

      expect(LegacyMediaLibrary.getAssetsAsync).toHaveBeenLastCalledWith(
        expect.not.objectContaining({
          album: expect.anything(),
        }),
      );

      // Tap outside backdrop closes the modal
      await act(async () => {
        fireEvent.press(getByTestId('gallery-backdrop'));
      });

      await waitFor(() => {
        expect(queryByText('Chọn ảnh hoặc video')).toBeNull();
      });

      // Re-open and close with X button
      await act(async () => {
        fireEvent.press(getByLabelText(/Chọn ảnh từ thư viện/i));
      });

      await waitFor(() => {
        expect(getByTestId('gallery-close-button')).toBeTruthy();
      });

      await act(async () => {
        fireEvent.press(getByTestId('gallery-close-button'));
      });

      await waitFor(() => {
        expect(queryByText('Chọn ảnh hoặc video')).toBeNull();
      });
    } finally {
      Platform.OS = originalOS;
    }
  });
});
