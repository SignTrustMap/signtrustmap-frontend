import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Image as ExpoImage } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/button';
import { MEDIA_LIBRARY_PERMISSION_REQUIRED_PHOTOS_MESSAGE } from '@/constants/message';
import { Fonts, MaxContentWidth, Rounded, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { resolveS3Url } from '@/api/reviews/review-workflow';
import { useSubmitRecaptureMutation } from '@/feature/review/hooks/use-recapture';
import { useReviewerSignNavigation } from '@/feature/review/hooks/use-reviewer-sign-navigation';
import { calculateDistanceMeters } from '@/feature/navigation/utils/geo';
import { fetchFreshGpsPosition } from '@/feature/navigation/utils/gps';
import { AndroidGalleryModal } from '@/feature/upload/components/android-gallery-modal';
import { useReverseGeocode } from '@/feature/upload/hooks/use-reverse-geocode';
import type { SelectedSurveyMedia } from '@/feature/upload/types/survey-media';
import { extractImageGpsCoordinates } from '@/feature/upload/utils/image-gps';
import { extractGpsFromImageFile } from '@/feature/upload/utils/image-file-gps';
import { ensureMediaLibraryPermission } from '@/services/media-library-permission';

interface SelectedPhoto {
  uri: string;
  fileName?: string;
  mimeType?: string;
  assetId?: string;
  gps?: { latitude: number; longitude: number };
  source: 'camera' | 'library';
  hasExifGps: boolean;
}

const REASON_LABELS: Record<string, { label: string; color: string; bg: string }> = {
  MISSING_TYPE_RECAPTURE_REQUESTED: {
    label: 'Chụp lại biển lạ',
    color: '#007b8b',
    bg: 'rgba(0, 123, 139, 0.12)',
  },
  BLURRY: { label: 'Ảnh mờ, rung tay', color: '#DC2626', bg: 'rgba(220, 38, 38, 0.1)' },
  POOR_LIGHTING: {
    label: 'Ngược sáng, thiếu sáng',
    color: '#D97706',
    bg: 'rgba(217, 119, 6, 0.1)',
  },
  WRONG_ANGLE: { label: 'Góc chụp nghiêng', color: '#D97706', bg: 'rgba(217, 119, 6, 0.1)' },
  OCCLUDED: { label: 'Vật cản che khuất', color: '#9333EA', bg: 'rgba(147, 51, 234, 0.1)' },
  MISSING_CONTEXT: { label: 'Thiếu ảnh toàn cảnh', color: '#2563EB', bg: 'rgba(37, 99, 235, 0.1)' },
  OTHER: { label: 'Lý do khác', color: '#4B5563', bg: 'rgba(75, 85, 99, 0.1)' },
};

/**
 * Chuyển local file URI thành Blob chuẩn tương thích với WinterCG fetch của Expo / React Native
 */
async function uriToBlob(uri: string, mimeType = 'image/jpeg'): Promise<Blob> {
  try {
    const res = await fetch(uri);
    const blob = await res.blob();
    if (!blob.type || blob.type === 'text/plain') {
      return new Blob([blob], { type: mimeType });
    }
    return blob;
  } catch (fetchErr) {
    console.warn('[Recapture] fetch uri to blob failed, falling back to FileSystem:', fetchErr);
    const base64 = await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mimeType });
  }
}

export function RecaptureCameraScreen() {
  const router = useRouter();
  const theme = useTheme();
  const params = useLocalSearchParams<{
    candidateId: string;
    targetLat: string;
    targetLon: string;
    signTitle?: string;
    reason?: string;
    oldSignCropUrl?: string;
  }>();

  const candidateId = params.candidateId;
  const targetLat = Number(params.targetLat);
  const targetLon = Number(params.targetLon);
  const hasValidTargetCoords = Number.isFinite(targetLat) && Number.isFinite(targetLon);
  const signTitle = params.signTitle || 'Biển báo mới đề xuất';
  const reason = params.reason || 'BLURRY';
  const oldSignCropUrl = resolveS3Url(params.oldSignCropUrl);

  const [currentPosition, setCurrentPosition] = useState<[number, number] | null>(null);
  const [photo, setPhoto] = useState<SelectedPhoto | null>(null);
  const [isAndroidGalleryVisible, setIsAndroidGalleryVisible] = useState(false);
  const [isOpeningGallery, setIsOpeningGallery] = useState(false);

  const submitMutation = useSubmitRecaptureMutation();
  const { isNavigatingToSign, navigateToSign } = useReviewerSignNavigation();

  const targetReverseGeocode = useReverseGeocode(
    hasValidTargetCoords ? { latitude: targetLat, longitude: targetLon } : null,
  );
  const resolvedTargetAddress =
    targetReverseGeocode.data?.displayAddress ||
    targetReverseGeocode.data?.roadName ||
    (hasValidTargetCoords ? `${targetLat.toFixed(5)}°, ${targetLon.toFixed(5)}°` : '');

  // Định kỳ cập nhật toạ độ GPS của thiết bị khi mở màn hình
  useEffect(() => {
    let isMounted = true;
    async function updateGps() {
      const pos = await fetchFreshGpsPosition(4000);
      if (isMounted && pos) {
        setCurrentPosition(pos);
      }
    }
    void updateGps();
    const interval = setInterval(updateGps, 5000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  // Toạ độ hiệu lực: Chỉ lấy từ chính bức ảnh đã chọn
  const effectiveCoords: { latitude: number; longitude: number } | null = useMemo(() => {
    if (photo?.gps) {
      return photo.gps;
    }
    return null;
  }, [photo?.gps]);

  // Khoảng cách từ vị trí ảnh tới vị trí biển báo gốc
  const distanceMeters = useMemo(() => {
    if (!effectiveCoords || Number.isNaN(targetLat) || Number.isNaN(targetLon)) {
      return null;
    }
    return calculateDistanceMeters(
      [effectiveCoords.longitude, effectiveCoords.latitude],
      [targetLon, targetLat],
    );
  }, [effectiveCoords, targetLat, targetLon]);

  const isWithinGeofence = distanceMeters != null && distanceMeters <= 100;

  // Cự ly hiện tại từ vị trí của surveyor đến biển báo
  const deviceDistanceMeters = useMemo(() => {
    if (!currentPosition || Number.isNaN(targetLat) || Number.isNaN(targetLon)) {
      return null;
    }
    return calculateDistanceMeters(currentPosition, [targetLon, targetLat]);
  }, [currentPosition, targetLat, targetLon]);

  const isDeviceNear = deviceDistanceMeters != null && deviceDistanceMeters <= 100;

  const handleOpenDirections = useCallback(() => {
    void navigateToSign({
      latitude: hasValidTargetCoords ? targetLat : null,
      longitude: hasValidTargetCoords ? targetLon : null,
      title: signTitle,
      subtitle: resolvedTargetAddress,
      signId: candidateId,
      returnPath: '/work/recaptures',
    });
  }, [
    candidateId,
    hasValidTargetCoords,
    navigateToSign,
    resolvedTargetAddress,
    signTitle,
    targetLat,
    targetLon,
  ]);

  const handleConfirmAndroidAssets = useCallback(
    async (assets: SelectedSurveyMedia[]) => {
      const asset = assets[0];
      if (!asset) return;

      let gps = asset.gps ? { latitude: asset.gps.latitude, longitude: asset.gps.longitude } : null;

      if (!gps && asset.isLiveCapture) {
        const freshGps = await fetchFreshGpsPosition(3000);
        if (freshGps) {
          gps = { latitude: freshGps[1], longitude: freshGps[0] };
        } else if (currentPosition) {
          gps = { latitude: currentPosition[1], longitude: currentPosition[0] };
        }
      }

      if (!gps) {
        Alert.alert(
          asset.isLiveCapture ? 'Không lấy được vị trí GPS' : 'Ảnh không có toạ độ GPS',
          asset.isLiveCapture
            ? 'Không thể xác định vị trí hiện tại của thiết bị. Vui lòng bật định vị GPS trên điện thoại để chụp ảnh tại hiện trường.'
            : 'Bức ảnh này không chứa thông tin định vị (EXIF metadata). Vui lòng chọn ảnh gốc có lưu vị trí hoặc chụp ảnh trực tiếp tại hiện trường.',
        );
        return;
      }

      setPhoto({
        uri: asset.uri,
        fileName: asset.fileName || `recapture-${Date.now()}.jpg`,
        mimeType: asset.mimeType || 'image/jpeg',
        assetId: asset.assetId,
        gps,
        source: asset.isLiveCapture ? 'camera' : 'library',
        hasExifGps: !asset.isLiveCapture,
      });
      setIsAndroidGalleryVisible(false);
    },
    [currentPosition],
  );

  // Mở AndroidGalleryModal (kiểm tra quyền đã cấp trước để tránh bật trùng sheet Limited Access trên Android 14+)
  const handleOpenGallery = async () => {
    if (isOpeningGallery || submitMutation.isPending) return;
    setIsOpeningGallery(true);

    try {
      if (Platform.OS === 'android') {
        const permission = await ensureMediaLibraryPermission();
        if (permission.status !== 'granted') {
          Alert.alert('Cần quyền thư viện ảnh', MEDIA_LIBRARY_PERMISSION_REQUIRED_PHOTOS_MESSAGE);
          return;
        }
        setIsAndroidGalleryVisible(true);
        return;
      }

      // iOS / Web: Thư viện ảnh hỗ trợ EXIF
      const result = await ImagePicker.launchImageLibraryAsync({
        allowsMultipleSelection: false,
        selectionLimit: 1,
        defaultTab: 'photos',
        exif: true,
        mediaTypes: ['images'],
        presentationStyle: ImagePicker.UIImagePickerPresentationStyle?.PAGE_SHEET,
        quality: 1,
      });

      if (!result.canceled && result.assets?.[0]) {
        const a = result.assets[0];
        let exifGps = extractImageGpsCoordinates(a.exif);
        if (!exifGps) {
          exifGps = await extractGpsFromImageFile(a.uri);
        }

        if (!exifGps) {
          Alert.alert(
            'Ảnh không có toạ độ GPS',
            'Bức ảnh này không chứa thông tin định vị (EXIF metadata). Vui lòng chọn ảnh gốc có lưu vị trí hoặc chụp ảnh trực tiếp tại hiện trường.',
          );
          return;
        }

        setPhoto({
          uri: a.uri,
          fileName: a.fileName || `recapture-lib-${Date.now()}.jpg`,
          mimeType: a.mimeType || 'image/jpeg',
          assetId: a.assetId ?? undefined,
          gps: exifGps,
          source: 'library',
          hasExifGps: true,
        });
      }
    } catch (err) {
      console.error('[Recapture] Pick image error:', err);
      Alert.alert('Lỗi', 'Không thể chọn ảnh từ thiết bị.');
    } finally {
      setIsOpeningGallery(false);
    }
  };

  // Nộp ảnh chụp lại
  const handleSubmit = async () => {
    if (!candidateId) {
      Alert.alert('Lỗi', 'Không tìm thấy mã hồ sơ biển báo.');
      return;
    }
    if (!photo) {
      Alert.alert('Chưa có ảnh', 'Vui lòng chụp ảnh hoặc chọn ảnh thực địa của biển báo.');
      return;
    }
    if (!effectiveCoords) {
      Alert.alert(
        'Chưa có toạ độ vị trí',
        photo.source === 'library'
          ? 'Ảnh từ thư viện không có metadata GPS. Vui lòng chọn ảnh có lưu toạ độ hoặc chụp ảnh trực tiếp tại hiện trường.'
          : 'Không thể xác định vị trí chụp. Vui lòng bật định vị GPS trên thiết bị.',
      );
      return;
    }
    if (!isWithinGeofence) {
      Alert.alert(
        'Không đủ điều kiện khoảng cách',
        `Vị trí ảnh chụp cách biển báo gốc ${Math.round(distanceMeters ?? 0)}m (Quy định: ≤ 100m). Vui lòng di chuyển đến gần biển báo hoặc chọn ảnh chụp thực địa có lưu toạ độ GPS.`,
      );
      return;
    }

    try {
      const fileName = photo.fileName || 'recapture-evidence.jpg';
      const mimeType = photo.mimeType || 'image/jpeg';
      const fileBlob = await uriToBlob(photo.uri, mimeType);

      const formData = new FormData();
      formData.append('latitude', String(effectiveCoords.latitude));
      formData.append('longitude', String(effectiveCoords.longitude));

      // Backend NestJS FileFieldsInterceptor yêu cầu cả 2 trường: signCrop và bestFrame
      formData.append('signCrop', fileBlob, fileName);
      formData.append('bestFrame', fileBlob, fileName);

      await submitMutation.mutateAsync({
        candidateId,
        formData,
      });

      Alert.alert(
        'Nộp thành công',
        'Ảnh chụp lại đã được gửi đến ban thẩm định. Báo cáo sẽ được chuyển sang trạng thái chờ duyệt.',
        [
          {
            text: 'OK',
            onPress: () => router.back(),
          },
        ],
      );
    } catch (err: any) {
      console.error('[Recapture] Submit failed:', err);
      Alert.alert('Nộp thất bại', err?.message || 'Có lỗi xảy ra khi nộp ảnh chụp lại.');
    }
  };

  const reasonMeta = REASON_LABELS[reason] || {
    label: reason,
    color: '#DC2626',
    bg: 'rgba(220, 38, 38, 0.1)',
  };

  const currentSelectedSurveyAssets: SelectedSurveyMedia[] = photo
    ? [
        {
          uri: photo.uri,
          type: 'image',
          fileName: photo.fileName,
          mimeType: photo.mimeType,
          assetId: photo.assetId,
          gps: photo.gps,
          isLiveCapture: photo.source === 'camera',
        },
      ]
    : [];

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <AndroidGalleryModal
        currentSelectedAssets={currentSelectedSurveyAssets}
        initialSelectedAssetIds={photo?.assetId ? [photo.assetId] : []}
        maxSelection={1}
        mediaType="photo"
        onClose={() => setIsAndroidGalleryVisible(false)}
        onConfirm={handleConfirmAndroidAssets}
        visible={isAndroidGalleryVisible}
      />

      <SafeAreaView edges={['top']} style={styles.safeArea}>
        {/* Top Header */}
        <View
          style={[
            styles.topBar,
            {
              backgroundColor: theme.backgroundElement,
              borderBottomColor: theme.border,
            },
          ]}
        >
          <AppButton
            accessibilityLabel="Quay lại danh sách chụp lại"
            onPress={() => router.back()}
            pressedOpacity={0.6}
            style={styles.backButton}
            variant="ghost"
          >
            <MaterialCommunityIcons color={theme.text} name="arrow-left" size={22} />
          </AppButton>

          <View style={styles.topBarTitle}>
            <Text style={[styles.screenTitle, { color: theme.text }]}>Yêu cầu chụp lại</Text>
            <Text style={[styles.screenSubtitle, { color: theme.grey }]}>
              Hồ sơ #{candidateId ? candidateId.slice(0, 8) : ''}
            </Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {/* Card 1: Thông tin biển báo cần chụp lại */}
          <View
            style={[
              styles.infoCard,
              { backgroundColor: theme.backgroundElement, borderColor: theme.border },
            ]}
          >
            <View style={styles.infoTop}>
              <View
                style={[
                  styles.oldImageWrapper,
                  { backgroundColor: theme.neutral, borderColor: theme.border },
                ]}
              >
                {oldSignCropUrl ? (
                  <ExpoImage
                    contentFit="cover"
                    source={{ uri: oldSignCropUrl }}
                    style={styles.oldImage}
                  />
                ) : (
                  <MaterialCommunityIcons
                    color={theme.placeholder}
                    name="image-outline"
                    size={26}
                  />
                )}
              </View>

              <View style={styles.infoText}>
                <View style={styles.badgeRow}>
                  <View style={[styles.reasonBadge, { backgroundColor: reasonMeta.bg }]}>
                    <Text style={[styles.reasonBadgeText, { color: reasonMeta.color }]}>
                      {reasonMeta.label}
                    </Text>
                  </View>
                </View>

                <Text numberOfLines={2} style={[styles.targetTitle, { color: theme.text }]}>
                  {signTitle}
                </Text>

                {resolvedTargetAddress ? (
                  <Text numberOfLines={2} style={[styles.addressText, { color: theme.grey }]}>
                    {resolvedTargetAddress}
                  </Text>
                ) : null}
              </View>
            </View>
          </View>

          {/* Thanh trạng thái cự ly (< 100m) & Nút Chỉ đường */}
          <View
            style={[
              styles.proximityCard,
              {
                backgroundColor: isDeviceNear ? 'rgba(22, 163, 74, 0.08)' : theme.secondary,
                borderColor: isDeviceNear ? 'rgba(22, 163, 74, 0.25)' : `${theme.primary}30`,
              },
            ]}
          >
            <View style={styles.proximityContent}>
              <Text
                style={[styles.proximityTitle, { color: isDeviceNear ? '#16A34A' : theme.primary }]}
              >
                {isDeviceNear ? 'Đủ điều kiện chụp (< 100m)' : 'Cần đến gần hơn (< 100m)'}
              </Text>
              <Text style={[styles.proximityDesc, { color: theme.grey }]}>
                {isDeviceNear
                  ? 'Bạn đang trong bán kính 100m quanh biển báo.'
                  : 'Quy định yêu cầu chụp trong bán kính 100m từ vị trí gốc.'}
              </Text>
            </View>

            {!isDeviceNear && (
              <TouchableOpacity
                accessibilityLabel="Chỉ đường tới biển báo"
                accessibilityRole="button"
                activeOpacity={0.7}
                disabled={isNavigatingToSign}
                onPress={handleOpenDirections}
                style={[
                  styles.directNavButton,
                  { backgroundColor: theme.surface, borderColor: `${theme.primary}40` },
                ]}
              >
                <Text style={[styles.directNavButtonText, { color: theme.primary }]}>
                  {isNavigatingToSign ? 'Đang mở...' : 'Chỉ đường'}
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Card 2: Khu vực tải/chụp 1 ảnh thực địa duy nhất (placeholder là nút bấm trực tiếp) */}
          <View
            style={[
              styles.uploadCard,
              { backgroundColor: theme.backgroundElement, borderColor: theme.border },
            ]}
          >
            <View style={styles.cardSectionHeader}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>
                Ảnh chụp thực địa <Text style={styles.requiredStar}>*</Text>
              </Text>
              <Text style={[styles.sectionDesc, { color: theme.grey }]}>
                Chụp trực tiếp tại hiện trường hoặc chọn ảnh có định vị GPS từ thư viện.
              </Text>
            </View>

            <TouchableOpacity
              accessibilityLabel={photo ? 'Đổi ảnh thực địa' : 'Chọn ảnh thực địa'}
              accessibilityRole="button"
              activeOpacity={0.75}
              disabled={isOpeningGallery || submitMutation.isPending}
              onPress={() => void handleOpenGallery()}
              style={[
                photo ? styles.previewContainer : styles.emptyPickBox,
                !photo && { backgroundColor: theme.neutral, borderColor: theme.border },
              ]}
            >
              {photo ? (
                <>
                  <ExpoImage
                    contentFit="cover"
                    source={{ uri: photo.uri }}
                    style={styles.previewImage}
                  />

                  <View style={styles.previewOverlayBadge}>
                    <MaterialCommunityIcons
                      color={photo.source === 'library' ? '#16A34A' : theme.primary}
                      name={photo.source === 'library' ? 'check-circle' : 'crosshairs-gps'}
                      size={14}
                    />
                    <Text
                      style={[
                        styles.previewBadgeText,
                        { color: photo.source === 'library' ? '#16A34A' : theme.primary },
                      ]}
                    >
                      {photo.source === 'library'
                        ? `GPS từ metadata ảnh (${photo.gps?.latitude.toFixed(4)}°, ${photo.gps?.longitude.toFixed(4)}°)`
                        : `GPS chụp tại chỗ (${photo.gps?.latitude.toFixed(4)}°, ${photo.gps?.longitude.toFixed(4)}°)`}
                    </Text>
                  </View>

                  <View style={styles.changePhotoHint}>
                    <MaterialCommunityIcons color="#FFFFFF" name="image-edit-outline" size={14} />
                    <Text style={styles.changePhotoHintText}>Nhấn để đổi ảnh</Text>
                  </View>
                </>
              ) : (
                <>
                  <MaterialCommunityIcons
                    color={theme.placeholder}
                    name="camera-plus-outline"
                    size={42}
                  />
                  <Text style={[styles.emptyPickTitle, { color: theme.text }]}>
                    {isOpeningGallery ? 'Đang mở thư viện...' : 'Chọn hoặc chụp ảnh thực địa'}
                  </Text>
                  <Text style={[styles.emptyPickDesc, { color: theme.grey }]}>
                    Nhấn vào đây để chụp tại hiện trường hoặc chọn ảnh từ album có toạ độ GPS.
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          {/* Card 3: Nút Nộp ảnh */}
          <View style={styles.submitSection}>
            <AppButton
              accessibilityLabel="Nộp ảnh chụp lại"
              disabled={!photo || submitMutation.isPending}
              onPress={handleSubmit}
              style={[
                styles.submitButton,
                { backgroundColor: theme.primary },
                (!photo || submitMutation.isPending) && styles.submitButtonDisabled,
              ]}
              variant="primary"
            >
              {submitMutation.isPending ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <>
                  <MaterialCommunityIcons color="#FFFFFF" name="cloud-upload-outline" size={20} />
                  <Text style={styles.submitButtonText}>Nộp ảnh chụp lại</Text>
                </>
              )}
            </AppButton>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderBottomWidth: 1,
    gap: Spacing.two,
  },
  backButton: {
    width: 40,
    height: 40,
    minHeight: 40,
    paddingHorizontal: 0,
    paddingVertical: 0,
    borderRadius: Rounded.round,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBarTitle: {
    flex: 1,
    gap: 2,
  },
  screenTitle: {
    fontFamily: Fonts.title,
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 26,
  },
  screenSubtitle: {
    fontFamily: Fonts.body,
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 16,
  },
  content: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.six,
    gap: Spacing.three,
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    width: '100%',
  },
  infoCard: {
    borderRadius: Rounded.lg,
    borderWidth: 1,
    padding: Spacing.three,
    gap: Spacing.two,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  infoTop: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  oldImageWrapper: {
    width: 72,
    height: 72,
    borderRadius: Rounded.md,
    overflow: 'hidden',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  oldImage: {
    width: '100%',
    height: '100%',
  },
  infoText: {
    flex: 1,
    justifyContent: 'center',
    gap: 3,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  reasonBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Rounded.sm,
  },
  reasonBadgeText: {
    fontSize: 11,
    fontFamily: Fonts.body,
    fontWeight: '700',
  },
  targetTitle: {
    fontSize: 15,
    fontFamily: Fonts.body,
    fontWeight: '700',
    lineHeight: 20,
  },
  addressText: {
    fontSize: 12,
    fontFamily: Fonts.body,
    lineHeight: 16,
    marginTop: 1,
  },
  proximityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
    borderRadius: Rounded.lg,
    borderWidth: 1,
  },
  proximityContent: {
    flex: 1,
    gap: 2,
  },
  proximityTitle: {
    fontSize: 13,
    fontFamily: Fonts.body,
    fontWeight: '700',
  },
  proximityDesc: {
    fontSize: 11,
    fontFamily: Fonts.body,
    lineHeight: 15,
  },
  directNavButton: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Rounded.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  directNavButtonText: {
    fontSize: 12,
    fontFamily: Fonts.body,
    fontWeight: '700',
  },
  uploadCard: {
    borderRadius: Rounded.lg,
    borderWidth: 1,
    padding: Spacing.three,
    gap: Spacing.two,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  cardSectionHeader: {
    gap: 2,
  },
  sectionTitle: {
    fontSize: 15,
    fontFamily: Fonts.body,
    fontWeight: '700',
  },
  requiredStar: {
    color: '#EF4444',
  },
  sectionDesc: {
    fontSize: 12,
    fontFamily: Fonts.body,
    lineHeight: 16,
  },
  previewContainer: {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: Rounded.md,
    marginTop: 4,
  },
  previewImage: {
    width: '100%',
    height: 220,
    borderRadius: Rounded.md,
  },
  previewOverlayBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Rounded.sm,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  previewBadgeText: {
    fontSize: 11,
    fontFamily: Fonts.body,
    fontWeight: '700',
  },
  changePhotoHint: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Rounded.round,
  },
  changePhotoHintText: {
    fontSize: 11,
    fontFamily: Fonts.body,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  emptyPickBox: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Rounded.md,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    paddingVertical: Spacing.five,
    paddingHorizontal: Spacing.three,
    gap: Spacing.one,
    marginTop: 4,
  },
  emptyPickTitle: {
    fontSize: 14,
    fontFamily: Fonts.body,
    fontWeight: '700',
    marginTop: 4,
    textAlign: 'center',
  },
  emptyPickDesc: {
    fontSize: 12,
    fontFamily: Fonts.body,
    textAlign: 'center',
    lineHeight: 16,
  },
  submitSection: {
    marginTop: Spacing.two,
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    borderRadius: Rounded.md,
    backgroundColor: '#007B8B',
  },
  submitButtonDisabled: {
    opacity: 0.5,
  },
  submitButtonText: {
    fontSize: 15,
    fontFamily: Fonts.body,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});

export default RecaptureCameraScreen;
