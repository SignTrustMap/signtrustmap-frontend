import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Map, Marker, NavigationControl, type StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

import {
  type InstalledOfflineMapPack,
  type MapCoordinate,
  type PreviousLocation,
} from '@/types/navigationType';
import type { RouteSign } from '@/api/navigation/navigation';
import type { FindSignsInBoundsParams } from '@/types/signMapType';
import { useTheme } from '@/hooks/use-theme';
import { offlineMapService } from '@/services/offline-map-service';


type NavigationMapViewProps = {
  onBoundsChange?: (bounds: FindSignsInBoundsParams) => void;
  destination?: PreviousLocation;
  focusCoordinate?: MapCoordinate;
  focusRequestId?: number;
  navigationActive?: boolean;
  routeCoordinates?: MapCoordinate[];
  routeStart?: MapCoordinate;
  routeSigns?: RouteSign[];
  signs?: RouteSign[];
  showCurrentLocation?: boolean;
  isNavigatingFeature?: boolean;
  userCoordinate?: MapCoordinate;
  hasLiveLocation?: boolean;
  isCustomStart?: boolean;
  onSignSelect?: (sign: RouteSign | null) => void;
  vehicleMode?: string;
  locationPin?: MapCoordinate;
  locationPinColor?: string;
  showFocusPin?: boolean;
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

function createSignMarkerElement(sign: RouteSign) {
  const container = document.createElement('div');
  container.style.position = 'relative';
  container.style.width = '36px';
  container.style.height = '36px';
  container.style.display = 'flex';
  container.style.alignItems = 'center';
  container.style.justifyContent = 'center';

  const fallback = document.createElement('div');
  fallback.style.width = '36px';
  fallback.style.height = '36px';
  fallback.style.borderRadius = '18px';
  fallback.style.background = '#FFFFFF';
  fallback.style.border = '2px solid #023C69';
  fallback.style.display = 'none';
  fallback.style.alignItems = 'center';
  fallback.style.justifyContent = 'center';
  fallback.style.fontSize = '18px';
  fallback.innerHTML = '🚸';
  container.appendChild(fallback);

  const marker = document.createElement('img');
  marker.src = sign.imageUrl || sign.actualCropUrl || '';
  marker.alt = sign.name || sign.signCode;
  marker.style.width = '36px';
  marker.style.height = '36px';
  marker.style.objectFit = 'contain';
  marker.style.filter = 'drop-shadow(0 2px 3px rgba(9, 35, 60, 0.24))';
  marker.onerror = () => {
    if (sign.actualCropUrl && marker.src !== sign.actualCropUrl) {
      marker.src = sign.actualCropUrl;
      return;
    }
    marker.style.display = 'none';
    fallback.style.display = 'flex';
  };
  container.appendChild(marker);

  if (!sign.imageUrl && !sign.actualCropUrl) {
    marker.style.display = 'none';
    fallback.style.display = 'flex';
  }

  const rawScore =
    typeof sign.freshnessScore === 'number' && !Number.isNaN(sign.freshnessScore)
      ? sign.freshnessScore
      : undefined;
  const scorePercent =
    rawScore !== undefined
      ? rawScore <= 1
        ? Math.round(rawScore * 100)
        : Math.round(rawScore)
      : 55;
  const color =
    sign.status?.toUpperCase() === 'RETIRED' || scorePercent < 50
      ? '#EF4444'
      : scorePercent >= 80
        ? '#10B981'
        : '#EAB308';

  const dot = document.createElement('div');
  dot.style.position = 'absolute';
  dot.style.bottom = '-1px';
  dot.style.right = '-1px';
  dot.style.width = '10px';
  dot.style.height = '10px';
  dot.style.borderRadius = '5px';
  dot.style.border = '1.5px solid #FFFFFF';
  dot.style.background = color;
  dot.style.boxShadow = '0 1px 2px rgba(0,0,0,0.3)';
  container.appendChild(dot);

  return container;
}

function createDriverMarkerElement(color: string) {
  const halo = document.createElement('div');
  halo.style.width = '58px';
  halo.style.height = '58px';
  halo.style.borderRadius = '29px';
  halo.style.background = 'rgba(0, 123, 139, 0.14)';
  halo.style.display = 'flex';
  halo.style.alignItems = 'center';
  halo.style.justifyContent = 'center';

  const dot = document.createElement('div');
  dot.style.width = '12px';
  dot.style.height = '12px';
  dot.style.border = '2px solid #FFFFFF';
  dot.style.borderRadius = '6px';
  dot.style.background = color;

  halo.appendChild(dot);

  return halo;
}

export { MapLocationPin, type MapLocationPinProps } from './map-location-pin';

function createDestinationMarkerElement() {
  return createLocationPinElement('#EF4444');
}

function createStartMarkerElement() {
  const marker = document.createElement('div');
  marker.style.width = '24px';
  marker.style.height = '24px';
  marker.style.border = '2px solid #FFFFFF';
  marker.style.borderRadius = '12px';
  marker.style.background = '#1767D2';
  marker.style.color = '#FFFFFF';
  marker.style.display = 'flex';
  marker.style.alignItems = 'center';
  marker.style.justifyContent = 'center';
  marker.style.fontSize = '11px';
  marker.style.fontWeight = '900';
  marker.textContent = 'S';

  return marker;
}

function createLocationPinElement(color = '#EF4444') {
  const container = document.createElement('div');
  container.style.display = 'flex';
  container.style.flexDirection = 'column';
  container.style.alignItems = 'center';
  container.style.justifyContent = 'center';
  container.style.width = '32px';
  container.style.height = '42px';

  container.innerHTML = `
    <svg width="32" height="38" viewBox="0 0 24 24" fill="${color}" style="filter: drop-shadow(0 2px 4px rgba(0,0,0,0.35));">
      <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 0 1 0-5 2.5 2.5 0 0 1 0 5z"/>
    </svg>
    <div style="width: 8px; height: 3px; background: rgba(0,0,0,0.25); border-radius: 50%; margin-top: -2px;"></div>
  `;
  return container;
}

export function NavigationMapView({
  onBoundsChange,
  destination,
  focusCoordinate,
  focusRequestId = 0,
  routeCoordinates,
  routeStart,
  routeSigns = [],
  vehicleMode = 'DRIVING',
  locationPin,
  locationPinColor,
  showFocusPin = false,
}: NavigationMapViewProps) {
  const theme = useTheme();
  const effectiveLocationPin = locationPin ?? (showFocusPin ? focusCoordinate : undefined);
  const [activeOfflinePack, setActiveOfflinePack] = useState<InstalledOfflineMapPack | null>(null);
  const destinationMarkerRef = useRef<Marker | null>(null);
  const currentLocationMarkerRef = useRef<Marker | null>(null);
  const locationPinMarkerRef = useRef<Marker | null>(null);
  const mapRef = useRef<Map | null>(null);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const startMarkerRef = useRef<Marker | null>(null);
  const stopSignMarkersRef = useRef<Marker[]>([]);

  const initialCenterRef = useRef(destination?.coordinate ?? focusCoordinate ?? effectiveLocationPin ?? routeStart);

  useEffect(() => {
    if (!mapContainerRef.current) return;

    const map = new Map({
      attributionControl: {
        compact: true,
      },
      center: initialCenterRef.current,
      container: mapContainerRef.current,
      doubleClickZoom: true,
      maxZoom: 17.5,
      minZoom: 11,
      pitchWithRotate: false,
      style: openStreetMapStyle,
      zoom: 15,
    });
    mapRef.current = map;

    map.addControl(new NavigationControl({ showCompass: true }), 'top-right');

    return () => {
      destinationMarkerRef.current?.remove();
      currentLocationMarkerRef.current?.remove();
      startMarkerRef.current?.remove();
      locationPinMarkerRef.current?.remove();
      stopSignMarkersRef.current.forEach((marker) => marker.remove());
      stopSignMarkersRef.current = [];
      destinationMarkerRef.current = null;
      currentLocationMarkerRef.current = null;
      startMarkerRef.current = null;
      locationPinMarkerRef.current = null;
      mapRef.current = null;
      map.remove();
    };
  }, []);

  useEffect(() => {
    void offlineMapService.getActiveOfflinePack().then(setActiveOfflinePack);
    const unsub = offlineMapService.subscribeToMetadata((meta) => {
      const active = meta.activePackId ? meta.installedPacks[meta.activePackId] || null : null;
      setActiveOfflinePack(active);
    });
    return unsub;
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !onBoundsChange) return;

    const reportBounds = () => {
      const bounds = map.getBounds();
      onBoundsChange({
        minLat: bounds.getSouth(),
        minLon: bounds.getWest(),
        maxLat: bounds.getNorth(),
        maxLon: bounds.getEast(),
      });
    };
    map.on('load', reportBounds);
    map.on('moveend', reportBounds);
    if (map.loaded()) reportBounds();
    return () => {
      map.off('load', reportBounds);
      map.off('moveend', reportBounds);
    };
  }, [onBoundsChange, theme.primary]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const dedup: Record<string, RouteSign> = {};
    for (const sign of routeSigns) {
      if (!Array.isArray(sign.coordinate) || sign.coordinate.length < 2) continue;
      const key = `${sign.coordinate[0].toFixed(5)},${sign.coordinate[1].toFixed(5)}_${sign.signCode || sign.name || ''}`;
      const existing = dedup[key];
      if (!existing || (sign.freshnessScore ?? 0) > (existing.freshnessScore ?? 0)) {
        dedup[key] = sign;
      }
    }
    const sorted = Object.values(dedup).sort(
      (a: RouteSign, b: RouteSign) => (a.freshnessScore ?? 0) - (b.freshnessScore ?? 0),
    );

    const markers = sorted.map((sign) => (
      new Marker({ element: createSignMarkerElement(sign) })
        .setLngLat(sign.coordinate)
        .addTo(map)
    ));
    stopSignMarkersRef.current = markers;
    return () => {
      markers.forEach((marker) => marker.remove());
      stopSignMarkersRef.current = [];
    };
  }, [routeSigns, theme.primary]);

  useEffect(() => {
    if (!focusCoordinate || !mapRef.current) return;

    if (!currentLocationMarkerRef.current) {
      currentLocationMarkerRef.current = new Marker({ element: createDriverMarkerElement(theme.primary) })
        .setLngLat(focusCoordinate)
        .addTo(mapRef.current);
    } else {
      currentLocationMarkerRef.current.setLngLat(focusCoordinate);
    }
    mapRef.current.flyTo({ center: focusCoordinate, duration: 700, zoom: 16 });
  }, [focusCoordinate, focusRequestId, theme.primary]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!effectiveLocationPin) {
      locationPinMarkerRef.current?.remove();
      locationPinMarkerRef.current = null;
      return;
    }

    if (!locationPinMarkerRef.current) {
      locationPinMarkerRef.current = new Marker({
        anchor: 'bottom',
        element: createLocationPinElement(locationPinColor || '#EF4444'),
      })
        .setLngLat(effectiveLocationPin)
        .addTo(map);
    } else {
      locationPinMarkerRef.current.setLngLat(effectiveLocationPin);
    }
  }, [effectiveLocationPin, locationPinColor]);

  useEffect(() => {
    if (!mapRef.current) return;

    const map = mapRef.current;
    destinationMarkerRef.current?.remove();
    startMarkerRef.current?.remove();
    destinationMarkerRef.current = null;
    startMarkerRef.current = null;

    if (!destination) {
      if (map.getLayer('selected-route-line')) {
        map.removeLayer('selected-route-line');
      }
      if (map.getSource('selected-route-source')) {
        map.removeSource('selected-route-source');
      }
      if (focusCoordinate) {
        map.flyTo({
          center: focusCoordinate,
          duration: 900,
          zoom: 15,
        });
      }
      return;
    }

    destinationMarkerRef.current = new Marker({
      anchor: 'bottom',
      element: createDestinationMarkerElement(),
    })
      .setLngLat(destination.coordinate)
      .addTo(map);

    const renderRoute = () => {
      if (!routeStart || !routeCoordinates?.length) {
        if (map.getLayer('selected-route-line')) {
          map.removeLayer('selected-route-line');
        }
        if (map.getSource('selected-route-source')) {
          map.removeSource('selected-route-source');
        }
        return;
      }

      const isMotorcycle = vehicleMode === 'MOTORCYCLE' || vehicleMode === 'BIKE';
      const isBicycle = vehicleMode === 'CYCLING';
      const isWalking = vehicleMode === 'WALKING';
      const routeLineColor = isWalking ? '#10B981' : isBicycle ? '#F59E0B' : isMotorcycle ? '#0D9488' : theme.primary;

      const geoJsonData = {
        type: 'Feature' as const,
        properties: {},
        geometry: {
          type: 'LineString' as const,
          coordinates: routeCoordinates,
        },
      };

      const existingSource = map.getSource('selected-route-source') as any;
      if (existingSource && typeof existingSource.setData === 'function') {
        existingSource.setData(geoJsonData);
        if (map.getLayer('selected-route-line')) {
          map.setPaintProperty('selected-route-line', 'line-color', routeLineColor);
        }
      } else {
        if (map.getLayer('selected-route-line')) {
          map.removeLayer('selected-route-line');
        }
        if (map.getSource('selected-route-source')) {
          map.removeSource('selected-route-source');
        }

        map.addSource('selected-route-source', {
          data: geoJsonData,
          type: 'geojson',
        });
        map.addLayer({
          id: 'selected-route-line',
          source: 'selected-route-source',
          type: 'line',
          layout: {
            'line-cap': 'round',
            'line-join': 'round',
          },
          paint: {
            'line-color': routeLineColor,
            'line-width': 5,
          },
        });
      }

      if (!startMarkerRef.current) {
        startMarkerRef.current = new Marker({
          element: createStartMarkerElement(),
        })
          .setLngLat(routeStart)
          .addTo(map);
      } else {
        startMarkerRef.current.setLngLat(routeStart);
      }

      if (routeCoordinates && routeCoordinates.length > 1) {
        let minLon = routeCoordinates[0][0];
        let minLat = routeCoordinates[0][1];
        let maxLon = routeCoordinates[0][0];
        let maxLat = routeCoordinates[0][1];
        for (const [lon, lat] of routeCoordinates) {
          if (lon < minLon) minLon = lon;
          if (lat < minLat) minLat = lat;
          if (lon > maxLon) maxLon = lon;
          if (lat > maxLat) maxLat = lat;
        }
        map.fitBounds(
          [
            [minLon, minLat],
            [maxLon, maxLat],
          ],
          {
            duration: 900,
            padding: { bottom: 160, left: 44, right: 44, top: 100 },
          },
        );
      } else {
        map.fitBounds([routeStart, destination.coordinate], {
          duration: 900,
          padding: { bottom: 160, left: 44, right: 44, top: 100 },
        });
      }
    };

    if (routeStart) {
      if (map.isStyleLoaded()) {
        renderRoute();
      } else {
        map.once('load', renderRoute);
      }
      return () => { map.off('load', renderRoute); };
    }

    map.flyTo({
      center: destination.coordinate,
      duration: 900,
      zoom: 14,
    });
  }, [destination, focusCoordinate, focusRequestId, routeCoordinates, routeStart, theme.primary, vehicleMode]);

  return (
    <View style={styles.container}>
      <div ref={mapContainerRef} style={styles.webMap} />
      {activeOfflinePack ? (
        <View style={styles.offlineIndicatorBadge}>
          <MaterialCommunityIcons color="#059669" name="map-check" size={14} />
          <Text style={styles.offlineIndicatorText} numberOfLines={1}>
            Offline: {activeOfflinePack.name}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    position: 'relative',
  },
  offlineIndicatorBadge: {
    position: 'absolute',
    top: 56,
    right: 16,
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#10B98150',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 2,
    elevation: 3,
    maxWidth: 220,
  },
  offlineIndicatorText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#065F46',
  },
  webMap: {
    height: '100%',
    width: '100%',
  },
});
