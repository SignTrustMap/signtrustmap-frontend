import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render } from '@testing-library/react-native';
import { Platform } from 'react-native';

const mockGetContentUriAsync = jest.fn();
const mockOpenURL = jest.fn();
const mockOpenBrowserAsync = jest.fn();

const mockPlayerPlay = jest.fn();
const mockListenerRemove = jest.fn();
let statusChangeHandler: ((payload: { status: string; error?: { message: string } }) => void) | null = null;
const mockPlayer = {
  muted: false,
  loop: false,
  status: 'readyToPlay',
  play: mockPlayerPlay,
  addListener: jest.fn((event: string, cb: any) => {
    if (event === 'statusChange') {
      statusChangeHandler = cb;
    }
    return { remove: mockListenerRemove };
  }),
};

jest.mock('expo-file-system/legacy', () => ({
  getContentUriAsync: (...args: any[]) => mockGetContentUriAsync(...args),
}));

jest.mock('expo-linking', () => ({
  openURL: (...args: any[]) => mockOpenURL(...args),
}));

jest.mock('react-native-safe-area-context', () => {
  const { View: RNView } = require('react-native');
  return {
    SafeAreaView: ({ children, ...props }: any) => <RNView {...props}>{children}</RNView>,
    SafeAreaProvider: ({ children }: any) => children,
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});

jest.mock('expo-modules-core', () => {
  const actual = jest.requireActual('expo-modules-core');
  return {
    ...actual,
    requireOptionalNativeModule: (name: string) => {
      if (name === 'ExpoVideo') {
        return (globalThis as any).__MOCK_EXPO_VIDEO__ ?? null;
      }
      return actual.requireOptionalNativeModule(name);
    },
  };
});

jest.mock('expo-web-browser', () => ({
  WebBrowserPresentationStyle: { FULL_SCREEN: 'fullScreen' },
  openBrowserAsync: (...args: any[]) => mockOpenBrowserAsync(...args),
}));

jest.mock('expo-video', () => {
  const { View: RNView } = require('react-native');
  return {
    VideoView: (props: any) => <RNView testID="expo-video-view" {...props} />,
    useVideoPlayer: (_source: any, setup?: (player: any) => void) => {
      if (setup) setup(mockPlayer);
      return mockPlayer;
    },
  };
});

import {
  isExpoVideoAvailable,
  openVideoWithExternalFallback,
  SurveyVideoModal,
  SurveyVideoThumbnailSurface,
} from '@/feature/upload/components/survey-video-player';
import { SurveyRecordDetailsScreen } from '@/feature/upload/pages/survey-record-details-screen';
import { SurveySubmissionDetailsScreen } from '@/feature/upload/pages/survey-submission-details-screen';

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn(), push: jest.fn(), replace: jest.fn() }),
  useLocalSearchParams: () => ({
    imageUri: 'file:///survey-preview.mp4',
    imageName: 'survey-preview.mp4',
    imageMimeType: 'video/mp4',
    startLat: '10.7769',
    startLon: '106.7009',
    duration: '60',
    capturedAt: new Date(Date.now() - 60_000).toISOString(),
  }),
}));

jest.mock('expo-clipboard', () => ({
  setStringAsync: jest.fn().mockResolvedValue(true),
}));

jest.mock('@/context/session-provider', () => ({
  useSession: () => ({
    session: { accessToken: 'tok', account: { id: 'usr-1' }, user: { id: 'usr-1' } },
  }),
}));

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
    neutral: '#F1F5F9',
  }),
}));

jest.mock('@/feature/navigation/components/navigation-map-view', () => {
  const { View: RNView } = require('react-native');
  return {
    NavigationMapView: (props: any) => <RNView testID="mock-map-view" {...props} />,
  };
});

jest.mock('@/feature/upload/hooks/use-reverse-geocode', () => ({
  useReverseGeocode: () => ({ data: { displayAddress: 'Quận 1, TP.HCM' }, isLoading: false }),
}));

jest.mock('@/feature/upload/hooks/use-save-survey-draft', () => ({
  readDraftImage: jest.fn().mockResolvedValue(undefined),
  updateDraftCoordinates: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('@/feature/upload/hooks/use-survey-submission', () => ({
  useCreateSurveySubmission: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useInitializeSurveyUpload: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useUploadSurveyChunk: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useCompleteSurveyUpload: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useGetMySubmissions: () => ({ data: null, refetch: jest.fn() }),
  useGetSurveySubmissionStatus: (id?: string) =>
    id === 'sub-hist-video'
      ? {
          data: {
            submission: {
              id: 'sub-hist-video',
              submissionType: 'VIDEO_GPX',
              status: 'COMPLETED',
              createdAt: '2026-11-01T10:00:00.000Z',
              mediaFiles: [
                {
                  id: 'mv-1',
                  mediaType: 'VIDEO',
                  fileUrl: 'stm-raw-videos/sub-hist-video/survey.mp4',
                  fileName: 'survey.mp4',
                },
              ],
            },
            mediaFiles: [
              {
                id: 'mv-1',
                mediaType: 'VIDEO',
                fileUrl: 'stm-raw-videos/sub-hist-video/survey.mp4',
                fileName: 'survey.mp4',
              },
            ],
            candidates: [],
          },
          isLoading: false,
          refetch: jest.fn(),
        }
      : { data: undefined, isLoading: false, refetch: jest.fn() },
  useUpdateSurveySubmission: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useSubmitSurveySubmission: () => ({ mutateAsync: jest.fn(), isPending: false }),
}));

describe('SurveyVideoPlayer & video preview integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Platform.OS = 'android';
    statusChangeHandler = null;
    mockPlayer.status = 'readyToPlay';
    (globalThis as any).__MOCK_EXPO_VIDEO__ = {};
    mockGetContentUriAsync.mockResolvedValue('content://com.signtrustmap.app.provider/video.mp4');
    mockOpenURL.mockResolvedValue(undefined);
    mockOpenBrowserAsync.mockResolvedValue({ type: 'dismiss' });
  });

  afterEach(() => {
    delete (globalThis as any).__MOCK_EXPO_VIDEO__;
    cleanup();
  });

  it('detects ExpoVideo availability and handles external fallbacks for file/content/http/web URIs', async () => {
    expect(isExpoVideoAvailable()).toBe(true);
    (globalThis as any).__MOCK_EXPO_VIDEO__ = null;
    expect(isExpoVideoAvailable()).toBe(false);

    await openVideoWithExternalFallback('file:///storage/emulated/0/v.mp4');
    expect(mockGetContentUriAsync).toHaveBeenCalledWith('file:///storage/emulated/0/v.mp4');
    expect(mockOpenURL).toHaveBeenCalledWith('content://com.signtrustmap.app.provider/video.mp4');

    await openVideoWithExternalFallback('content://media/external/video/12');
    expect(mockOpenURL).toHaveBeenCalledWith('content://media/external/video/12');

    await openVideoWithExternalFallback('https://s3.signmap.site/stm-raw-videos/v.mp4');
    expect(mockOpenBrowserAsync).toHaveBeenCalledWith(
      'https://s3.signmap.site/stm-raw-videos/v.mp4',
      expect.any(Object),
    );
  });

  it('renders inline video thumbnail and modal player when ExpoVideo is available, and shows external fallback on error', async () => {
    const thumb = await render(
      <SurveyVideoThumbnailSurface url="file:///survey-preview.mp4" />,
    );
    expect(thumb.getByTestId('expo-video-view')).toBeTruthy();

    const onClose = jest.fn();
    const modal = await render(
      <SurveyVideoModal
        onClose={onClose}
        title="survey.mp4"
        url="https://s3.signmap.site/stm-raw-videos/survey.mp4"
        visible
      />,
    );

    expect(modal.getByTestId('expo-video-view')).toBeTruthy();
    expect(mockPlayerPlay).toHaveBeenCalled();

    await act(async () => {
      statusChangeHandler?.({ status: 'error', error: { message: 'Codec unsupported' } });
    });
    expect(modal.getByText('Không thể phát video trong ứng dụng')).toBeTruthy();

    await act(async () => {
      fireEvent.press(modal.getByText('Mở bằng trình phát ngoài'));
    });
    expect(mockOpenBrowserAsync).toHaveBeenCalled();

    await act(async () => {
      fireEvent.press(modal.getByLabelText('Đóng trình phát video'));
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('previews video inside SurveyRecordDetailsScreen (submission details)', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const screen = await render(
      <QueryClientProvider client={queryClient}>
        <SurveyRecordDetailsScreen />
      </QueryClientProvider>,
    );

    expect(screen.queryByText('Xem trước video')).toBeNull();
    expect(screen.getByLabelText('Xem trước video khảo sát')).toBeTruthy();
    expect(screen.getByTestId('expo-video-view')).toBeTruthy();

    await act(async () => {
      fireEvent.press(screen.getByLabelText('Xem trước video khảo sát'));
    });

    expect(screen.getByLabelText('Đóng trình phát video')).toBeTruthy();
  });

  it('previews video inside SurveySubmissionDetailsScreen (history details)', async () => {
    const screen = await render(
      <SurveySubmissionDetailsScreen submissionId="sub-hist-video" />,
    );

    expect(screen.getByTestId('expo-video-view')).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Phát video khảo sát'));
    });

    expect(screen.getByLabelText('Đóng trình phát video')).toBeTruthy();
  });
});
