import type { CameraRef, MapRef, StyleSpecification } from '@maplibre/maplibre-react-native';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { RouteSign } from '@/api/navigation/navigation';
import type { MapCoordinate } from '@/types/navigationType';
import type { FindSignsInBoundsParams } from '@/types/signMapType';
import { useTheme } from '@/hooks/use-theme';
import { getMapLibre, type MapLibreModule } from '@/services/maplibre';
import {
  INTERACTIVE_MAP_CLIENT_TITLE,
  MAPLIBRE_NOT_REGISTERED_MESSAGE,
} from '@/constants/message';
import { RevalidationSignMarker } from './revalidation-sign-marker';

export type RevalidationMapViewProps = {
  signs?: RouteSign[];
  selectedSignId?: string | null;
  onSignPress?: (sign: RouteSign) => void;
  onMapPress?: () => void;
  onBoundsChange?: (bounds: FindSignsInBoundsParams) => void;
  userCoordinate?: MapCoordinate;
  focusCoordinate?: MapCoordinate;
  focusRequestId?: number;
  zoomLevel?: number;
  zoomRequestId?: number;
};

import { env } from '@/config/env';

const mapTileUrl = env.mapTileUrl;

const openStreetMapStyle: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: [mapTileUrl],
      tileSize: 256,
      attribution: 'Esri, HERE, Garmin, USGS, OpenStreetMap contributors, GIS user community',
    },
  },
  layers: [
    {
      id: 'osm',
      type: 'raster',
      source: 'osm',
    },
  ],
};

function loadMapLibre(): MapLibreModule | null {
  return getMapLibre();
}

function isValidCoordinate(coord?: MapCoordinate): coord is [number, number] {
  return (
    Array.isArray(coord) &&
    coord.length === 2 &&
    typeof coord[0] === 'number' &&
    typeof coord[1] === 'number' &&
    Number.isFinite(coord[0]) &&
    Number.isFinite(coord[1]) &&
    coord[0] >= -180 &&
    coord[0] <= 180 &&
    coord[1] >= -90 &&
    coord[1] <= 90
  );
}

export function RevalidationMapView({
  signs = [],
  selectedSignId,
  onSignPress,
  onMapPress,
  onBoundsChange,
  userCoordinate,
  focusCoordinate,
  focusRequestId = 0,
  zoomLevel,
  zoomRequestId = 0,
}: RevalidationMapViewProps) {
  const theme = useTheme();
  const mapRef = useRef<MapRef>(null);
  const cameraRef = useRef<CameraRef>(null);
  const isMapReadyRef = useRef(false);
  const isMountedRef = useRef(true);
  const boundsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastHandledFocusRequestIdRef = useRef(focusRequestId);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      isMapReadyRef.current = false;
      if (boundsTimerRef.current) {
        clearTimeout(boundsTimerRef.current);
        boundsTimerRef.current = null;
      }
    };
  }, []);

  const reportBounds = useCallback(
    (rawBounds?: [number, number, number, number]) => {
      if (!isMountedRef.current) return;
      if (!Array.isArray(rawBounds) || rawBounds.length < 4) return;
      const [minLon, minLat, maxLon, maxLat] = rawBounds;
      if (
        !Number.isFinite(minLon) ||
        !Number.isFinite(minLat) ||
        !Number.isFinite(maxLon) ||
        !Number.isFinite(maxLat)
      ) {
        return;
      }
      onBoundsChange?.({ minLon, minLat, maxLon, maxLat });
    },
    [onBoundsChange],
  );

  const mapLibre = loadMapLibre();

  useEffect(() => {
    if (
      zoomRequestId === 0 ||
      zoomLevel === undefined ||
      !isMapReadyRef.current ||
      !cameraRef.current
    ) {
      return;
    }
    try {
      void cameraRef.current.setStop({
        zoom: Math.min(zoomLevel, 17.5),
        duration: 600,
        easing: 'ease',
      });
    } catch {
      // Camera native view may not be attached yet; declarative zoom prop handles initial state.
    }
  }, [zoomLevel, zoomRequestId]);

  useEffect(() => {
    if (
      focusRequestId === 0 ||
      focusRequestId === lastHandledFocusRequestIdRef.current ||
      !isValidCoordinate(focusCoordinate)
    ) {
      return;
    }
    lastHandledFocusRequestIdRef.current = focusRequestId;

    // Defer imperative flyTo until native MapLibre finishes loading to avoid bridge/JS thread crashes on mount
    if (!isMapReadyRef.current || !cameraRef.current) {
      return;
    }

    try {
      cameraRef.current.flyTo({
        center: focusCoordinate,
        duration: 700,
        zoom: Math.min(zoomLevel ?? 14.5, 17.5),
      });
    } catch {
      // Ignore if native camera ref is not yet ready; declarative Camera stop still applies.
    }

    if (boundsTimerRef.current) {
      clearTimeout(boundsTimerRef.current);
    }
    boundsTimerRef.current = setTimeout(() => {
      if (isMountedRef.current) {
        void mapRef.current?.getBounds().then(reportBounds).catch(() => {});
      }
    }, 800);
  }, [focusCoordinate, focusRequestId, zoomLevel, reportBounds]);

  const cameraCenter: [number, number] = isValidCoordinate(focusCoordinate)
    ? focusCoordinate
    : isValidCoordinate(userCoordinate)
      ? userCoordinate
      : [106.6955, 10.7769];

  const validSigns = useMemo(
    () => signs.filter((sign) => isValidCoordinate(sign.coordinate)),
    [signs],
  );

  if (!mapLibre) {
    return (
      <View style={[styles.fallback, { backgroundColor: theme.background }]}>
        <View style={[styles.fallbackPanel, { backgroundColor: theme.backgroundElement }]}>
          <Text style={[styles.fallbackTitle, { color: theme.text }]}>{INTERACTIVE_MAP_CLIENT_TITLE}</Text>
          <Text style={[styles.fallbackCopy, { color: theme.textSecondary }]}>
            {MAPLIBRE_NOT_REGISTERED_MESSAGE}
          </Text>
        </View>
      </View>
    );
  }

  const { Camera, Map, Marker } = mapLibre;

  return (
    <Map
      attribution
      attributionPosition={{ bottom: 8, right: 8 }}
      compass={false}
      logo={false}
      mapStyle={openStreetMapStyle}
      onDidFinishLoadingMap={() => {
        isMapReadyRef.current = true;
        lastHandledFocusRequestIdRef.current = focusRequestId;
        void mapRef.current?.getBounds().then(reportBounds).catch(() => {});
      }}
      onPress={() => onMapPress?.()}
      onRegionDidChange={(event: { nativeEvent: { bounds: [number, number, number, number] } }) =>
        reportBounds(event.nativeEvent.bounds)
      }
      ref={mapRef}
      style={styles.map}
      touchPitch={false}
      touchRotate
    >
      <Camera
        center={cameraCenter}
        duration={isMapReadyRef.current ? 700 : 0}
        easing={isMapReadyRef.current ? 'fly' : undefined}
        key="reval-camera"
        maxZoom={17.5}
        minZoom={10}
        ref={cameraRef}
        zoom={Math.min(zoomLevel ?? 14.5, 17.5)}
      />

      {/* Render Verified Signs with Freshness Indicators */}
      {validSigns.map((sign) => {
          const isSelected = selectedSignId === sign.id;
          const isDimmed = Boolean(selectedSignId && !isSelected);
          return (
            <Marker
              anchor="center"
              id={`reval-sign-${sign.id}`}
              key={sign.id}
              lngLat={sign.coordinate}
              onPress={() => onSignPress?.(sign)}
            >
              <RevalidationSignMarker isDimmed={isDimmed} isSelected={isSelected} sign={sign} />
            </Marker>
          );
        })}

    </Map>
  );
}

const styles = StyleSheet.create({
  map: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  fallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  fallbackPanel: {
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    maxWidth: 360,
  },
  fallbackTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 8,
  },
  fallbackCopy: {
    fontSize: 13,
    lineHeight: 18,
  },
});
