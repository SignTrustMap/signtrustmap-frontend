import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system/legacy';
import * as Linking from 'expo-linking';
import { requireOptionalNativeModule } from 'expo-modules-core';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Rounded, Spacing } from '@/constants/theme';

type ExpoVideoModule = typeof import('expo-video');

/**
 * Checks whether expo-video can be safely loaded in the current runtime.
 * Web uses HTML5 video directly; native requires the ExpoVideo native module
 * to be compiled into the app binary.
 */
export function isExpoVideoAvailable(): boolean {
  if (Platform.OS === 'web') return true;
  try {
    return Boolean(requireOptionalNativeModule('ExpoVideo'));
  } catch {
    return false;
  }
}

export function getExpoVideoModule(): ExpoVideoModule | null {
  if (!isExpoVideoAvailable()) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-video') as ExpoVideoModule;
  } catch {
    return null;
  }
}

/**
 * Opens a local (file://, content://) or remote (http/https) video URI using
 * an external system viewer or browser when in-app native playback is unavailable.
 */
export async function openVideoWithExternalFallback(url: string): Promise<void> {
  if (!url) return;

  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') {
      window.open(url, '_blank');
    }
    return;
  }

  if (url.startsWith('file://') || url.startsWith('content://')) {
    let targetUri = url;
    if (url.startsWith('file://')) {
      try {
        targetUri = await FileSystem.getContentUriAsync(url);
      } catch {
        targetUri = url;
      }
    }
    try {
      await Linking.openURL(targetUri);
      return;
    } catch {
      throw new Error(
        'Trình phát video nội bộ chưa khả dụng trên bản build này. Vui lòng build lại APK Android.',
      );
    }
  }

  try {
    await WebBrowser.openBrowserAsync(url, {
      presentationStyle: WebBrowser.WebBrowserPresentationStyle.FULL_SCREEN,
      toolbarColor: '#0F172A',
    });
  } catch {
    try {
      await Linking.openURL(url);
    } catch {
      throw new Error('Không thể mở liên kết video trên thiết bị này.');
    }
  }
}

type VideoSurfaceProps = {
  expoVideo: ExpoVideoModule;
  url: string;
};

function InlineExpoVideoPlayer({ expoVideo, url }: VideoSurfaceProps) {
  const { VideoView, useVideoPlayer } = expoVideo;
  const player = useVideoPlayer(url, (instance) => {
    instance.muted = true;
    instance.loop = false;
  });

  return (
    <VideoView
      contentFit="cover"
      nativeControls={false}
      player={player}
      style={StyleSheet.absoluteFill}
      surfaceType="textureView"
    />
  );
}

export type SurveyVideoThumbnailSurfaceProps = {
  url?: string;
};

/**
 * Renders an inline paused first-frame video surface when expo-video is available.
 * Returns null when native expo-video is not compiled into the binary so callers can
 * continue showing their fallback icon/poster without crashing.
 */
export function SurveyVideoThumbnailSurface({ url }: SurveyVideoThumbnailSurfaceProps) {
  const expoVideo = url ? getExpoVideoModule() : null;
  if (!expoVideo || !url) return null;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <InlineExpoVideoPlayer expoVideo={expoVideo} url={url} />
    </View>
  );
}

function ModalExpoVideoPlayer({
  expoVideo,
  onExternalFallback,
  url,
}: VideoSurfaceProps & { onExternalFallback: () => void }) {
  const { VideoView, useVideoPlayer } = expoVideo;
  const player = useVideoPlayer(url, (instance) => {
    instance.loop = false;
    instance.play();
  });
  const [status, setStatus] = useState<'idle' | 'loading' | 'readyToPlay' | 'error'>(
    () => player.status ?? 'loading',
  );
  const [errorText, setErrorText] = useState<string>();

  useEffect(() => {
    const sub = player.addListener('statusChange', (payload) => {
      setStatus(payload.status);
      if (payload.error?.message) {
        setErrorText(payload.error.message);
      }
    });
    return () => {
      sub.remove();
    };
  }, [player]);

  return (
    <View style={styles.playerStage}>
      <VideoView
        contentFit="contain"
        fullscreenOptions={{ enable: true }}
        nativeControls
        player={player}
        style={styles.modalVideo}
        surfaceType="surfaceView"
      />
      {status === 'loading' ? (
        <View pointerEvents="none" style={styles.statusOverlay}>
          <ActivityIndicator color="#FFFFFF" size="large" />
          <Text style={styles.statusText}>Đang tải video...</Text>
        </View>
      ) : null}
      {status === 'error' ? (
        <View style={styles.errorOverlay}>
          <MaterialCommunityIcons color="#F87171" name="alert-circle-outline" size={36} />
          <Text style={styles.errorTitle}>Không thể phát video trong ứng dụng</Text>
          {errorText ? <Text style={styles.errorDetail}>{errorText}</Text> : null}
          <Pressable
            accessibilityLabel="Mở video bằng ứng dụng ngoài"
            accessibilityRole="button"
            onPress={onExternalFallback}
            style={styles.externalButton}
          >
            <MaterialCommunityIcons color="#FFFFFF" name="open-in-new" size={18} />
            <Text style={styles.externalButtonText}>Mở bằng trình phát ngoài</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

export type SurveyVideoModalProps = {
  visible: boolean;
  url?: string;
  title?: string;
  onClose: () => void;
};

/**
 * Full-screen modal player for previewing local draft videos and remote survey recordings.
 */
export function SurveyVideoModal({ visible, url, title, onClose }: SurveyVideoModalProps) {
  const expoVideo = getExpoVideoModule();

  const handleExternalOpen = () => {
    if (!url) return;
    void openVideoWithExternalFallback(url).catch(() => {
      // Ignore unhandled rejection when no external handler exists on device
    });
  };

  return (
    <Modal
      animationType="fade"
      onRequestClose={onClose}
      transparent
      visible={visible && Boolean(url)}
    >
      <View style={styles.backdrop}>
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.headerBar}>
            <Text numberOfLines={1} style={styles.headerTitle}>
              {title || 'Xem trước video khảo sát'}
            </Text>
            <Pressable
              accessibilityLabel="Đóng trình phát video"
              accessibilityRole="button"
              onPress={onClose}
              style={styles.headerIconButton}
            >
              <MaterialCommunityIcons color="#FFFFFF" name="close" size={24} />
            </Pressable>
          </View>

          {url && expoVideo ? (
            <ModalExpoVideoPlayer
              expoVideo={expoVideo}
              onExternalFallback={handleExternalOpen}
              url={url}
            />
          ) : url ? (
            <View style={styles.errorOverlay}>
              <MaterialCommunityIcons color="#FFFFFF" name="video-outline" size={44} />
              <Text style={styles.errorTitle}>
                Bản dựng hiện tại chưa tích hợp trình phát video nội bộ
              </Text>
              <Pressable
                accessibilityLabel="Mở video bằng ứng dụng ngoài"
                accessibilityRole="button"
                onPress={handleExternalOpen}
                style={styles.externalButton}
              >
                <MaterialCommunityIcons color="#FFFFFF" name="open-in-new" size={18} />
                <Text style={styles.externalButtonText}>Mở bằng trình phát ngoài</Text>
              </Pressable>
            </View>
          ) : null}
        </SafeAreaView>
      </View>
    </Modal>
  );
}

/**
 * Shared controller for opening in-app video preview modals with external player fallback.
 */
export function useVideoPreviewModal() {
  const [videoModalUrl, setVideoModalUrl] = useState<string>();
  const [videoModalTitle, setVideoModalTitle] = useState<string>();
  const [videoOpenError, setVideoOpenError] = useState<string>();

  const openVideoPreview = async (url?: string, title?: string) => {
    if (!url) return;
    setVideoOpenError(undefined);
    if (isExpoVideoAvailable()) {
      setVideoModalTitle(title);
      setVideoModalUrl(url);
      return;
    }
    try {
      await openVideoWithExternalFallback(url);
    } catch (err) {
      setVideoOpenError(
        err instanceof Error && err.message
          ? err.message
          : 'Không thể phát video trên thiết bị này.',
      );
    }
  };

  const closeVideoPreview = () => {
    setVideoModalUrl(undefined);
    setVideoModalTitle(undefined);
  };

  return {
    videoModalUrl,
    videoModalTitle,
    videoOpenError,
    setVideoOpenError,
    openVideoPreview,
    closeVideoPreview,
  };
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: '#020617',
  },
  safeArea: {
    flex: 1,
    justifyContent: 'space-between',
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    gap: Spacing.two,
  },
  headerTitle: {
    flex: 1,
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '700',
  },
  headerIconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playerStage: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.two,
    paddingBottom: Spacing.four,
  },
  modalVideo: {
    width: '100%',
    height: '100%',
  },
  statusOverlay: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    borderRadius: Rounded.lg,
  },
  statusText: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '600',
  },
  errorOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
  },
  errorTitle: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  errorDetail: {
    color: '#CBD5E1',
    fontSize: 12,
    textAlign: 'center',
  },
  externalButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#2563EB',
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
    borderRadius: Rounded.md,
    marginTop: Spacing.one,
  },
  externalButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
