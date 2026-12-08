import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Platform, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons, MaterialCommunityIcons, MaterialIcons } from '@expo/vector-icons';
import { AppButton } from '@/components/button';
import { AppToast } from '@/components/toast';
import { Badge } from '@/components/badge';
import { NavigationManeuverBanner } from '@/components/navigation-maneuver-banner';
import {
  NavigationSignVerifyCard,
  type SignVerifyResult,
} from '@/components/navigation-sign-verify-card';
import { Spacing } from '@/constants/theme';
import type { MapCoordinate, VehicleMode } from '@/types/navigationType';
import { useTheme } from '@/hooks/use-theme';
import { useOptionalSession } from '@/context/session-provider';
import { useNavigationActive } from '@/context/navigation-active-provider';
import { useSignFilter, type SignFilterPreset } from '@/context/sign-filter-provider';
import {
  useGetSavedRoute,
  useGetSavedRouteSigns,
} from '@/feature/saved-routes/hooks/use-saved-routes';
import { NavigationMapView } from '../components/navigation-map-view';
import { NavigationCompleteModal } from '../components/navigation-complete-modal';
import {
  getNavigationRoute,
  type NavigationStep,
  type RouteSign,
} from '@/api/navigation/navigation';
import { resolveLocation, formatResolvedLocationTitle } from '@/api/spatial/spatial';
import {
  useEndNavigationSession,
  useGetNavigationRoute,
  useInitiateNavigationSession,
} from '../hooks/use-navigation';
import { calculateDistanceMeters } from '../utils/geo';
import { useGetSignsAlongRoute, useGetSignsInBounds } from '../hooks/use-signs';
import { confirmSignPresence } from '@/api/sign-map/sign-map';
import { useSignProximityAlert } from '../hooks/use-sign-proximity-alert';
import { speechService } from '@/services/speech';
import { getStorageItemAsync, setStorageItemAsync } from '@/hooks/use-storage';
import type { FindSignsInBoundsParams } from '@/types/signMapType';
import { getRouteProgressInfo, getRouteProgressMeters } from '../utils/route-progress';
import { resolveImageUrl, TARGET_SIGN_IMAGE_URL, deduplicateRouteSigns } from '../utils/signs';
import { getMapLibre } from '@/services/maplibre';
import { useGetWallet } from '@/feature/credits/hooks/use-wallet';
import { useGetUnreadNotificationCount } from '@/feature/notifications/hooks/use-notifications';
import { ensureLocationPermission, fetchFreshGpsPosition } from '../utils/gps';
import {
  ALLOW_LOCATION_ACCESS_MESSAGE,
  GPS_NATIVE_BUILD_REQUIRED_MESSAGE,
  GPS_UNAVAILABLE_MESSAGE,
  INSUFFICIENT_CREDITS_NAVIGATION_MESSAGE,
  LOCATION_PERMISSION_REQUIRED_NAVIGATION_MESSAGE,
  ROUTE_LOADING_MESSAGE,
  UNABLE_TO_GET_CURRENT_LOCATION_MESSAGE,
  UNABLE_TO_LOAD_SIGNS_FOR_ROUTE_MESSAGE,
  UNABLE_TO_LOAD_SIGNS_MESSAGE,
} from '@/constants/message';
import { SIGN_CATEGORIES, type SignCategory, getSignCategory } from '@/constants/sign-categories';

import {
  formatManeuverDistance,
  formatRouteInstruction,
  getManeuverSymbol,
} from '../utils/navigation-formatters';
import { styles } from '../styles/navigation-map-screen.styles';
import { BookmarkRouteModal } from '../components/bookmark-route-modal';
import {
  NavigationUpcomingSigns,
  type UpcomingSignItem,
} from '../components/navigation-upcoming-signs';
import { HomeSignFilterCard } from '../components/home-sign-filter-card';
import { NavigationTopControls } from '../components/navigation-top-controls';
import { NavigationBottomSheet } from '../components/navigation-bottom-sheet';
import { useNativeGps } from '../hooks/use-native-gps';
import { useAutoReroute } from '../hooks/use-auto-reroute';
import { useNavigationSheetGesture } from '../hooks/use-navigation-sheet-gesture';

export { SIGN_CATEGORIES, type SignCategory, getSignCategory };

const DESTINATION_ARRIVAL_RADIUS_METERS = 35;

export function NavigationMapScreen() {
  const router = useRouter();
  const theme = useTheme();
  const queryClient = useQueryClient();
  const { height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const bottomInset =
    insets.bottom > 0 ? insets.bottom - Spacing.four : Platform.OS === 'ios' ? 34 : 0;

  const { setNavigationActive } = useNavigationActive();
  const {
    destinationId,
    destinationLat,
    destinationLng,
    destinationSubtitle,
    destinationTitle,
    isFreeNavigation,
    reviewerSubmissionId,
    reviewerReturnPath,
    returnToReviewer,
    savedRouteId: paramSavedRouteId,
    startId,
    startLat,
    startLng,
    startTitle,
    vehicleMode: paramVehicleMode,
  } = useLocalSearchParams<{
    destinationId?: string;
    destinationLat?: string;
    destinationLng?: string;
    destinationSubtitle?: string;
    destinationTitle?: string;
    isFreeNavigation?: string;
    reviewerSubmissionId?: string;
    reviewerReturnPath?: string;
    returnToReviewer?: string;
    savedRouteId?: string;
    startId?: string;
    startLat?: string;
    startLng?: string;
    startTitle?: string;
    vehicleMode?: string;
  }>();

  const isFreeReviewerNavigation = isFreeNavigation === 'true';
  const isReturnToReviewer = returnToReviewer === 'true';

  const handleReturnToReviewer = useCallback(() => {
    setSwappedRoute(null);
    setRerouteOrigin(undefined);
    setNavigationSession(undefined);
    setActiveSavedRouteId(undefined);
    resetReroute();
    const targetPath = reviewerReturnPath || '/work/submission-review';
    router.replace({
      pathname: targetPath as any,
      params: reviewerSubmissionId ? { targetSubmissionId: reviewerSubmissionId } : {},
    });
  }, [reviewerReturnPath, reviewerSubmissionId, router]);

  const [activeSavedRouteId, setActiveSavedRouteId] = useState<string | undefined>(
    paramSavedRouteId,
  );
  const lastAppliedSavedRouteIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (paramSavedRouteId) {
      setActiveSavedRouteId(paramSavedRouteId);
    }
  }, [paramSavedRouteId]);

  const session = useOptionalSession()?.session;
  const { data: savedRouteData } = useGetSavedRoute(activeSavedRouteId);
  const { data: savedRouteSignsData } = useGetSavedRouteSigns(activeSavedRouteId);
  const { data: walletData, refetch: refetchWallet } = useGetWallet({
    enabled: Boolean(session),
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: 'always',
  });

  useFocusEffect(
    useCallback(() => {
      if (session) {
        void refetchWallet?.();
      }
    }, [refetchWallet, session]),
  );

  const [isCompleteModalVisible, setIsCompleteModalVisible] = useState(false);
  const [lastNavigatedDestinationTitle, setLastNavigatedDestinationTitle] = useState<
    string | undefined
  >();

  const [swappedRoute, setSwappedRoute] = useState<{
    origin: MapCoordinate;
    originTitle: string;
    destination: {
      category: 'recent' | 'saved';
      coordinate: MapCoordinate;
      id: string;
      subtitle: string;
      title: string;
    };
  } | null>(null);

  const [unbookmarkedRouteSnapshot, setUnbookmarkedRouteSnapshot] = useState<{
    origin: MapCoordinate;
    originTitle: string;
    destination: {
      category: 'recent' | 'saved';
      coordinate: MapCoordinate;
      id: string;
      subtitle: string;
      title: string;
    };
  } | null>(null);

  useEffect(() => {
    setSwappedRoute(null);
    setUnbookmarkedRouteSnapshot(null);
    setRerouteOrigin(undefined);
  }, [destinationId, destinationLat, destinationLng, paramSavedRouteId, startLat, startLng]);

  const baseSelectedDestination = useMemo(() => {
    if (destinationLat && destinationLng) {
      return {
        category: 'recent' as const,
        coordinate: [Number(destinationLng), Number(destinationLat)] as MapCoordinate,
        id: destinationId || 'destination',
        subtitle: destinationSubtitle ?? '',
        title: destinationTitle ?? 'Điểm đến',
      };
    }
    if (savedRouteData) {
      return {
        category: 'saved' as const,
        coordinate: [
          savedRouteData.destinationLongitude,
          savedRouteData.destinationLatitude,
        ] as MapCoordinate,
        id: savedRouteData.id,
        subtitle: savedRouteData.destinationName,
        title: savedRouteData.destinationName || savedRouteData.title,
      };
    }
    return undefined;
  }, [
    destinationId,
    destinationLat,
    destinationLng,
    destinationSubtitle,
    destinationTitle,
    savedRouteData,
  ]);

  const isCustomStart = false;
  const customStartCoordinate = undefined;
  const fallbackCurrentLocation = useMemo(
    () =>
      startLng && startLat ? ([Number(startLng), Number(startLat)] as MapCoordinate) : undefined,
    [startLat, startLng],
  );

  const { userCoordinate, userHeading, setUserCoordinate, startGpsListening } =
    useNativeGps(fallbackCurrentLocation);

  const [initialGpsOrigin, setInitialGpsOrigin] = useState<MapCoordinate | undefined>(
    fallbackCurrentLocation,
  );

  const [resolvedOriginTitle, setResolvedOriginTitle] = useState<string>();

  const basePlannedRouteOrigin =
    savedRouteData && !fallbackCurrentLocation
      ? ([savedRouteData.originLongitude, savedRouteData.originLatitude] as MapCoordinate)
      : (fallbackCurrentLocation ?? initialGpsOrigin);

  const baseRouteStartTitle =
    startTitle ||
    (savedRouteData && !fallbackCurrentLocation
      ? savedRouteData.originName
      : (resolvedOriginTitle ?? 'Vị trí của bạn'));

  const selectedDestination = swappedRoute
    ? swappedRoute.destination
    : (baseSelectedDestination ?? unbookmarkedRouteSnapshot?.destination);
  const plannedRouteOrigin = swappedRoute
    ? swappedRoute.origin
    : (basePlannedRouteOrigin ?? unbookmarkedRouteSnapshot?.origin);
  const routeStartTitle = swappedRoute
    ? swappedRoute.originTitle
    : unbookmarkedRouteSnapshot
      ? unbookmarkedRouteSnapshot.originTitle
      : baseRouteStartTitle;

  useEffect(() => {
    if (fallbackCurrentLocation) {
      setInitialGpsOrigin(fallbackCurrentLocation);
    }
    if (selectedDestination) {
      setMapFocus(undefined);
    }
  }, [destinationId, destinationLat, destinationLng, fallbackCurrentLocation, selectedDestination]);

  const hasCenteredInitialMapRef = useRef(false);
  useEffect(() => {
    if (selectedDestination || hasCenteredInitialMapRef.current) return;
    if (userCoordinate) {
      hasCenteredInitialMapRef.current = true;
      setMapFocus({
        coordinate: userCoordinate,
        requestId: Date.now(),
      });
    }
  }, [selectedDestination, userCoordinate]);

  const [vehicleMode, setVehicleMode] = useState<VehicleMode['id']>(() => {
    if (paramVehicleMode) {
      const mode = paramVehicleMode.toUpperCase();
      if (mode === 'CAR' || mode === 'DRIVING') return 'DRIVING';
      if (mode === 'CYCLING' || mode === 'BICYCLE') return 'CYCLING';
      if (mode === 'WALKING' || mode === 'PEDESTRIAN') return 'WALKING';
      if (mode === 'BIKE' || mode === 'MOTORCYCLE') return 'BIKE';
    }
    return 'DRIVING';
  });

  useEffect(() => {
    if (paramVehicleMode) {
      const mode = paramVehicleMode.toUpperCase();
      if (mode === 'CAR' || mode === 'DRIVING') setVehicleMode('DRIVING');
      else if (mode === 'CYCLING' || mode === 'BICYCLE') setVehicleMode('CYCLING');
      else if (mode === 'WALKING' || mode === 'PEDESTRIAN') setVehicleMode('WALKING');
      else if (mode === 'BIKE' || mode === 'MOTORCYCLE') setVehicleMode('BIKE');
    }
  }, [paramVehicleMode]);
  const isMotorcycleMode = vehicleMode === 'MOTORCYCLE' || vehicleMode === 'BIKE';
  const initiateSessionMutation = useInitiateNavigationSession(session?.accessToken);
  const endSessionMutation = useEndNavigationSession(session?.accessToken);
  const endedSessionIdsRef = useRef<Set<string>>(new Set());

  const concludeBackendSession = useCallback(
    (sessionId?: string) => {
      if (!sessionId || endedSessionIdsRef.current.has(sessionId)) {
        return;
      }
      endedSessionIdsRef.current.add(sessionId);
      void endSessionMutation.mutateAsync(sessionId).catch((error) => {
        console.warn('[NavigationMapScreen] Failed to end navigation session:', error);
      });
    },
    [endSessionMutation],
  );

  useEffect(() => {
    if (isCustomStart || startTitle || savedRouteData || !plannedRouteOrigin) {
      return;
    }

    let isMounted = true;
    const [lon, lat] = plannedRouteOrigin;

    void (async () => {
      try {
        const resolved = await resolveLocation(lat, lon, session?.accessToken);
        const title = formatResolvedLocationTitle(resolved);
        if (isMounted && title) {
          setResolvedOriginTitle(title);
        }
      } catch {
        // keep fallback
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [isCustomStart, startTitle, savedRouteData, plannedRouteOrigin, session?.accessToken]);

  const [navigationSession, setNavigationSession] = useState<{
    hasLiveLocation: boolean;
    destinationId: string;
    vehicleMode: string;
    sessionId?: string;
  }>();

  const isNavigating = Boolean(
    navigationSession &&
    selectedDestination &&
    navigationSession.destinationId === selectedDestination.id,
  );

  useEffect(() => {
    if (
      initialGpsOrigin &&
      !isNavigating &&
      !isCustomStart &&
      !fallbackCurrentLocation &&
      userCoordinate
    ) {
      setInitialGpsOrigin(userCoordinate);
    }
  }, [initialGpsOrigin, isNavigating, isCustomStart, fallbackCurrentLocation, userCoordinate]);

  const routeKey =
    selectedDestination && plannedRouteOrigin
      ? `${plannedRouteOrigin[0]},${plannedRouteOrigin[1]}:${selectedDestination.coordinate[0]},${selectedDestination.coordinate[1]}:${vehicleMode}`
      : undefined;

  const {
    sheetSnapIndex,
    snapTo,
    cycleSnap,
    sheetHeightAnim,
    sheetPanResponder,
    expandableContentOpacity,
  } = useNavigationSheetGesture({
    hasPlannedRouteOrigin: Boolean(plannedRouteOrigin),
    isNavigating,
    destinationId: selectedDestination?.id,
    windowHeight,
    bottomInset,
  });

  const floatingButtonBottom = useMemo(() => {
    return sheetHeightAnim.interpolate({
      inputRange: [0, windowHeight * 0.55, windowHeight * 0.75],
      outputRange: [16, windowHeight * 0.55 + 16, windowHeight * 0.65],
      extrapolate: 'clamp',
    });
  }, [sheetHeightAnim, windowHeight]);

  const floatingButtonOpacity = useMemo(() => {
    return sheetHeightAnim.interpolate({
      inputRange: [0, windowHeight * 0.55, windowHeight * 0.72],
      outputRange: [1, 1, 0],
      extrapolate: 'clamp',
    });
  }, [sheetHeightAnim, windowHeight]);

  const [isStartingNavigation, setIsStartingNavigation] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [locationToast, setLocationToast] = useState<{
    id: number;
    message: string;
  }>();
  const handleDismissToast = useCallback(() => {
    setLocationToast(undefined);
  }, []);

  const [mapFocus, setMapFocus] = useState<{
    coordinate: MapCoordinate;
    requestId: number;
  }>();
  const [navigationActionError, setNavigationError] = useState<string>();

  const [isHomeSignFilterOpen, setIsHomeSignFilterOpen] = useState(false);
  const [isBookmarkModalOpen, setIsBookmarkModalOpen] = useState(false);
  const [isTtsEnabled, setIsTtsEnabled] = useState(true);

  useEffect(() => {
    let isMounted = true;
    getStorageItemAsync('signtrust_tts_enabled')
      .then((val) => {
        if (isMounted && val !== null) {
          const enabled = val === 'true';
          setIsTtsEnabled(enabled);
          speechService.setEnabled(enabled);
        }
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, []);

  const handleToggleTts = useCallback(() => {
    const next = !isTtsEnabled;
    setIsTtsEnabled(next);
    speechService.setEnabled(next);
    void setStorageItemAsync('signtrust_tts_enabled', String(next)).catch(() => {});
    setLocationToast({
      id: Date.now(),
      message: next ? 'Đã bật thông báo giọng nói' : 'Đã tắt thông báo giọng nói',
    });
  }, [isTtsEnabled]);

  const renderTtsToggleButton = (testID?: string) => (
    <AppButton
      accessibilityLabel={isTtsEnabled ? 'Tắt thông báo giọng nói' : 'Bật thông báo giọng nói'}
      onPress={handleToggleTts}
      style={[styles.mapActionButton, styles.locationActionButton, styles.ttsActionButton]}
      testID={testID}
      variant="surface"
    >
      <MaterialCommunityIcons
        name={isTtsEnabled ? 'volume-high' : 'volume-off'}
        size={22}
        color="#000000"
      />
    </AppButton>
  );

  const [selectedMapSign, setSelectedMapSign] = useState<RouteSign | null>(null);

  // Quad query: Fetch Car, Motorcycle, Bicycle, and Walking directions in parallel
  const [rerouteOrigin, setRerouteOrigin] = useState<MapCoordinate>();
  const activeRouteOrigin = rerouteOrigin ?? plannedRouteOrigin;

  const {
    data: carRouteResult,
    isLoading: isCarRouteLoading,
    isPlaceholderData: isCarRoutePlaceholder,
    error: carRouteError,
  } = useGetNavigationRoute(activeRouteOrigin, selectedDestination?.coordinate, 'DRIVING');

  const {
    data: motorcycleRouteResult,
    isLoading: isMotorcycleRouteLoading,
    isPlaceholderData: isMotorcycleRoutePlaceholder,
    error: motorcycleRouteError,
  } = useGetNavigationRoute(activeRouteOrigin, selectedDestination?.coordinate, 'BIKE');

  const {
    data: cyclingRouteResult,
    isLoading: isCyclingRouteLoading,
    isPlaceholderData: isCyclingRoutePlaceholder,
    error: cyclingRouteError,
  } = useGetNavigationRoute(activeRouteOrigin, selectedDestination?.coordinate, 'CYCLING');

  const {
    data: walkingRouteResult,
    isLoading: isWalkingRouteLoading,
    isPlaceholderData: isWalkingRoutePlaceholder,
    error: walkingRouteError,
  } = useGetNavigationRoute(activeRouteOrigin, selectedDestination?.coordinate, 'WALKING');

  const carDuration = carRouteResult?.duration;
  const motorcycleDuration = motorcycleRouteResult?.duration;
  const cyclingDuration = cyclingRouteResult?.duration;
  const walkingDuration = walkingRouteResult?.duration;

  const activeRouteResult =
    vehicleMode === 'CYCLING'
      ? cyclingRouteResult
      : vehicleMode === 'WALKING'
        ? walkingRouteResult
        : isMotorcycleMode
          ? motorcycleRouteResult
          : carRouteResult;

  const isActiveRoutePlaceholder =
    vehicleMode === 'CYCLING'
      ? isCyclingRoutePlaceholder
      : vehicleMode === 'WALKING'
        ? isWalkingRoutePlaceholder
        : isMotorcycleMode
          ? isMotorcycleRoutePlaceholder
          : isCarRoutePlaceholder;

  const activeRouteGeometry = isActiveRoutePlaceholder ? undefined : activeRouteResult?.geometry;

  const activeRouteError =
    vehicleMode === 'CYCLING'
      ? cyclingRouteError
      : vehicleMode === 'WALKING'
        ? walkingRouteError
        : isMotorcycleMode
          ? motorcycleRouteError
          : carRouteError;

  const [mapBounds, setMapBounds] = useState<FindSignsInBoundsParams>();
  const hasSelectedRoute = Boolean(plannedRouteOrigin && selectedDestination);
  const { data: mapSigns = [], error: boundsSignsError } = useGetSignsInBounds(
    mapBounds,
    !hasSelectedRoute,
  );
  const { data: plannedSigns = [], error: routeSignsError } = useGetSignsAlongRoute(
    activeRouteOrigin,
    selectedDestination?.coordinate,
    activeRouteGeometry,
    vehicleMode,
  );

  const navigationError =
    activeRouteError?.message ??
    navigationActionError ??
    (routeSignsError ? UNABLE_TO_LOAD_SIGNS_FOR_ROUTE_MESSAGE : undefined);

  const routeCoordinates = activeRouteResult?.coordinates;

  const { resetReroute } = useAutoReroute({
    isNavigating,
    isCustomStart,
    hasLiveLocation: Boolean(isNavigating && navigationSession?.hasLiveLocation),
    userCoordinate,
    routeCoordinates,
    destinationId: selectedDestination?.id,
    onRerouteTriggered: (newOrigin) => {
      setRerouteOrigin(newOrigin);
    },
    onRerouteApplied: (newOrigin) => {
      // Keep active rerouteOrigin anchored so plannedRouteOrigin (from params or saved route)
      // never reverts the map back to the stale pre-reroute geometry.
      setRerouteOrigin(newOrigin);
      setInitialGpsOrigin(newOrigin);
    },
    onClearNavigationError: () => setNavigationError(undefined),
  });

  const routeDistance = activeRouteResult?.distance;
  const routeDuration = activeRouteResult?.duration;
  const routeSteps = activeRouteResult?.steps;
  const activeDuration = routeDuration ?? 0;

  const userCredits = Number(walletData?.wallet?.balance ?? 0);
  const isRoutePreviewReady = Boolean(
    !isNavigating &&
    plannedRouteOrigin &&
    selectedDestination &&
    activeRouteResult?.coordinates?.length,
  );
  const hasInsufficientCredits =
    !isFreeReviewerNavigation && isRoutePreviewReady && userCredits < 5;

  useEffect(() => {
    if (activeRouteResult?.coordinates?.length && !isNavigating) {
      if (!isFreeReviewerNavigation && userCredits < 5) {
        setNavigationError(INSUFFICIENT_CREDITS_NAVIGATION_MESSAGE);
      } else {
        setNavigationError(undefined);
      }
    }
  }, [activeRouteResult?.coordinates, isFreeReviewerNavigation, isNavigating, userCredits]);

  useEffect(() => {
    setNavigationActive(isNavigating);
    return () => setNavigationActive(false);
  }, [isNavigating, setNavigationActive]);

  useEffect(() => {
    if (isNavigating) {
      setFilterViewMode('categories');
      snapTo(0);
    }
  }, [isNavigating, snapTo]);

  useEffect(() => {
    if (selectedDestination) {
      setSelectedMapSign(null);
    }
  }, [selectedDestination]);

  const hasLiveLocation = Boolean(isNavigating && navigationSession?.hasLiveLocation);

  const visibleSigns = useMemo(() => {
    const corridorSigns = !swappedRoute ? savedRouteSignsData?.signs : undefined;
    const rawSigns =
      corridorSigns && corridorSigns.length > 0
        ? corridorSigns
        : hasSelectedRoute || isNavigating
          ? plannedSigns
          : mapSigns;
    const resolvedSigns = rawSigns.map((sign) => {
      const resolvedCrop = sign.actualCropUrl ? resolveImageUrl(sign.actualCropUrl) : undefined;
      const resolvedFrame =
        sign.actualFrameUrl || (sign as any).actualFrameURl || sign.frameUrl
          ? resolveImageUrl(sign.actualFrameUrl || (sign as any).actualFrameURl || sign.frameUrl)
          : undefined;
      const resolvedImage =
        sign.imageUrl && !sign.imageUrl.includes('mock/')
          ? resolveImageUrl(sign.imageUrl)
          : resolvedCrop || resolvedFrame || TARGET_SIGN_IMAGE_URL;

      return {
        ...sign,
        imageUrl: resolvedImage,
        actualCropUrl: resolvedCrop,
        actualFrameUrl: resolvedFrame,
        actualFrameURl: resolvedFrame,
        frameUrl: resolvedFrame,
      };
    });
    return deduplicateRouteSigns(resolvedSigns);
  }, [
    hasSelectedRoute,
    isNavigating,
    mapSigns,
    plannedSigns,
    savedRouteSignsData?.signs,
    swappedRoute,
  ]);

  const {
    activeCategories,
    activePreset,
    activePresetId,
    presets,
    refetchPresets,
    setActivePresetId,
  } = useSignFilter();

  useEffect(() => {
    if (savedRouteData && !isNavigating) {
      if (lastAppliedSavedRouteIdRef.current !== savedRouteData.id) {
        lastAppliedSavedRouteIdRef.current = savedRouteData.id;
        const modeUpper = savedRouteData.vehicleMode?.toUpperCase();
        if (modeUpper === 'CYCLING' || modeUpper === 'BICYCLE') {
          setVehicleMode('CYCLING');
        } else if (modeUpper === 'WALKING' || modeUpper === 'PEDESTRIAN') {
          setVehicleMode('WALKING');
        } else if (modeUpper === 'MOTORCYCLE' || modeUpper === 'BIKE') {
          setVehicleMode('MOTORCYCLE');
        } else {
          setVehicleMode('DRIVING');
        }
        void setActivePresetId(savedRouteData.id);
        snapTo(1);
      }
    } else if (!savedRouteData) {
      lastAppliedSavedRouteIdRef.current = null;
    }
  }, [savedRouteData, isNavigating, setActivePresetId, snapTo]);

  const [filterViewMode, setFilterViewMode] = useState<'lists' | 'categories'>('lists');
  const [manualCategories, setManualCategories] = useState<Set<SignCategory>>(
    () => new Set(['WARNING', 'MANDATORY', 'PROHIBITORY', 'INFORMATION', 'TEMPORARY']),
  );

  const handleToggleFilterViewMode = useCallback(() => {
    setFilterViewMode((current) => {
      const next = current === 'lists' ? 'categories' : 'lists';
      if (next === 'categories') {
        if (activeCategories && activeCategories.size > 0) {
          setManualCategories(new Set(activeCategories));
        } else {
          setManualCategories(new Set(SIGN_CATEGORIES.map((c) => c.id)));
        }
      }
      return next;
    });
  }, [activeCategories]);

  const handleToggleManualCategory = useCallback((category: SignCategory) => {
    setManualCategories((prev) => {
      const next = new Set(prev);
      if (next.has(category)) {
        next.delete(category);
      } else {
        next.add(category);
      }
      return next;
    });
  }, []);

  const handleSelectPreset = useCallback(
    (id: string | null) => {
      setFilterViewMode('lists');
      void setActivePresetId(id);
      if (id) {
        const found = presets.find((p) => p.id === id);
        if (found?.savedRoute) {
          setActiveSavedRouteId(found.savedRoute.id);
        }
      } else {
        setActiveSavedRouteId(undefined);
      }
    },
    [presets, setActivePresetId],
  );

  const isPresetMatchingCurrentRoute = useCallback(
    (preset: SignFilterPreset): boolean => {
      if (!plannedRouteOrigin || !selectedDestination) return false;

      if (
        activeSavedRouteId &&
        (preset.id === activeSavedRouteId || preset.savedRoute?.id === activeSavedRouteId)
      ) {
        return true;
      }
      if (
        savedRouteData?.id &&
        (preset.id === savedRouteData.id || preset.savedRoute?.id === savedRouteData.id)
      ) {
        return true;
      }

      const sr = preset.savedRoute;
      if (!sr) return false;

      const [currOriginLng, currOriginLat] = plannedRouteOrigin;
      const [currDestLng, currDestLat] = selectedDestination.coordinate;

      const originDiff =
        Math.abs(sr.originLatitude - currOriginLat) + Math.abs(sr.originLongitude - currOriginLng);
      const destDiff =
        Math.abs(sr.destinationLatitude - currDestLat) +
        Math.abs(sr.destinationLongitude - currDestLng);

      if (originDiff < 0.003 && destDiff < 0.003) {
        return true;
      }

      const norm = (s?: string) =>
        (s || '')
          .trim()
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[,\-–—.]/g, ' ')
          .replace(/\s+/g, ' ');

      const srOrigin = norm(sr.originName);
      const srDest = norm(sr.destinationName);
      const currOrigin = norm(routeStartTitle);
      const currDest = norm(selectedDestination.title);

      if (
        srOrigin.length > 2 &&
        srDest.length > 2 &&
        currOrigin.length > 2 &&
        currDest.length > 2 &&
        (srOrigin === currOrigin ||
          currOrigin.includes(srOrigin) ||
          srOrigin.includes(currOrigin)) &&
        (srDest === currDest || currDest.includes(srDest) || srDest.includes(currDest))
      ) {
        return true;
      }

      return false;
    },
    [plannedRouteOrigin, selectedDestination, activeSavedRouteId, savedRouteData, routeStartTitle],
  );

  const routeMatchingPresets = useMemo(() => {
    return presets.filter(isPresetMatchingCurrentRoute);
  }, [presets, isPresetMatchingCurrentRoute]);

  useEffect(() => {
    if (activePresetId && plannedRouteOrigin && selectedDestination) {
      if (activeSavedRouteId && activePresetId === activeSavedRouteId) {
        return;
      }
      if (savedRouteData && activePresetId === savedRouteData.id) {
        return;
      }
      const isMatching = routeMatchingPresets.some((p) => p.id === activePresetId);
      if (!isMatching) {
        void setActivePresetId(null);
      }
    }
  }, [
    activePresetId,
    activeSavedRouteId,
    savedRouteData,
    plannedRouteOrigin,
    selectedDestination,
    routeMatchingPresets,
    setActivePresetId,
  ]);

  const filteredSigns = useMemo(() => {
    const isCategoriesActive =
      isNavigating || filterViewMode === 'categories' || routeMatchingPresets.length === 0;

    if (isCategoriesActive) {
      if (manualCategories.size === SIGN_CATEGORIES.length) {
        return visibleSigns;
      }
      return visibleSigns.filter((sign) => {
        const cat = getSignCategory(sign);
        return manualCategories.has(cat);
      });
    }

    if (!activeCategories || activePresetId === null) {
      return visibleSigns;
    }
    return visibleSigns.filter((sign) => {
      const cat = getSignCategory(sign);
      return activeCategories.has(cat);
    });
  }, [
    isNavigating,
    filterViewMode,
    routeMatchingPresets.length,
    manualCategories,
    visibleSigns,
    activeCategories,
    activePresetId,
  ]);

  const isRouteBookmarked = Boolean(
    !swappedRoute &&
    (activeSavedRouteId ||
      (activePreset?.savedRoute &&
        selectedDestination &&
        activePreset.savedRoute.destinationLatitude === selectedDestination.coordinate[1] &&
        activePreset.savedRoute.destinationLongitude === selectedDestination.coordinate[0])),
  );

  const effectiveBookmarkedRouteId = isRouteBookmarked
    ? (activeSavedRouteId ?? activePreset?.savedRoute?.id)
    : undefined;
  const effectiveSavedRouteData = isRouteBookmarked
    ? (savedRouteData ?? activePreset?.savedRoute ?? null)
    : null;

  const maneuverProgresses = useMemo(
    () =>
      routeSteps?.map((step) =>
        step.maneuver.location && routeCoordinates
          ? getRouteProgressMeters(step.maneuver.location, routeCoordinates)
          : undefined,
      ),
    [routeCoordinates, routeSteps],
  );

  const activeManeuver = useMemo(() => {
    const navigationCoordinate = userCoordinate ?? plannedRouteOrigin;

    if (
      !isNavigating ||
      !navigationCoordinate ||
      !routeCoordinates ||
      !routeSteps?.length ||
      !maneuverProgresses
    ) {
      return undefined;
    }

    const currentProgress = getRouteProgressMeters(navigationCoordinate, routeCoordinates);
    let stepIndex = routeSteps.findIndex((step, index) => {
      const maneuverProgress = maneuverProgresses[index];

      return (
        step.maneuver.type !== 'depart' &&
        maneuverProgress !== undefined &&
        maneuverProgress >= currentProgress + 10
      );
    });

    if (stepIndex < 0) stepIndex = routeSteps.length - 1;

    return {
      distance: Math.max(0, (maneuverProgresses[stepIndex] ?? currentProgress) - currentProgress),
      step: routeSteps[stepIndex],
      stepIndex,
    };
  }, [
    isNavigating,
    maneuverProgresses,
    routeCoordinates,
    plannedRouteOrigin,
    routeSteps,
    userCoordinate,
  ]);

  const currentRouteProgress = useMemo(() => {
    const navigationCoordinate = userCoordinate ?? plannedRouteOrigin;
    if (!isNavigating || !navigationCoordinate || !routeCoordinates?.length) {
      return 0;
    }
    return getRouteProgressMeters(navigationCoordinate, routeCoordinates);
  }, [isNavigating, userCoordinate, plannedRouteOrigin, routeCoordinates]);

  const remainingNavDistance = useMemo(() => {
    if (routeDistance === undefined) return undefined;
    if (!isNavigating) return routeDistance;
    return Math.max(0, routeDistance - currentRouteProgress);
  }, [routeDistance, isNavigating, currentRouteProgress]);

  const remainingNavDuration = useMemo(() => {
    if (activeDuration === undefined || routeDistance === undefined) return activeDuration;
    if (!isNavigating || routeDistance === 0) return activeDuration;
    const fraction = Math.max(0, (remainingNavDistance ?? routeDistance) / routeDistance);
    return Math.max(0, Math.round(activeDuration * fraction));
  }, [activeDuration, routeDistance, isNavigating, remainingNavDistance]);

  const { activeAlert: activeSignAlert } = useSignProximityAlert({
    alertDistanceMeters: 75,
    isNavigating,
    signs: filteredSigns,
    userCoordinate: userCoordinate ?? plannedRouteOrigin,
    userHeading,
    routeCoordinates,
    speechLanguage: 'vi-VN',
    ttsEnabled: isTtsEnabled,
  });

  const upcomingSignsOnRoute: UpcomingSignItem[] = useMemo(() => {
    if (!isNavigating || !routeCoordinates || filteredSigns.length === 0) return [];
    const navigationCoordinate = userCoordinate ?? plannedRouteOrigin;
    if (!navigationCoordinate) return [];
    const userProgress = getRouteProgressMeters(navigationCoordinate, routeCoordinates);
    const signsAhead = filteredSigns
      .filter((sign) => Array.isArray(sign.coordinate) && sign.coordinate.length >= 2)
      .map((sign) => {
        const { progress: signProgress, distanceToRoute } = getRouteProgressInfo(
          sign.coordinate as [number, number],
          routeCoordinates,
        );
        const distanceMeters = Math.max(0, signProgress - userProgress);
        return { ...sign, distanceMeters, distanceToRoute };
      })
      // 1. Must be strictly within the route corridor (<= 35m from the polyline)
      .filter((sign) => sign.distanceToRoute <= 35)
      // 2. Must be ahead of user (at least 5m)
      .filter((sign) => sign.distanceMeters > 5)
      // 3. Deduplicate along route if any multiple records remain within 25m of each other
      .filter((sign, idx, arr) => {
        const firstIdx = arr.findIndex(
          (other) =>
            Math.abs(other.distanceMeters - sign.distanceMeters) <= 25 &&
            ((sign.signCode &&
              other.signCode &&
              sign.signCode.toUpperCase() === other.signCode.toUpperCase()) ||
              (sign.name && other.name && sign.name.toLowerCase() === other.name.toLowerCase())),
        );
        return firstIdx === idx;
      })
      .sort((a, b) => a.distanceMeters - b.distanceMeters)
      .slice(0, 3)
      .reverse();
    return signsAhead;
  }, [isNavigating, routeCoordinates, filteredSigns, userCoordinate, plannedRouteOrigin]);

  const verifiedSignIdsRef = useRef<Set<string>>(new Set());
  const [dismissedVerifySignId, setDismissedVerifySignId] = useState<string>();

  const handleSwitchVehicleMode = useCallback((newMode: VehicleMode['id']) => {
    setVehicleMode(newMode);
    setNavigationSession((prev) => (prev ? { ...prev, vehicleMode: newMode } : undefined));
  }, []);

  const handleBeginNavigation = async () => {
    if (Platform.OS === 'web' || !selectedDestination || !plannedRouteOrigin || !routeKey) return;

    let coords = routeCoordinates;
    if (!coords?.length) {
      try {
        const fetched = await getNavigationRoute(
          plannedRouteOrigin,
          selectedDestination.coordinate,
          vehicleMode,
        );
        coords = fetched?.coordinates;
      } catch {
        // Handled below
      }
    }

    if (!coords?.length) {
      setNavigationError(ROUTE_LOADING_MESSAGE);
      return;
    }

    if (!isFreeReviewerNavigation && userCredits < 5) {
      setNavigationError(INSUFFICIENT_CREDITS_NAVIGATION_MESSAGE);
      setLocationToast({
        id: Date.now(),
        message: INSUFFICIENT_CREDITS_NAVIGATION_MESSAGE,
      });
      return;
    }

    setIsStartingNavigation(true);
    setNavigationError(undefined);

    try {
      const hasPermission = await ensureLocationPermission();
      if (!hasPermission) {
        setLocationToast({
          id: Date.now(),
          message: LOCATION_PERMISSION_REQUIRED_NAVIGATION_MESSAGE,
        });
        setNavigationError(LOCATION_PERMISSION_REQUIRED_NAVIGATION_MESSAGE);
        return;
      }

      let initiatedSessionId: string | undefined;
      if (session?.accessToken && !isFreeReviewerNavigation) {
        try {
          const sessionRes = await initiateSessionMutation.mutateAsync({
            origin: {
              latitude: plannedRouteOrigin[1],
              longitude: plannedRouteOrigin[0],
            },
            destination: {
              latitude: selectedDestination.coordinate[1],
              longitude: selectedDestination.coordinate[0],
            },
            vehicleType: vehicleMode,
          });
          initiatedSessionId = sessionRes?.sessionId ?? sessionRes?.id;
          if (initiatedSessionId) {
            endedSessionIdsRef.current.delete(initiatedSessionId);
          }
        } catch (apiError: any) {
          console.error('[Navigation] Failed to initiate navigation session:', apiError);
          const isInsufficient =
            apiError?.message?.includes('Insufficient') ||
            apiError?.message?.includes('credit') ||
            apiError?.status === 400;
          const errorMsg = isInsufficient
            ? INSUFFICIENT_CREDITS_NAVIGATION_MESSAGE
            : apiError?.message || INSUFFICIENT_CREDITS_NAVIGATION_MESSAGE;

          setNavigationError(errorMsg);
          setLocationToast({
            id: Date.now(),
            message: errorMsg,
          });
          return;
        }
      }

      await startGpsListening();

      if (!isCustomStart) {
        let currentCoord: MapCoordinate | null | undefined = userCoordinate;
        if (!currentCoord) {
          currentCoord = await fetchFreshGpsPosition(3500);
        }

        if (currentCoord) {
          setUserCoordinate(currentCoord);
          setInitialGpsOrigin(currentCoord);
        }
      }

      setNavigationSession({
        hasLiveLocation: true,
        destinationId: selectedDestination.id,
        vehicleMode,
        sessionId: initiatedSessionId,
      });
      setFilterViewMode('categories');
      if (activeCategories && activeCategories.size > 0 && activePresetId !== null) {
        setManualCategories(new Set(activeCategories));
      }
    } catch (error) {
      console.error('[GPS] Failed to begin navigation:', error);
      setNavigationError(GPS_UNAVAILABLE_MESSAGE);
    } finally {
      setIsStartingNavigation(false);
    }
  };

  const handleCurrentLocation = async () => {
    if (isLocating) return;
    setIsLocating(true);

    try {
      const mapLibre = getMapLibre();
      if (!mapLibre) {
        throw new Error(GPS_NATIVE_BUILD_REQUIRED_MESSAGE);
      }
      const hasPermission = await ensureLocationPermission();
      if (!hasPermission) {
        throw new Error(ALLOW_LOCATION_ACCESS_MESSAGE);
      }

      await startGpsListening();

      let coordinate: MapCoordinate | null | undefined = userCoordinate;
      if (!coordinate) {
        coordinate = await fetchFreshGpsPosition(3500);
      }

      if (!coordinate) {
        throw new Error(GPS_UNAVAILABLE_MESSAGE);
      }

      setUserCoordinate(coordinate);
      setMapFocus({
        coordinate,
        requestId: Date.now(),
      });
    } catch (error) {
      console.error('[GPS] handleCurrentLocation error:', error);
      setLocationToast((current) => ({
        id: (current?.id ?? 0) + 1,
        message: error instanceof Error ? error.message : UNABLE_TO_GET_CURRENT_LOCATION_MESSAGE,
      }));
    } finally {
      setIsLocating(false);
    }
  };

  const handleSwapRoute = useCallback(() => {
    if (!selectedDestination || !plannedRouteOrigin) return;

    setRerouteOrigin(undefined);
    setSelectedMapSign(null);
    setMapFocus((current) => ({
      coordinate: undefined as any,
      requestId: (current?.requestId ?? 0) + 1,
    }));

    if (swappedRoute) {
      setSwappedRoute(null);
    } else {
      setSwappedRoute({
        origin: selectedDestination.coordinate,
        originTitle: selectedDestination.title,
        destination: {
          category: 'recent',
          coordinate: plannedRouteOrigin,
          id: `swapped-${Date.now()}`,
          subtitle: routeStartTitle !== 'Vị trí của bạn' ? routeStartTitle : '',
          title: routeStartTitle,
        },
      });
    }

    void queryClient.invalidateQueries({ queryKey: ['navigation-route'] });
    void queryClient.invalidateQueries({ queryKey: ['signs-along-route'] });
  }, [plannedRouteOrigin, queryClient, routeStartTitle, selectedDestination, swappedRoute]);

  const handleCloseRoute = () => {
    setSwappedRoute(null);
    setUnbookmarkedRouteSnapshot(null);
    setRerouteOrigin(undefined);
    if (isNavigating) {
      concludeBackendSession(navigationSession?.sessionId);
      setLastNavigatedDestinationTitle(selectedDestination?.title);
      setNavigationSession(undefined);
      resetReroute();
      snapTo(1);
      return;
    }
    setNavigationSession(undefined);
    setActiveSavedRouteId(undefined);
    resetReroute();
    if (isReturnToReviewer) {
      handleReturnToReviewer();
      return;
    }
    router.replace('/home');
  };

  const handleDismissCompleteModal = () => {
    setIsCompleteModalVisible(false);
    if (isReturnToReviewer) {
      handleReturnToReviewer();
      return;
    }
    router.replace('/home');
  };

  useEffect(() => {
    if (!isNavigating || isCompleteModalVisible || !userCoordinate || !selectedDestination) {
      return;
    }

    const distanceToDestination = calculateDistanceMeters(
      userCoordinate,
      selectedDestination.coordinate,
    );
    if (distanceToDestination <= DESTINATION_ARRIVAL_RADIUS_METERS) {
      concludeBackendSession(navigationSession?.sessionId);
      setSwappedRoute(null);
      setRerouteOrigin(undefined);
      setLastNavigatedDestinationTitle(selectedDestination.title);
      setNavigationSession(undefined);
      resetReroute();
      setIsCompleteModalVisible(true);
    }
  }, [
    concludeBackendSession,
    isCompleteModalVisible,
    isNavigating,
    navigationSession?.sessionId,
    resetReroute,
    selectedDestination,
    userCoordinate,
  ]);

  const handleChangeDestination = () => {
    setSwappedRoute(null);
    router.push('/home/search');
  };

  const handleGo = async () => {
    if (!selectedDestination) return;

    if (Platform.OS !== 'web') {
      setIsStartingNavigation(true);
      try {
        const hasPermission = await ensureLocationPermission();
        if (!hasPermission) {
          setLocationToast({
            id: Date.now(),
            message: LOCATION_PERMISSION_REQUIRED_NAVIGATION_MESSAGE,
          });
          setNavigationError(LOCATION_PERMISSION_REQUIRED_NAVIGATION_MESSAGE);
          return;
        }

        await startGpsListening();

        let currentPos: MapCoordinate | null | undefined = userCoordinate;
        if (!currentPos) {
          currentPos = await fetchFreshGpsPosition(3500);
        }

        if (currentPos) {
          setUserCoordinate(currentPos);
          setInitialGpsOrigin(currentPos);
          return;
        }

        setLocationToast({
          id: Date.now(),
          message: GPS_UNAVAILABLE_MESSAGE,
        });
        setNavigationError(GPS_UNAVAILABLE_MESSAGE);
      } catch (error) {
        console.error('[GPS] handleGo error:', error);
        setLocationToast({
          id: Date.now(),
          message: GPS_UNAVAILABLE_MESSAGE,
        });
        setNavigationError(GPS_UNAVAILABLE_MESSAGE);
      } finally {
        setIsStartingNavigation(false);
      }
      return;
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <View style={styles.map}>
        <NavigationMapView
          onBoundsChange={setMapBounds}
          destination={selectedDestination}
          focusCoordinate={mapFocus?.coordinate}
          focusRequestId={mapFocus?.requestId}
          navigationActive={Platform.OS !== 'web' && isNavigating}
          isNavigatingFeature={isNavigating}
          userCoordinate={userCoordinate}
          hasLiveLocation={hasLiveLocation}
          isCustomStart={isCustomStart}
          routeCoordinates={routeCoordinates}
          routeStart={activeRouteOrigin}
          routeSigns={filteredSigns}
          signs={filteredSigns}
          showCurrentLocation={!isNavigating}
          onSignSelect={setSelectedMapSign}
          vehicleMode={vehicleMode}
        />

        {!hasSelectedRoute && boundsSignsError ? (
          <AppToast message={UNABLE_TO_LOAD_SIGNS_MESSAGE} />
        ) : null}

        {isNavigating && activeManeuver ? (
          <NavigationManeuverBanner
            distance={formatManeuverDistance(activeManeuver.distance)}
            instruction={formatRouteInstruction(activeManeuver.step)}
            symbol={getManeuverSymbol(activeManeuver.step)}
          />
        ) : null}

        {isNavigating &&
        activeSignAlert &&
        !verifiedSignIdsRef.current.has(activeSignAlert.sign.id) &&
        activeSignAlert.sign.id !== dismissedVerifySignId ? (
          <NavigationSignVerifyCard
            distanceMeters={activeSignAlert.distanceMeters}
            sign={activeSignAlert.sign}
            onVerify={async (sign, result: SignVerifyResult) => {
              verifiedSignIdsRef.current.add(sign.id);
              const isPresent = result === 'present';
              try {
                const lat = userCoordinate ? userCoordinate[1] : sign.coordinate[1];
                const lon = userCoordinate ? userCoordinate[0] : sign.coordinate[0];
                const res = await confirmSignPresence(
                  sign.id,
                  {
                    isPresent,
                    reportType: isPresent ? undefined : 'MISSING',
                    navigationSessionId: navigationSession?.sessionId,
                    latitude: lat,
                    longitude: lon,
                    note: isPresent
                      ? 'Tài xế xác nhận biển báo còn tồn tại'
                      : 'Tài xế báo cáo biển báo không còn tại hiện trường',
                  },
                  session?.accessToken || '',
                );

                if (isPresent) {
                  if (res?.creditsAwarded && res.creditsAwarded > 0) {
                    void queryClient.invalidateQueries({ queryKey: ['wallet-balance'] });
                  }
                  void queryClient.invalidateQueries({ queryKey: ['signs', sign.id] });
                } else {
                  void queryClient.invalidateQueries({
                    queryKey: ['revalidation-tasks-in-bounds'],
                  });
                  void queryClient.invalidateQueries({ queryKey: ['revalidation-tasks'] });
                  void queryClient.invalidateQueries({ queryKey: ['all-revalidation-tasks'] });
                }

                setLocationToast({
                  id: Date.now(),
                  message: isPresent
                    ? 'Đã ghi nhận xác nhận biển báo thành công!'
                    : res?.revalidationTaskId
                      ? 'Đã ghi nhận báo cáo! Đủ đồng thuận tài xế, nhiệm vụ tái thẩm định đã được tạo.'
                      : 'Đã ghi nhận báo cáo sai lệch biển báo!',
                });
              } catch (e: any) {
                console.warn('[Navigation] Confirm sign error:', e?.message);
                setLocationToast({
                  id: Date.now(),
                  message: isPresent
                    ? 'Đã ghi nhận xác nhận biển báo thành công!'
                    : 'Đã ghi nhận báo cáo không thấy biển báo!',
                });
              }
            }}
            onDismiss={() => {
              setDismissedVerifySignId(activeSignAlert.sign.id);
            }}
          />
        ) : null}

        <NavigationUpcomingSigns signs={upcomingSignsOnRoute} />

        {/* Floating Re-center and Voice toggle buttons during navigation */}
        {isNavigating ? (
          <Animated.View
            pointerEvents="box-none"
            style={{
              position: 'absolute',
              left: 16,
              right: 16,
              bottom: floatingButtonBottom,
              opacity: floatingButtonOpacity,
              zIndex: 20,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <Pressable
              accessibilityLabel="Căn giữa"
              accessibilityRole="button"
              testID="btn-recenter-map"
              onPress={() => {
                const coord = userCoordinate ?? plannedRouteOrigin;
                if (!coord) return;
                setMapFocus((current) => ({
                  coordinate: coord,
                  requestId: (current?.requestId ?? 0) + 1,
                }));
              }}
              style={({ pressed }) => [
                styles.navRecenterButton,
                {
                  position: 'relative',
                  left: 0,
                  backgroundColor: theme.backgroundElement,
                  borderColor: theme.border,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
            >
              <MaterialCommunityIcons name="navigation-variant" size={16} color={theme.primary} />
              <Text style={[styles.navRecenterText, { color: theme.primary }]}>Căn giữa</Text>
            </Pressable>
            {renderTtsToggleButton('btn-toggle-tts-nav')}
          </Animated.View>
        ) : selectedDestination ? (
          <Animated.View
            pointerEvents="box-none"
            style={{
              position: 'absolute',
              right: 16,
              bottom: floatingButtonBottom,
              opacity: floatingButtonOpacity,
              zIndex: 20,
            }}
          >
            {renderTtsToggleButton('btn-toggle-tts-preview')}
          </Animated.View>
        ) : null}

        {/* Non-navigating Overlay: Top controls, Home filter, and floating map action buttons */}
        {!isNavigating ? (
          <SafeAreaView pointerEvents="box-none" style={styles.overlay}>
            <NavigationTopControls
              selectedDestination={selectedDestination}
              plannedRouteOrigin={plannedRouteOrigin}
              routeStartTitle={routeStartTitle}
              walletBalance={walletData?.wallet?.balance}
              onSearchPress={() => router.push('/home/search')}
              onTopUpPress={() => router.push('/credits/top-up')}
              onNotificationsPress={() => router.push('/notifications')}
              onChangeDestinationPress={handleChangeDestination}
              onSwapRoutePress={handleSwapRoute}
            />

            {isReturnToReviewer ? (
              <View pointerEvents="box-none" style={styles.returnToReviewerContainer}>
                <Pressable
                  accessibilityLabel="Quay lại"
                  onPress={handleReturnToReviewer}
                  style={({ pressed }) => [
                    styles.returnToReviewerPill,
                    { opacity: pressed ? 0.8 : 1 },
                  ]}
                >
                  <MaterialCommunityIcons color="#FFFFFF" name="arrow-left" size={16} />
                  <Text style={styles.returnToReviewerText}>Quay lại</Text>
                </Pressable>
              </View>
            ) : null}

            <HomeSignFilterCard
              isOpen={isHomeSignFilterOpen && !selectedDestination}
              onClose={() => setIsHomeSignFilterOpen(false)}
              filterViewMode={filterViewMode}
              onToggleFilterViewMode={handleToggleFilterViewMode}
              activePresetId={activePresetId}
              onSelectPreset={handleSelectPreset}
              presets={presets}
              manualCategories={manualCategories}
              onToggleManualCategory={handleToggleManualCategory}
              onNavigateToProfileFilter={() => {
                setIsHomeSignFilterOpen(false);
                router.push('/profile/sign-filters');
              }}
            />

            {!selectedDestination && !selectedMapSign ? (
              <View style={styles.mapActions}>
                <AppButton
                  accessibilityLabel={
                    isHomeSignFilterOpen
                      ? 'Đóng danh sách lọc biển báo'
                      : 'Mở danh sách lọc biển báo'
                  }
                  onPress={() => setIsHomeSignFilterOpen((prev) => !prev)}
                  style={[
                    styles.mapActionButton,
                    styles.locationActionButton,
                    {
                      backgroundColor: isHomeSignFilterOpen
                        ? theme.backgroundSelected
                        : theme.backgroundElement,
                      borderColor: isHomeSignFilterOpen ? theme.primary : theme.border,
                    },
                  ]}
                  variant="surface"
                >
                  <MaterialCommunityIcons
                    name="filter-variant"
                    size={22}
                    color={isHomeSignFilterOpen ? theme.primary : theme.text}
                  />
                  {activePresetId !== null ||
                  (filterViewMode === 'categories' &&
                    manualCategories.size < SIGN_CATEGORIES.length) ? (
                    <View style={[styles.filterActiveBadge, { backgroundColor: theme.primary }]} />
                  ) : null}
                </AppButton>
                {renderTtsToggleButton()}

                <AppButton
                  accessibilityLabel={isLocating ? 'Đang xác định vị trí' : 'Về vị trí hiện tại'}
                  disabled={isLocating}
                  onPress={handleCurrentLocation}
                  style={styles.mapActionButton}
                >
                  <MaterialIcons name="my-location" size={22} color={theme.onPrimary} />
                </AppButton>
              </View>
            ) : null}
          </SafeAreaView>
        ) : null}
      </View>

      <NavigationBottomSheet
        sheetHeightAnim={sheetHeightAnim}
        sheetSnapIndex={sheetSnapIndex}
        bottomInset={bottomInset}
        panHandlers={sheetPanResponder.panHandlers}
        onCycleSnap={cycleSnap}
        onSnapTo={snapTo}
        plannedRouteOrigin={plannedRouteOrigin}
        selectedDestination={selectedDestination}
        isNavigating={isNavigating}
        vehicleMode={vehicleMode}
        isMotorcycleMode={isMotorcycleMode}
        onSwitchVehicleMode={handleSwitchVehicleMode}
        carDuration={carDuration}
        isCarRouteLoading={isCarRouteLoading}
        motorcycleDuration={motorcycleDuration}
        isMotorcycleRouteLoading={isMotorcycleRouteLoading}
        cyclingDuration={cyclingDuration}
        isCyclingRouteLoading={isCyclingRouteLoading}
        walkingDuration={walkingDuration}
        isWalkingRouteLoading={isWalkingRouteLoading}
        routeDuration={routeDuration}
        routeDistance={routeDistance}
        activeDuration={activeDuration}
        remainingNavDuration={remainingNavDuration}
        remainingNavDistance={remainingNavDistance}
        navigationError={navigationError}
        expandableContentOpacity={expandableContentOpacity}
        filteredSignsCount={filteredSigns.length}
        visibleSignsCount={visibleSigns.length}
        routeMatchingPresets={routeMatchingPresets}
        filterViewMode={filterViewMode}
        onToggleFilterViewMode={handleToggleFilterViewMode}
        manualCategories={manualCategories}
        onToggleManualCategory={handleToggleManualCategory}
        onSelectAllManualCategories={(selectAll) => {
          if (selectAll) {
            setManualCategories(new Set(SIGN_CATEGORIES.map((c) => c.id)));
          } else {
            setManualCategories(new Set());
          }
        }}
        activePresetId={activePresetId}
        onSelectPreset={handleSelectPreset}
        visibleSigns={visibleSigns}
        isStartingNavigation={isStartingNavigation}
        isStartDisabled={hasInsufficientCredits}
        isFreeNavigation={isFreeReviewerNavigation}
        isRouteBookmarked={isRouteBookmarked}
        onBeginNavigation={handleBeginNavigation}
        onOpenBookmarkModal={() => setIsBookmarkModalOpen(true)}
        onCloseRoute={handleCloseRoute}
        onGo={handleGo}
      />

      <BookmarkRouteModal
        visible={isBookmarkModalOpen}
        onClose={() => setIsBookmarkModalOpen(false)}
        onSaved={(id) => {
          setUnbookmarkedRouteSnapshot(null);
          setActiveSavedRouteId(id);
        }}
        onDeleted={() => {
          if (!destinationLat && !destinationLng && plannedRouteOrigin && selectedDestination) {
            setUnbookmarkedRouteSnapshot({
              origin: plannedRouteOrigin,
              originTitle: routeStartTitle,
              destination: {
                category: 'saved',
                coordinate: selectedDestination.coordinate,
                id: selectedDestination.id,
                subtitle: selectedDestination.subtitle ?? '',
                title: selectedDestination.title,
              },
            });
          }
          setActiveSavedRouteId(undefined);
        }}
        isRouteBookmarked={isRouteBookmarked}
        plannedRouteOrigin={plannedRouteOrigin}
        selectedDestination={selectedDestination}
        routeStartTitle={routeStartTitle}
        vehicleMode={vehicleMode}
        isMotorcycleMode={isMotorcycleMode}
        routeCoordinates={routeCoordinates}
        routeDistance={routeDistance}
        routeDuration={routeDuration}
        activeSavedRouteId={effectiveBookmarkedRouteId}
        savedRouteData={effectiveSavedRouteData}
        activeCategories={activeCategories}
        sessionAccessToken={session?.accessToken}
        onShowToast={(msg) => setLocationToast({ id: Date.now(), message: msg })}
        refetchPresets={refetchPresets}
        setActivePresetId={setActivePresetId}
      />

      {locationToast ? (
        <AppToast
          key={locationToast.id}
          duration={3000}
          message={locationToast.message}
          onDismiss={handleDismissToast}
        />
      ) : null}

      <NavigationCompleteModal
        destinationTitle={lastNavigatedDestinationTitle ?? selectedDestination?.title}
        onDismiss={handleDismissCompleteModal}
        visible={isCompleteModalVisible}
      />
    </View>
  );
}
