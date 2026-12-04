import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SymbolView } from 'expo-symbols';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';

import {
  CANNOT_OPEN_MEDIA_LIBRARY_MESSAGE,
  COORDINATES_REQUIRED_EVIDENCE_MESSAGE,
  COULD_NOT_ACQUIRE_GPS_MESSAGE,
  IMAGE_SIZE_EXCEEDED_MESSAGE,
  MEDIA_LIBRARY_PERMISSION_REQUIRED_PHOTOS_MESSAGE,
  SUBMIT_EVIDENCE_FAILED_MESSAGE,
  UNABLE_TO_GET_GPS_LOCATION_MESSAGE,
  VIDEO_SIZE_EXCEEDED_MESSAGE,
} from '@/constants/message';

import { AppButton } from '@/components/button';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useSession } from '@/context/session-provider';
import { AndroidGalleryModal } from '@/feature/upload/components/android-gallery-modal';
import type { SelectedSurveyMedia } from '@/feature/upload/types/survey-media';
import type { ImageGpsCoordinates } from '@/feature/upload/utils/image-gps';
import {
  captureTimeFromExif,
  extractSelectedAssetGps,
} from '@/feature/upload/utils/selected-asset-gps';
import { extractVideoMetadataAsync } from '@/feature/upload/utils/video-gps';
import { compressAndResizeSurveyImage } from '@/feature/upload/utils/survey-image';
import { ensureMediaLibraryPermission } from '@/services/media-library-permission';
import {
  MAX_SURVEY_IMAGE_SIZE_BYTES,
  MAX_SURVEY_VIDEO_SIZE_BYTES,
  getVideoFileSizeBytes,
} from '@/feature/upload/utils/video-processor';
import { fetchFreshGpsLocation } from '@/feature/navigation/utils/gps';
import { checkInRevalidationTask, resolveS3Url } from '@/api/revalidation/revalidation';
import {
  useGetAllRevalidationTasks,
  useSubmitRevalidation,
} from '@/feature/revalidation/hooks/use-revalidation';
import type {
  AmbiguousSignCandidate,
  RevalidationCheckInResponse,
  RevalidationEvidenceType,
} from '@/types/revalidationType';
import { formatFreshnessScore } from '@/utils/freshness';
import { useReverseGeocode } from '@/feature/upload/hooks/use-reverse-geocode';
import { styles } from '@/feature/revalidation/styles/inspect-revalidate-screen.styles';

export type InspectRevalidateParams = {
  signId?: string;
  taskId?: string;
  signCode?: string;
  name?: string;
  nameVi?: string;
  nameEn?: string;
  latitude?: string;
  longitude?: string;
  imageUrl?: string;
  actualCropUrl?: string;
  freshnessScore?: string;
  status?: string;
  roadName?: string;
  displayAddress?: string;
  lastVerifiedAt?: string;
  taskCreatedAt?: string;
  questClaimId?: string;
};

type SelectedMedia = {
  uri: string;
  type: 'image' | 'video';
  fileName?: string | null;
  mimeType?: string;
  capturedAt?: string;
  duration?: number;
  assetId?: string;
  isLiveCapture?: boolean;
  isCompressed?: boolean;
};

const MAX_PROXIMITY_METERS = 50;

/**
 * Calculates surface distance in meters between two lat/lon points using the Haversine formula
 */
export function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371e3; // Earth radius in meters
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function isValidGpsCoordinates(
  coords: ImageGpsCoordinates | null | undefined,
): coords is ImageGpsCoordinates {
  return Boolean(
    coords &&
    Number.isFinite(coords.latitude) &&
    Number.isFinite(coords.longitude) &&
    Math.abs(coords.latitude) <= 90 &&
    Math.abs(coords.longitude) <= 180 &&
    !(coords.latitude === 0 && coords.longitude === 0),
  );
}

/**
 * Checks whether evidence media was captured earlier than the revalidation task's created_at timestamp.
 */
export function isCapturedBeforeTaskCreation(
  capturedAt?: string | null,
  taskCreatedAt?: string | null,
): boolean {
  if (!capturedAt || !taskCreatedAt) return false;
  const capturedMs = new Date(capturedAt).getTime();
  const taskCreatedMs = new Date(taskCreatedAt).getTime();
  if (!Number.isFinite(capturedMs) || !Number.isFinite(taskCreatedMs)) return false;
  return capturedMs < taskCreatedMs;
}

export type RevalidationSignStatus = RevalidationEvidenceType;

export const REVALIDATION_STATUS_OPTIONS: Array<{
  id: RevalidationEvidenceType;
  label: string;
  icon?: keyof typeof MaterialCommunityIcons.glyphMap;
  activeColor: string;
  description: string;
}> = [
  {
    id: 'STILL_ACTIVE',
    label: 'Vẫn hoạt động',
    activeColor: '#16A34A',
    description: 'Biển báo vẫn tồn tại và hoạt động bình thường.',
  },
  {
    id: 'REMOVED',
    label: 'Đã gỡ bỏ',
    activeColor: '#DC2626',
    description: 'Biển báo đã bị tháo dỡ, mất hoặc không còn.',
  },
  {
    id: 'CHANGED',
    label: 'Đã thay đổi',
    activeColor: '#D97706',
    description: 'Biển báo đã được thay thế bằng một loại biển báo khác.',
  },
];

/**
 * Resolves color styling and icon for freshness score:
 * - ≥80%: Healthy (emerald green)
 * - 50–79%: Moderate (warm amber)
 * - 31–49%: Warning (deep orange)
 * - ≤30%: Critical (red)
 */
export function getFreshnessStyle(score: number) {
  if (score >= 80) {
    return {
      bg: '#ECFDF5',
      border: '#6EE7B7',
      text: '#047857',
      icon: 'check-circle-outline' as const,
    };
  }
  if (score >= 50) {
    return {
      bg: '#FFF7ED',
      border: '#FDBA74',
      text: '#C2410C',
      icon: 'clock-alert-outline' as const,
    };
  }
  if (score > 30) {
    return {
      bg: '#FFF1F2',
      border: '#FDA4AF',
      text: '#BE123C',
      icon: 'alert-circle-outline' as const,
    };
  }
  return {
    bg: '#FEF2F2',
    border: '#FCA5A5',
    text: '#B91C1C',
    icon: 'shield-alert-outline' as const,
  };
}

export function InspectRevalidateScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { session } = useSession();
  const params = useLocalSearchParams<InspectRevalidateParams>();
  const scrollViewRef = useRef<ScrollView>(null);
  const isNavigatingBackRef = useRef(false);

  // Carried target sign metadata
  const signId = params.signId || '';
  const taskId = params.taskId;
  const { data: allRevalTasks = [] } = useGetAllRevalidationTasks(
    (!taskId || taskId === 'sign-target' || !params.taskCreatedAt) && Boolean(signId),
  );
  const matchedTask = useMemo(() => {
    if (taskId && taskId !== 'sign-target') {
      const byTaskId = allRevalTasks.find((t) => t.id === taskId);
      if (byTaskId) return byTaskId;
    }
    if (!signId) return undefined;
    return allRevalTasks.find((t) => t.verifiedSignId === signId || t.id === signId);
  }, [taskId, signId, allRevalTasks]);
  const resolvedTaskId = useMemo(() => {
    if (taskId && taskId !== 'sign-target') return taskId;
    return matchedTask?.id || taskId || signId || '';
  }, [taskId, signId, matchedTask]);
  const targetTaskId = resolvedTaskId || taskId || signId;
  console.log('[InspectRevalidate] Params:', targetTaskId, params, matchedTask);

  const taskCreatedAt = params.taskCreatedAt || matchedTask?.lastVerifiedDate;
  const signCode = params.signCode || 'Biển báo giao thông';
  const signName = params.name || params.nameVi || params.nameEn || 'Kiểm tra biển báo';
  const parsedParamLat = params.latitude ? parseFloat(params.latitude) : undefined;
  const parsedParamLon = params.longitude ? parseFloat(params.longitude) : undefined;
  const targetLat =
    parsedParamLat !== undefined && Number.isFinite(parsedParamLat)
      ? parsedParamLat
      : matchedTask?.latitude;
  const targetLon =
    parsedParamLon !== undefined && Number.isFinite(parsedParamLon)
      ? parsedParamLon
      : matchedTask?.longitude;
  const targetImageUrl = params.imageUrl ? resolveS3Url(params.imageUrl) : undefined;
  const targetCropUrl = params.actualCropUrl ? resolveS3Url(params.actualCropUrl) : undefined;
  const rawScore = params.freshnessScore ? parseFloat(params.freshnessScore) : 65;
  const freshnessScore = Number.isFinite(rawScore)
    ? rawScore <= 1
      ? Math.round(rawScore * 100)
      : Math.round(rawScore)
    : 65;
  const freshnessInfo = formatFreshnessScore(freshnessScore);
  const targetReverseGeocode = useReverseGeocode(
    targetLat && targetLon ? { latitude: targetLat, longitude: targetLon } : null,
    !params.displayAddress,
  );
  const displayAddress =
    params.displayAddress ||
    targetReverseGeocode.data?.displayAddress ||
    params.roadName ||
    (targetLat && targetLon
      ? `GPS: ${targetLat.toFixed(5)}, ${targetLon.toFixed(5)}`
      : 'Đã tải vị trí mục tiêu');
  const roadName = params.roadName || params.displayAddress || 'Tuyến đường hiện tại';

  // Media selection & GPS state (deviceGps for on-site check-in; mediaGps for uploaded CHANGED evidence)
  const [selectedMedia, setSelectedMedia] = useState<SelectedMedia>();
  const [deviceGps, setDeviceGps] = useState<ImageGpsCoordinates | null>(null);
  const [mediaGps, setMediaGps] = useState<ImageGpsCoordinates | null>(null);
  const [isOpeningGallery, setIsOpeningGallery] = useState(false);
  const [isLocatingDevice, setIsLocatingDevice] = useState(false);
  const [pickerError, setPickerError] = useState<string>();

  // Revalidation state directly mapped to Backend evidence_type (no default selection)
  const [evidenceType, setEvidenceType] = useState<RevalidationEvidenceType | null>(null);
  const [customNote, setCustomNote] = useState('');

  // Submission state
  const { mutateAsync: submitRevalidation } = useSubmitRevalidation();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [submitError, setSubmitError] = useState<string>();

  // Real-time server check-in & ambiguous candidate resolution
  const [checkInResult, setCheckInResult] = useState<RevalidationCheckInResponse | null>(null);
  const [isCheckingIn, setIsCheckingIn] = useState(false);
  const [ambiguousCandidates, setAmbiguousCandidates] = useState<AmbiguousSignCandidate[]>([]);
  const [isAmbiguousModalVisible, setIsAmbiguousModalVisible] = useState(false);
  const [confirmedSignId, setConfirmedSignId] = useState<string | undefined>(signId);

  // Android gallery modal state
  const [isAndroidGalleryVisible, setIsAndroidGalleryVisible] = useState(false);

  const needsMediaUpload = evidenceType === 'CHANGED';
  const detectedGps = needsMediaUpload && selectedMedia ? mediaGps : deviceGps;

  // Enforce on-site GPS check immediately when opening revalidation screen
  useEffect(() => {
    let isMounted = true;
    setIsLocatingDevice(true);
    void (async () => {
      try {
        const loc = await fetchFreshGpsLocation();
        if (isMounted && loc) {
          setDeviceGps({
            latitude: loc.latitude,
            longitude: loc.longitude,
            accuracy: loc.accuracy,
            heading: loc.heading,
          });
        }
      } catch {
        // Ignore initial auto-locate failure; user can retry via GPS button
      } finally {
        if (isMounted) setIsLocatingDevice(false);
      }
    })();
    return () => {
      isMounted = false;
    };
  }, []);

  // Proximity Calculation (prioritize server check-in distance if available)
  const distanceFromTarget =
    checkInResult?.distanceMeters ??
    (detectedGps && targetLat !== undefined && targetLon !== undefined
      ? calculateDistanceMeters(detectedGps.latitude, detectedGps.longitude, targetLat, targetLon)
      : null);

  const isWithinProximity =
    checkInResult !== null
      ? checkInResult.isWithinProximity
      : distanceFromTarget !== null
        ? distanceFromTarget <= MAX_PROXIMITY_METERS
        : null;

  const isDailyLimitReached = Boolean(checkInResult?.dailyLimitReached);
  const isLibraryMediaSelected = Boolean(
    needsMediaUpload && selectedMedia && !selectedMedia.isLiveCapture,
  );
  const isMediaCapturedBeforeTask =
    needsMediaUpload &&
    isCapturedBeforeTaskCreation(selectedMedia?.capturedAt, taskCreatedAt);

  // Validation rules:
  // 1) Status is always required first.
  // 2) GPS check-in (<= 50m & not daily-limited) is enforced for ALL statuses.
  // 3) Evidence media upload is ONLY required when status === 'CHANGED'.
  const isLocationValid = Boolean(
    detectedGps && isWithinProximity === true && !isDailyLimitReached,
  );
  const isSubmitDisabled =
    !evidenceType ||
    (needsMediaUpload && (!selectedMedia || isMediaCapturedBeforeTask)) ||
    !isLocationValid ||
    isSubmitting ||
    isOpeningGallery ||
    isDailyLimitReached;

  const hasSelectedStatus = Boolean(evidenceType);
  const showProximityError = hasSelectedStatus && isWithinProximity === false;

  // Dynamic submit button label based on current validation state
  let submitButtonLabel = needsMediaUpload
    ? 'Gửi bằng chứng tái thẩm định'
    : 'Gửi kết quả tái thẩm định';
  if (isSubmitting) {
    submitButtonLabel = needsMediaUpload ? 'Đang gửi bằng chứng…' : 'Đang gửi kết quả…';
  } else if (!evidenceType) {
    submitButtonLabel = 'Vui lòng chọn kết luận tái thẩm định';
  } else if (isDailyLimitReached) {
    submitButtonLabel = 'Đã đạt giới hạn 3 lượt nộp/ngày';
  } else if (needsMediaUpload && !selectedMedia) {
    submitButtonLabel = 'Tải lên ảnh hoặc video bằng chứng';
  } else if (needsMediaUpload && isMediaCapturedBeforeTask) {
    submitButtonLabel = 'Ảnh chụp trước khi nhiệm vụ được tạo';
  } else if (!detectedGps) {
    submitButtonLabel = isLibraryMediaSelected
      ? 'Ảnh thư viện thiếu EXIF GPS'
      : isLocatingDevice
        ? 'Đang lấy tín hiệu GPS…'
        : 'Cần xác thực GPS hiện tại';
  } else if (isWithinProximity === false) {
    submitButtonLabel = `Vị trí quá xa (${distanceFromTarget}m > 50m)`;
  }

  // Trigger GPS eligibility check-in when coordinates become available (clear stale result on change)
  useEffect(() => {
    if (!detectedGps) {
      setCheckInResult(null);
      setIsCheckingIn(false);
      return;
    }

    if (targetTaskId && session?.accessToken) {
      let isCurrent = true;
      setCheckInResult(null);
      setIsCheckingIn(true);
      checkInRevalidationTask(
        targetTaskId,
        {
          latitude: detectedGps.latitude,
          longitude: detectedGps.longitude,
          accuracyMeters: detectedGps.accuracy,
        },
        undefined,
        session.accessToken,
      )
        .then((res) => {
          if (isCurrent) setCheckInResult(res);
        })
        .catch((err) => {
          console.warn('[InspectRevalidate] Check-in call notice:', err);
        })
        .finally(() => {
          if (isCurrent) setIsCheckingIn(false);
        });
      return () => {
        isCurrent = false;
      };
    }
  }, [detectedGps?.latitude, detectedGps?.longitude, targetTaskId, session?.accessToken]);

  /**
   * Top navigation Back button:
   * Pops back cleanly when RevalidationMapScreen is still in the stack (avoiding MapLibre remount/JS crash),
   * or falls back to router.replace with snap coordinates when opened without back history.
   */
  const handleNavigateBack = useCallback(() => {
    if (isNavigatingBackRef.current) return;
    isNavigatingBackRef.current = true;

    if (typeof router.canGoBack === 'function' && router.canGoBack()) {
      router.back();
      return;
    }

    if (targetLat !== undefined && targetLon !== undefined) {
      router.replace({
        pathname: '/work/revalidation-map',
        params: {
          selectedSignId: signId,
          snapLon: String(targetLon),
          snapLat: String(targetLat),
          snapRequestId: String(Date.now()),
        },
      });
    } else {
      router.back();
    }
  }, [router, signId, targetLat, targetLon]);

  const handleSelectEvidenceType = useCallback((nextType: RevalidationEvidenceType) => {
    setEvidenceType(nextType);
    if (nextType !== 'CHANGED') {
      setSelectedMedia(undefined);
      setMediaGps(null);
      setPickerError(undefined);
    }
  }, []);

  // Use live GPS position for on-site verification or as fallback for live camera captures (never override library photos)
  const handleUseCurrentLocation = async () => {
    if (needsMediaUpload && selectedMedia && !selectedMedia.isLiveCapture) {
      setPickerError(
        'Ảnh từ thư viện bắt buộc dùng EXIF GPS gốc trong ảnh, không thể ghi đè bằng GPS hiện tại.',
      );
      return;
    }

    setIsLocatingDevice(true);
    setPickerError(undefined);
    try {
      const loc = await fetchFreshGpsLocation();
      if (loc) {
        const nextCoords: ImageGpsCoordinates = {
          latitude: loc.latitude,
          longitude: loc.longitude,
          accuracy: loc.accuracy,
          heading: loc.heading,
        };
        setDeviceGps(nextCoords);
        if (needsMediaUpload && selectedMedia?.isLiveCapture) {
          setMediaGps(nextCoords);
        }
      } else {
        setPickerError(COULD_NOT_ACQUIRE_GPS_MESSAGE);
      }
    } catch {
      setPickerError(UNABLE_TO_GET_GPS_LOCATION_MESSAGE);
    } finally {
      setIsLocatingDevice(false);
    }
  };

  const handleConfirmAndroidAssets = useCallback(
    (assets: SelectedSurveyMedia[]) => {
      const asset = assets[0];
      if (!asset) return;

      setSelectedMedia({
        uri: asset.uri,
        type: asset.type,
        fileName: asset.fileName,
        mimeType: asset.mimeType ?? (asset.type === 'image' ? 'image/jpeg' : undefined),
        capturedAt: asset.capturedAt,
        duration: asset.duration,
        assetId: asset.assetId,
        isLiveCapture: asset.isLiveCapture ?? false,
        isCompressed: asset.type === 'image',
      });
      if (asset.gps) {
        setMediaGps(asset.gps);
      } else if (asset.isLiveCapture) {
        if (deviceGps) {
          setMediaGps(deviceGps);
        } else {
          setMediaGps(null);
          void handleUseCurrentLocation();
        }
      } else {
        setMediaGps(null);
      }
      setIsAndroidGalleryVisible(false);
    },
    [deviceGps],
  );

  // Gallery Picker (matches survey submission screen config, single selection)
  const handleOpenGallery = async () => {
    if (isOpeningGallery || isSubmitting) return;
    setIsOpeningGallery(true);
    setPickerError(undefined);

    try {
      if (Platform.OS === 'android') {
        const permission = await ensureMediaLibraryPermission();
        if (permission.status !== 'granted') {
          setPickerError(MEDIA_LIBRARY_PERMISSION_REQUIRED_PHOTOS_MESSAGE);
          return;
        }
        setIsAndroidGalleryVisible(true);
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        allowsMultipleSelection: false,
        selectionLimit: 1,
        defaultTab: 'photos',
        exif: true,
        mediaTypes: ['images', 'videos'],
        presentationStyle: ImagePicker.UIImagePickerPresentationStyle?.PAGE_SHEET,
        quality: 1,
      });

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        const isVideo = asset.type === 'video';

        let fileSize =
          typeof asset.fileSize === 'number' && asset.fileSize > 0 ? asset.fileSize : 0;
        if (!fileSize && Platform.OS !== 'web' && asset.uri) {
          try {
            const info = await FileSystem.getInfoAsync(asset.uri);
            if (info?.exists && typeof info.size === 'number') {
              fileSize = info.size;
            }
          } catch {}
        }
        if (!fileSize && isVideo && asset.uri) {
          fileSize = await getVideoFileSizeBytes(asset.uri).catch(() => 0);
        }

        if (isVideo && fileSize > MAX_SURVEY_VIDEO_SIZE_BYTES) {
          setPickerError(VIDEO_SIZE_EXCEEDED_MESSAGE);
          return;
        }
        if (!isVideo && fileSize > MAX_SURVEY_IMAGE_SIZE_BYTES) {
          setPickerError(IMAGE_SIZE_EXCEEDED_MESSAGE);
          return;
        }

        const gpsCoordinates = await extractSelectedAssetGps(asset);

        if (isVideo) {
          const videoMeta = await extractVideoMetadataAsync({
            id: asset.assetId ?? undefined,
            uri: asset.uri,
            filename: asset.fileName,
            duration: asset.duration ? asset.duration / 1000 : undefined,
            location: gpsCoordinates
              ? { latitude: gpsCoordinates.latitude, longitude: gpsCoordinates.longitude }
              : null,
            exif: asset.exif as Record<string, unknown> | undefined,
          });

          setSelectedMedia({
            uri: asset.uri,
            type: 'video',
            fileName: asset.fileName || 'video.mp4',
            mimeType: asset.mimeType || 'video/mp4',
            duration: videoMeta.durationSeconds,
            capturedAt: videoMeta.capturedAt,
            assetId: asset.assetId ?? undefined,
            isLiveCapture: false,
          });
          setMediaGps(
            videoMeta.hasDeviceGps
              ? {
                  latitude: videoMeta.startCoordinate[1],
                  longitude: videoMeta.startCoordinate[0],
                }
              : (gpsCoordinates ?? null),
          );
        } else {
          let finalImageUri = asset.uri;
          let finalImageName = asset.fileName || 'anh-kiem-tra.jpg';
          let finalMimeType = asset.mimeType || 'image/jpeg';

          try {
            const compressed = await compressAndResizeSurveyImage(finalImageUri);
            if (compressed.uri) {
              finalImageUri = compressed.uri;
              finalMimeType = 'image/jpeg';
              if (
                !finalImageName.toLowerCase().endsWith('.jpg') &&
                !finalImageName.toLowerCase().endsWith('.jpeg')
              ) {
                finalImageName = `${finalImageName.replace(/\.[^/.]+$/, '')}.jpg`;
              }
            }
          } catch (compErr) {
            console.warn('[InspectRevalidate] Gallery image compression skipped:', compErr);
          }

          setSelectedMedia({
            uri: finalImageUri,
            type: 'image',
            fileName: finalImageName,
            mimeType: finalMimeType,
            duration: asset.duration ? asset.duration / 1000 : undefined,
            capturedAt: captureTimeFromExif(asset.exif),
            assetId: asset.assetId ?? undefined,
            isLiveCapture: false,
            isCompressed: true,
          });
          setMediaGps(gpsCoordinates ?? null);
        }
      }
    } catch (err) {
      console.warn('[InspectRevalidate] Gallery error:', err);
      setPickerError(CANNOT_OPEN_MEDIA_LIBRARY_MESSAGE);
    } finally {
      setIsOpeningGallery(false);
    }
  };

  // Submit Evidence Action (supports ambiguous candidate resolution override)
  const handleSubmitEvidence = async (overrideConfirmedSignId?: string) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError(undefined);

    const lat = detectedGps?.latitude;
    const lon = detectedGps?.longitude;
    const targetTaskId = resolvedTaskId || taskId || signId;

    if (!targetTaskId || targetTaskId === 'sign-target') {
      setSubmitError('Mã nhiệm vụ tái thẩm định hoặc ID biển báo không hợp lệ.');
      setIsSubmitting(false);
      return;
    }

    if (!lat || !lon) {
      setSubmitError(COORDINATES_REQUIRED_EVIDENCE_MESSAGE);
      setIsSubmitting(false);
      return;
    }

    if (!evidenceType) {
      setSubmitError('Vui lòng chọn kết luận tái thẩm định.');
      setIsSubmitting(false);
      return;
    }

    if (needsMediaUpload && !selectedMedia) {
      setSubmitError('Vui lòng tải lên ảnh hoặc video bằng chứng khi biển báo đã thay đổi.');
      setIsSubmitting(false);
      return;
    }

    if (needsMediaUpload && isCapturedBeforeTaskCreation(selectedMedia?.capturedAt, taskCreatedAt)) {
      setSubmitError(
        'Ảnh được chụp trước khi nhiệm vụ tái thẩm định được tạo. Vui lòng chọn ảnh chụp mới hơn.',
      );
      setIsSubmitting(false);
      return;
    }

    const effectiveConfirmedSignId =
      (typeof overrideConfirmedSignId === 'string' ? overrideConfirmedSignId : undefined) ||
      confirmedSignId ||
      signId;

    try {
      let uploadMedia = needsMediaUpload ? selectedMedia : undefined;
      if (
        uploadMedia &&
        uploadMedia.type === 'image' &&
        uploadMedia.uri &&
        !uploadMedia.isCompressed
      ) {
        try {
          const compressed = await compressAndResizeSurveyImage(uploadMedia.uri);
          if (compressed.uri && compressed.uri !== uploadMedia.uri) {
            uploadMedia = {
              ...uploadMedia,
              uri: compressed.uri,
              mimeType: 'image/jpeg',
              isCompressed: true,
            };
          }
        } catch (compErr) {
          console.warn('[InspectRevalidate] Submit image compression fallback:', compErr);
        }
      }

      await submitRevalidation({
        taskIdOrSignId: targetTaskId,
        data: {
          latitude: lat,
          longitude: lon,
          accuracyMeters: detectedGps?.accuracy,
          headingDegrees: detectedGps?.heading,
          isLiveCapture: uploadMedia ? Boolean(uploadMedia.isLiveCapture) : true,
          confirmedSignId: effectiveConfirmedSignId,
          capturedAt: uploadMedia?.capturedAt || new Date().toISOString(),
          note: customNote.trim() || undefined,
          evidenceType,
          questClaimId: params.questClaimId,
        },
        mediaFile: uploadMedia
          ? {
              uri: uploadMedia.uri,
              fileName: uploadMedia.fileName || 'evidence.jpg',
              mimeType: uploadMedia.mimeType,
            }
          : undefined,
        accessToken: session?.accessToken,
      });

      setSubmitSuccess(true);
      router.replace({
        pathname: '/work/submission-complete',
        params: {
          type: 'upload_revalidation',
          taskId: targetTaskId,
          signCode,
        },
      });
    } catch (err: any) {
      console.error('[InspectRevalidate] Submission failed:', err);
      const errData = err?.data;
      if (
        (err?.status === 409 && errData?.error === 'AMBIGUOUS_TARGET_SIGN') ||
        (typeof err?.message === 'string' && err.message.includes('AMBIGUOUS_TARGET_SIGN'))
      ) {
        const candidates = errData?.candidates || [];
        setAmbiguousCandidates(candidates);
        setIsAmbiguousModalVisible(true);
        setSubmitError(
          'Phát hiện nhiều biển báo cùng loại trong bán kính 50m. Vui lòng xác nhận đúng vị trí biển báo bạn vừa chụp.',
        );
        return;
      }
      if (err?.status === 409) {
        setSubmitError('Bạn đã nộp bằng chứng cho nhiệm vụ này rồi (đang chờ thẩm định).');
        return;
      }
      if (err?.status === 429) {
        setSubmitError(
          'Nhiệm vụ này đã đạt giới hạn 3 lượt nộp trong 24 giờ. Vui lòng thử lại sau.',
        );
        return;
      }
      setSubmitError(err instanceof Error ? err.message : SUBMIT_EVIDENCE_FAILED_MESSAGE);
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentSelectedSurveyAssets: SelectedSurveyMedia[] = selectedMedia
    ? [
        {
          uri: selectedMedia.uri,
          type: selectedMedia.type,
          fileName: selectedMedia.fileName,
          mimeType: selectedMedia.mimeType,
          capturedAt: selectedMedia.capturedAt,
          duration: selectedMedia.duration,
          assetId: selectedMedia.assetId,
          gps: detectedGps,
          isLiveCapture: selectedMedia.isLiveCapture,
        },
      ]
    : [];

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <AndroidGalleryModal
        currentSelectedAssets={currentSelectedSurveyAssets}
        initialSelectedAssetIds={selectedMedia?.assetId ? [selectedMedia.assetId] : []}
        maxSelection={1}
        onClose={() => setIsAndroidGalleryVisible(false)}
        onConfirm={handleConfirmAndroidAssets}
        visible={isAndroidGalleryVisible}
      />

      {/* =================================================================== */}
      {/* 409 AMBIGUOUS TARGET SIGN RESOLUTION MODAL                          */}
      {/* =================================================================== */}
      <Modal
        animationType="fade"
        onRequestClose={() => setIsAmbiguousModalVisible(false)}
        transparent
        visible={isAmbiguousModalVisible}
      >
        <View style={styles.ambiguousModalBackdrop}>
          <View
            style={[
              styles.ambiguousModalCard,
              { backgroundColor: theme.backgroundElement, borderColor: theme.border },
            ]}
          >
            <View style={styles.ambiguousModalHeader}>
              <View style={[styles.ambiguousIconCircle, { backgroundColor: '#FEF3C7' }]}>
                <MaterialCommunityIcons
                  color="#D97706"
                  name="map-marker-multiple-outline"
                  size={24}
                />
              </View>
              <View style={styles.ambiguousHeadingCol}>
                <Text style={[styles.ambiguousTitle, { color: theme.text }]}>
                  Xác nhận biển báo mục tiêu
                </Text>
                <Text style={[styles.ambiguousSubtitle, { color: theme.textSecondary }]}>
                  Có nhiều biển báo cùng loại trong bán kính 50m. Vui lòng chọn đúng biển bạn vừa
                  kiểm tra:
                </Text>
              </View>
            </View>

            <ScrollView style={styles.ambiguousCandidateList}>
              {ambiguousCandidates.map((c, idx) => (
                <Pressable
                  key={c.id || String(idx)}
                  onPress={() => {
                    setIsAmbiguousModalVisible(false);
                    setConfirmedSignId(c.id);
                    void handleSubmitEvidence(c.id);
                  }}
                  style={({ pressed }) => [
                    styles.ambiguousCandidateCard,
                    {
                      backgroundColor: theme.background,
                      borderColor: confirmedSignId === c.id ? theme.primary : theme.border,
                      opacity: pressed ? 0.75 : 1,
                    },
                  ]}
                >
                  {c.signCropUrl ? (
                    <Image
                      contentFit="cover"
                      source={{ uri: resolveS3Url(c.signCropUrl) }}
                      style={styles.ambiguousCropImage}
                    />
                  ) : (
                    <View
                      style={[styles.ambiguousCropFallback, { backgroundColor: theme.neutral }]}
                    >
                      <MaterialCommunityIcons
                        color={theme.placeholder}
                        name="traffic-light"
                        size={20}
                      />
                    </View>
                  )}
                  <View style={styles.ambiguousCandidateInfo}>
                    <View style={styles.ambiguousCandidateCodeRow}>
                      <Text style={[styles.ambiguousCandidateCode, { color: theme.primary }]}>
                        {c.signCode || signCode}
                      </Text>
                      {c.distanceMeters != null ? (
                        <Text
                          style={[styles.ambiguousCandidateDist, { color: theme.textSecondary }]}
                        >
                          cách {Math.round(c.distanceMeters)}m
                        </Text>
                      ) : null}
                    </View>
                    <Text
                      numberOfLines={1}
                      style={[styles.ambiguousCandidateName, { color: theme.text }]}
                    >
                      {c.nameVi || c.nameEn || 'Biển báo giao thông'}
                    </Text>
                  </View>
                  <MaterialCommunityIcons color={theme.primary} name="chevron-right" size={20} />
                </Pressable>
              ))}
            </ScrollView>

            <View style={styles.ambiguousFooter}>
              <AppButton
                label="Hủy bỏ"
                onPress={() => setIsAmbiguousModalVisible(false)}
                variant="ghost"
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* =================================================================== */}
      {/* MAIN SCREEN WITH KEYBOARD AVOIDING VIEW                             */}
      {/* =================================================================== */}
      <SafeAreaView edges={['top', 'bottom']} style={styles.safeArea}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 88 : 0}
          style={styles.keyboardAvoiding}
        >
          <ScrollView
            automaticallyAdjustKeyboardInsets={true}
            contentContainerStyle={styles.content}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            ref={scrollViewRef}
            showsVerticalScrollIndicator={false}
          >
            {/* Top Header Row */}
            <View style={styles.header}>
              <Pressable
                accessibilityLabel="Quay lại bản đồ tái thẩm định"
                accessibilityRole="button"
                hitSlop={10}
                onPress={handleNavigateBack}
                style={[styles.backButton, { backgroundColor: theme.backgroundElement }]}
              >
                <MaterialCommunityIcons color={theme.text} name="arrow-left" size={20} />
              </Pressable>
              <View style={styles.headerTitleCol}>
                <View style={styles.headerBadgeRow}>
                  <Text style={[styles.title, { color: theme.text }]}>
                    Kiểm tra & Tái thẩm định
                  </Text>
                  <View style={styles.signCodePill}>
                    <Text style={styles.signCodePillText}>{signCode}</Text>
                  </View>
                </View>
                <Text
                  numberOfLines={1}
                  style={[styles.headerSubtitle, { color: theme.textSecondary }]}
                >
                  {roadName}
                </Text>
              </View>
            </View>

            {/* =============================================================== */}
            {/* 1. TARGET SIGN CONTEXT CARD (CARRIED DATA)                       */}
            {/* =============================================================== */}
            <View
              style={[
                styles.targetSignCard,
                {
                  backgroundColor: theme.backgroundElement,
                  borderColor: theme.border,
                },
              ]}
            >
              <View style={styles.cardHeaderRow}>
                <View style={styles.cardTitleCol}>
                  <Text numberOfLines={1} style={[styles.targetSignName, { color: theme.text }]}>
                    {signName}
                  </Text>
                  <Text numberOfLines={2} style={[styles.targetSignMeta, { color: theme.grey }]}>
                    {displayAddress}
                  </Text>
                </View>
                <View
                  style={[
                    styles.freshnessBadge,
                    {
                      backgroundColor: freshnessInfo.badgeBg,
                      borderColor: freshnessInfo.badgeBorder,
                    },
                  ]}
                >
                  <MaterialCommunityIcons
                    color={freshnessInfo.color}
                    name={freshnessInfo.icon as any}
                    size={12}
                  />
                  <Text style={[styles.freshnessBadgeText, { color: freshnessInfo.color }]}>
                    {freshnessInfo.label}
                  </Text>
                </View>
              </View>

              {/* Visual Evidence Reference Comparison */}
              <View style={styles.evidenceComparisonRow}>
                <View style={[styles.miniEvidenceBox, { borderColor: theme.border }]}>
                  <View style={styles.miniImgFrame}>
                    {targetImageUrl ? (
                      <Image
                        contentFit="contain"
                        source={{ uri: targetImageUrl }}
                        style={styles.miniImg}
                      />
                    ) : (
                      <MaterialCommunityIcons color={theme.grey} name="traffic-light" size={24} />
                    )}
                  </View>
                </View>

                <MaterialCommunityIcons color="#0671EB" name="swap-horizontal" size={20} />

                <View style={[styles.miniEvidenceBox, { borderColor: '#93C5FD' }]}>
                  <View style={styles.miniImgFrame}>
                    {targetCropUrl ? (
                      <Image
                        contentFit="cover"
                        source={{ uri: targetCropUrl }}
                        style={styles.miniImgCrop}
                      />
                    ) : (
                      <View style={styles.noCropMini}>
                        <MaterialCommunityIcons
                          color={theme.placeholder}
                          name="camera-outline"
                          size={18}
                        />
                        <Text style={[styles.noCropMiniText, { color: theme.placeholder }]}>
                          Không có ảnh crop
                        </Text>
                      </View>
                    )}
                  </View>
                </View>
              </View>
            </View>

            {/* =============================================================== */}
            {/* 2. REVALIDATION STATUS (SELECT CONCLUSION FIRST)                */}
            {/* =============================================================== */}
            <View style={styles.inputLabelRow}>
              <Text style={[styles.inputLabel, { color: theme.text }]}>Kết luận tái thẩm định</Text>
              <Text style={styles.requiredTag}>* Bắt buộc</Text>
            </View>

            <View style={styles.statusOptionsWrap}>
              {REVALIDATION_STATUS_OPTIONS.map((opt) => {
                const isSelected = evidenceType === opt.id;
                return (
                  <Pressable
                    accessibilityLabel={opt.label}
                    accessibilityRole="button"
                    key={opt.id}
                    onPress={() => handleSelectEvidenceType(opt.id)}
                    style={[
                      styles.statusOptionCard,
                      {
                        backgroundColor: isSelected
                          ? `${opt.activeColor}12`
                          : theme.backgroundElement,
                        borderColor: isSelected ? opt.activeColor : theme.border,
                      },
                    ]}
                  >
                    <View style={styles.statusOptionHeader}>
                      <View
                        style={[
                          styles.statusOptionRadio,
                          {
                            borderColor: isSelected ? opt.activeColor : theme.placeholder,
                          },
                        ]}
                      >
                        {isSelected && (
                          <View
                            style={[
                              styles.statusOptionRadioDot,
                              { backgroundColor: opt.activeColor },
                            ]}
                          />
                        )}
                      </View>
                      <Text
                        style={[
                          styles.statusOptionLabel,
                          {
                            color: isSelected ? opt.activeColor : theme.text,
                            fontWeight: isSelected ? '700' : '600',
                          },
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </View>
                    <Text style={[styles.statusOptionDesc, { color: theme.textSecondary }]}>
                      {opt.description}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {evidenceType && !needsMediaUpload ? (
              <View
                style={[
                  styles.aiNoticeCard,
                  { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' },
                ]}
              >
                <Text style={[styles.aiNoticeText, { color: '#1E40AF' }]}>
                  {evidenceType === 'STILL_ACTIVE'
                    ? 'Biển báo vẫn giữ nguyên không cần tải ảnh lên — chỉ cần xác thực GPS hiện tại trong bán kính 50m.'
                    : 'Không cần tải ảnh lên cho trạng thái này — chỉ cần xác thực GPS hiện tại trong bán kính 50m.'}
                </Text>
              </View>
            ) : null}

            {/* =============================================================== */}
            {/* 3. MEDIA EVIDENCE UPLOADER (ONLY WHEN CHANGED IS SELECTED)      */}
            {/* =============================================================== */}
            {needsMediaUpload ? (
              <>
                <View
                  style={[
                    styles.aiNoticeCard,
                    { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' },
                  ]}
                >
                  <Text style={styles.aiNoticeText}>
                    Vui lòng tải ảnh thực địa khi biển báo đã thay đổi. Hệ thống AI sẽ tự động phân
                    tích để nhận diện loại biển báo mới.
                  </Text>
                </View>

                <Pressable
                  accessibilityLabel={selectedMedia ? 'Đổi tệp đã chọn' : 'Chọn ảnh từ thư viện.'}
                  accessibilityRole="button"
                  disabled={isOpeningGallery || isSubmitting}
                  onPress={handleOpenGallery}
                  style={[
                    styles.uploadPlaceholder,
                    {
                      backgroundColor: theme.neutral,
                      borderColor: selectedMedia ? '#0671EB' : theme.border,
                      padding: selectedMedia ? 0 : Spacing.four,
                    },
                  ]}
                >
                  {selectedMedia ? (
                    selectedMedia.type === 'video' ? (
                      <View style={styles.videoPreview}>
                        <MaterialCommunityIcons color="#FFFFFF" name="video" size={36} />
                        <Text numberOfLines={2} style={styles.videoFileName}>
                          {selectedMedia.fileName ?? 'Đã chọn video bằng chứng'}
                        </Text>
                      </View>
                    ) : (
                      <Image
                        accessibilityLabel="Bằng chứng đã chọn"
                        contentFit="cover"
                        source={{ uri: selectedMedia.uri }}
                        style={styles.selectedImage}
                      />
                    )
                  ) : (
                    <>
                      <SymbolView
                        fallback={
                          <MaterialCommunityIcons color={theme.placeholder} name="image" size={38} />
                        }
                        name={{
                          android: 'image',
                          ios: 'photo',
                          web: 'image',
                        }}
                        size={38}
                        tintColor={theme.placeholder}
                      />
                      <Text style={[styles.uploadLabel, { color: theme.textSecondary }]}>
                        {isOpeningGallery ? 'Đang mở thư viện...' : 'Chọn ảnh từ thư viện'}
                      </Text>
                    </>
                  )}
                </Pressable>

                {pickerError ? (
                  <Text accessibilityRole="alert" style={styles.errorAlertText}>
                    {pickerError}
                  </Text>
                ) : null}

                {isMediaCapturedBeforeTask ? (
                  <View style={styles.gpsErrorRow}>
                    <MaterialCommunityIcons color="#EF4444" name="clock-alert-outline" size={16} />
                    <Text accessibilityRole="alert" style={styles.gpsErrorText}>
                      Ảnh được chụp trước thời điểm tạo nhiệm vụ. Vui lòng chọn ảnh mới hơn.
                    </Text>
                  </View>
                ) : null}
              </>
            ) : null}

            {/* =============================================================== */}
            {/* 4. REAL-TIME PROXIMITY & GPS GUARDRAIL                          */}
            {/* =============================================================== */}
            <Text
              style={[
                styles.sectionHeading,
                { color: theme.text, marginTop: Spacing.two, marginBottom: 2 },
              ]}
            >
              Tọa độ
            </Text>
            <View
              style={[
                styles.gpsGuardrailCard,
                {
                  backgroundColor: theme.backgroundElement,
                  borderWidth: isWithinProximity === true || showProximityError ? 1 : 0,
                  borderColor:
                    isWithinProximity === true
                      ? '#10B981'
                      : showProximityError
                        ? '#EF4444'
                        : 'transparent',
                },
              ]}
            >
              <View style={styles.gpsCardHeader}>
                <MaterialCommunityIcons
                  color={
                    isWithinProximity === true
                      ? '#10B981'
                      : showProximityError
                        ? '#EF4444'
                        : theme.primary
                  }
                  name={
                    isWithinProximity === true
                      ? 'crosshairs-gps'
                      : showProximityError
                        ? 'map-marker-distance'
                        : 'crosshairs-question'
                  }
                  size={22}
                />
                <View style={styles.gpsCardTitleCol}>
                  <Text style={[styles.gpsCardTitle, { color: theme.text }]}>
                    {distanceFromTarget !== null
                      ? `Cách vị trí biển báo cũ ${distanceFromTarget}m`
                      : detectedGps
                        ? `GPS: ${detectedGps.latitude.toFixed(5)}, ${detectedGps.longitude.toFixed(5)}`
                        : isLibraryMediaSelected
                          ? 'Ảnh thư viện thiếu tọa độ EXIF GPS'
                          : isLocatingDevice
                            ? 'Đang lấy tọa độ GPS thiết bị…'
                            : 'Chưa phát hiện tọa độ GPS'}
                  </Text>
                </View>
              </View>
              {!showProximityError ? (
                <Text style={[styles.gpsCardSubtitle, { color: theme.textSecondary }]}>
                  {isWithinProximity === true
                    ? 'Nằm trong bán kính hợp lệ (< 50m).'
                    : isLibraryMediaSelected
                      ? 'Ảnh từ thư viện bắt buộc có EXIF GPS gốc (≤ 50m). Không hỗ trợ ghi đè bằng GPS thiết bị.'
                      : needsMediaUpload && selectedMedia?.isLiveCapture
                        ? 'Camera chưa ghi nhận EXIF GPS. Nhấn bên dưới để lấy GPS thiết bị.'
                        : 'Bắt buộc đứng trong bán kính 50m quanh biển báo để tái thẩm định.'}
                </Text>
              ) : null}

              {checkInResult && (!checkInResult.dailyLimitReached || hasSelectedStatus) ? (
                <View style={styles.checkInStatusBadge}>
                  <MaterialCommunityIcons
                    color={checkInResult.dailyLimitReached ? '#EF4444' : '#10B981'}
                    name={checkInResult.dailyLimitReached ? 'alert-octagon' : 'check-decagram'}
                    size={16}
                  />
                  <Text
                    style={[
                      styles.checkInStatusText,
                      { color: checkInResult.dailyLimitReached ? '#EF4444' : '#10B981' },
                    ]}
                  >
                    {checkInResult.dailyLimitReached
                      ? 'Nhiệm vụ đã đủ lượt nộp hôm nay (3/3).'
                      : `Còn ${checkInResult.remainingSubmissionsToday} lượt hôm nay`}
                  </Text>
                </View>
              ) : null}

              {/* Live GPS Check Button: always available unless a library photo is selected (never override library EXIF GPS) */}
              {!isLibraryMediaSelected &&
              (!needsMediaUpload || !selectedMedia || !detectedGps || isWithinProximity === false) ? (
                <AppButton
                  accessibilityLabel="Sử dụng GPS thiết bị hiện tại"
                  disabled={isLocatingDevice || isSubmitting}
                  onPress={handleUseCurrentLocation}
                  style={styles.stampGpsBtn}
                  variant="surface"
                >
                  {isLocatingDevice && <ActivityIndicator color={theme.primary} size="small" />}
                  <Text style={[styles.stampGpsBtnText, { color: theme.primary }]}>
                    {isLocatingDevice ? 'Đang lấy tín hiệu GPS…' : 'Chọn theo GPS hiện tại'}
                  </Text>
                </AppButton>
              ) : null}
            </View>
            {hasSelectedStatus && !needsMediaUpload && pickerError ? (
              <Text accessibilityRole="alert" style={styles.errorAlertText}>
                {pickerError}
              </Text>
            ) : null}
            {showProximityError && distanceFromTarget !== null ? (
              <View style={styles.gpsErrorRow}>
                <MaterialCommunityIcons color="#EF4444" name="alert-circle-outline" size={16} />
                <Text accessibilityRole="alert" style={styles.gpsErrorText}>
                  {`Bằng chứng cách xa ${distanceFromTarget}m. Tối đa cho phép ${MAX_PROXIMITY_METERS}m.`}
                </Text>
              </View>
            ) : null}

            {/* Labeled input for additional notes */}
            <View style={styles.inputLabelRow}>
              <Text style={[styles.inputLabel, { color: theme.text }]}>Ghi chú </Text>
            </View>

            <TextInput
              accessibilityLabel="Ghi chú của người kiểm tra"
              multiline
              numberOfLines={3}
              onChangeText={setCustomNote}
              onFocus={() => {
                setTimeout(() => {
                  scrollViewRef.current?.scrollToEnd({ animated: true });
                }, 250);
              }}
              placeholder="Nhập ghi chú..."
              placeholderTextColor={theme.placeholder}
              style={[
                styles.notesInput,
                {
                  backgroundColor: theme.backgroundElement,
                  borderColor: theme.border,
                  color: theme.text,
                },
              ]}
              value={customNote}
            />

            {submitError ? (
              <Text accessibilityRole="alert" style={styles.errorAlertText}>
                {submitError}
              </Text>
            ) : null}

            {/* =============================================================== */}
            {/* 5. SUBMIT EVIDENCE CTA (DISABLED IF LOCATION INVALID)           */}
            {/* =============================================================== */}
            <AppButton
              accessibilityLabel={submitButtonLabel}
              disabled={isSubmitDisabled}
              onPress={() => {
                void handleSubmitEvidence();
              }}
              style={[
                styles.submitBtn,
                {
                  backgroundColor: isSubmitDisabled ? '#94A3B8' : '#0671EB',
                  opacity: isSubmitDisabled ? 0.65 : 1,
                },
              ]}
              variant="primary"
            >
              {isSubmitting && <ActivityIndicator color="#FFFFFF" />}
              <Text style={styles.submitBtnText}>{submitButtonLabel}</Text>
            </AppButton>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}
