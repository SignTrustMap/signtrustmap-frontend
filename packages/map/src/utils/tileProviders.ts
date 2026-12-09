import L from 'leaflet'
import 'maplibre-gl/dist/maplibre-gl.css'
import '@maplibre/maplibre-gl-leaflet'
import { setWorkerUrl, type StyleSpecification } from 'maplibre-gl'
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import type { TileProviderConfig, TileProviderType } from '../types'
import {
  buildVnIslandsGeoJsonSource,
  buildVnIslandsLabelLayers,
  buildVnIslandsSurfaceLayers,
} from './vnIslandsOverlay'

setWorkerUrl(maplibreWorkerUrl)

export const VECTOR_TILE_URL =
  (import.meta as unknown as { env?: { VITE_VECTOR_TILE_URL?: string } }).env?.VITE_VECTOR_TILE_URL ||
  'https://tiles.signmap.site/osm/{z}/{x}/{y}'

// Protomaps 4.0.0-alpha.3 tiles emit `pmap:kind`; support both `pmap:kind` and `kind`.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const KIND = ['coalesce', ['get', 'pmap:kind'], ['get', 'kind']] as any

/**
 * Vector tile provider metadata configured for SignTrustMap apps.
 */
export const TILE_PROVIDERS: Record<TileProviderType, TileProviderConfig> = {
  osm: {
    id: 'osm',
    name: 'OpenStreetMap Vector',
    url: VECTOR_TILE_URL,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 20,
  },
  voyager: {
    id: 'voyager',
    name: 'SignMap Clean',
    url: VECTOR_TILE_URL,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 20,
  },
  carto: {
    id: 'carto',
    name: 'SignMap Grayscale',
    url: VECTOR_TILE_URL,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 20,
  },
}

export function buildVectorTileStyle(
  type: TileProviderType | 'esri' = 'osm',
  isDark: boolean = false
): StyleSpecification {
  const palette = isDark
    ? {
        bg: '#0f172a',
        earth: '#111827',
        park: '#143326',
        landuse: '#1e293b',
        water: '#0c4a6e',
        building: '#1f2937',
        buildingOutline: '#334155',
        roadCasing: '#334155',
        roadMinor: '#475569',
        roadMajorCasing: '#92400e',
        roadMajor: '#d97706',
        boundary: '#64748b',
        labelText: '#e2e8f0',
        labelHalo: '#0f172a',
        placeText: '#f8fafc',
      }
    : type === 'carto'
      ? {
          bg: '#f1f5f9',
          earth: '#f8fafc',
          park: '#e2e8f0',
          landuse: '#e9eef4',
          water: '#cbd5e1',
          building: '#dfe4ea',
          buildingOutline: '#cbd5e1',
          roadCasing: '#cbd5e1',
          roadMinor: '#ffffff',
          roadMajorCasing: '#94a3b8',
          roadMajor: '#e2e8f0',
          boundary: '#94a3b8',
          labelText: '#475569',
          labelHalo: '#ffffff',
          placeText: '#1e293b',
        }
      : {
          bg: '#eef0ec',
          earth: '#f2f1eb',
          park: '#cde6b4',
          landuse: '#e7e4dc',
          water: '#9ecae1',
          building: '#dbd7ce',
          buildingOutline: '#c7c2b8',
          roadCasing: '#cbd5e1',
          roadMinor: '#ffffff',
          roadMajorCasing: '#d99b43',
          roadMajor: '#ffd26f',
          boundary: '#9ca3af',
          labelText: '#334155',
          labelHalo: '#ffffff',
          placeText: '#0f172a',
        }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const NAME_EXPR = ['coalesce', ['get', 'name:vi'], ['get', 'name']] as any

  return {
    version: 8,
    glyphs: 'https://protomaps.github.io/basemaps-assets/fonts/{fontstack}/{range}.pbf',
    sources: {
      protomaps: {
        type: 'vector',
        tiles: [VECTOR_TILE_URL],
        minzoom: 0,
        maxzoom: 14, // Must match osm.pmtiles maxzoom so z15-19 overzooms instead of 404ing
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      },
      'vn-islands': buildVnIslandsGeoJsonSource(),
    },
    layers: [
      // Use ocean color for background so East Sea / Hoàng Sa / Trường Sa render seamlessly beyond clipped PMTiles bounds.
      { id: 'bg', type: 'background', paint: { 'background-color': palette.water } },
      { id: 'earth', type: 'fill', source: 'protomaps', 'source-layer': 'earth', paint: { 'fill-color': palette.earth } },
      {
        id: 'landcover',
        type: 'fill',
        source: 'protomaps',
        'source-layer': 'landcover',
        paint: { 'fill-color': palette.park, 'fill-opacity': 0.7 },
      },
      {
        id: 'landuse-park',
        type: 'fill',
        source: 'protomaps',
        'source-layer': 'landuse',
        filter: ['in', KIND, ['literal', ['park', 'forest', 'garden', 'grass', 'recreation_ground', 'meadow']]],
        paint: { 'fill-color': palette.park },
      },
      {
        id: 'landuse-urban',
        type: 'fill',
        source: 'protomaps',
        'source-layer': 'landuse',
        filter: [
          'in',
          KIND,
          ['literal', ['residential', 'commercial', 'industrial', 'retail', 'hospital', 'school', 'university']],
        ],
        paint: { 'fill-color': palette.landuse, 'fill-opacity': 0.6 },
      },
      { id: 'water', type: 'fill', source: 'protomaps', 'source-layer': 'water', paint: { 'fill-color': palette.water } },
      ...buildVnIslandsSurfaceLayers(palette),
      {
        id: 'water-line',
        type: 'line',
        source: 'protomaps',
        'source-layer': 'physical_line',
        paint: { 'line-color': palette.water, 'line-width': 2 },
      },
      {
        id: 'buildings',
        type: 'fill',
        source: 'protomaps',
        'source-layer': 'buildings',
        paint: { 'fill-color': palette.building, 'fill-outline-color': palette.buildingOutline },
      },
      {
        id: 'roads-all-casing',
        type: 'line',
        source: 'protomaps',
        'source-layer': 'roads',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': palette.roadCasing, 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 1.5, 16, 6] },
      },
      {
        id: 'roads-all',
        type: 'line',
        source: 'protomaps',
        'source-layer': 'roads',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': palette.roadMinor, 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.8, 16, 4.5] },
      },
      {
        id: 'roads-major-casing',
        type: 'line',
        source: 'protomaps',
        'source-layer': 'roads',
        filter: ['in', KIND, ['literal', ['major_road', 'highway', 'medium_road']]],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': palette.roadMajorCasing,
          'line-width': ['interpolate', ['linear'], ['zoom'], 12, 3.5, 16, 11],
        },
      },
      {
        id: 'roads-major',
        type: 'line',
        source: 'protomaps',
        'source-layer': 'roads',
        filter: ['in', KIND, ['literal', ['major_road', 'highway', 'medium_road']]],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': palette.roadMajor, 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 2.2, 16, 8.5] },
      },
      {
        id: 'boundaries',
        type: 'line',
        source: 'protomaps',
        'source-layer': 'boundaries',
        paint: { 'line-color': palette.boundary, 'line-dasharray': [3, 2], 'line-width': 1 },
      },
      {
        id: 'roads-labels',
        type: 'symbol',
        source: 'protomaps',
        'source-layer': 'roads',
        minzoom: 12,
        layout: {
          'symbol-placement': 'line',
          'text-field': NAME_EXPR,
          'text-font': ['Noto Sans Regular'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 12, 10, 16, 13],
          'text-max-angle': 30,
          'symbol-spacing': 260,
        },
        paint: {
          'text-color': palette.labelText,
          'text-halo-color': palette.labelHalo,
          'text-halo-width': 1.5,
        },
      },
      {
        id: 'places-labels',
        type: 'symbol',
        source: 'protomaps',
        'source-layer': 'places',
        layout: {
          'text-field': NAME_EXPR,
          'text-font': ['Noto Sans Medium'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 6, 11, 14, 15],
          'text-max-width': 8,
        },
        paint: {
          'text-color': palette.placeText,
          'text-halo-color': palette.labelHalo,
          'text-halo-width': 2,
        },
      },
      ...buildVnIslandsLabelLayers(palette),
    ],
  }
}

export interface CreateVectorTileLayerOptions {
  isDark?: boolean
  interactive?: boolean
}

/**
 * Factory to instantiate a MapLibre GL vector tile layer inside Leaflet.
 */
export function createTileLayer(
  type: TileProviderType | 'esri' = 'osm',
  options?: CreateVectorTileLayerOptions
): L.MaplibreGL {
  return L.maplibreGL({
    style: buildVectorTileStyle(type, options?.isDark ?? false),
    interactive: options?.interactive ?? false,
  })
}

export function updateVectorTileStyle(
  layer: L.MaplibreGL | null | undefined,
  type: TileProviderType | 'esri',
  isDark: boolean = false
): void {
  const glMap = layer?.getMaplibreMap?.()
  if (!glMap) return

  const nextStyle = buildVectorTileStyle(type, isDark)
  if (!glMap.isStyleLoaded()) {
    glMap.once('styledata', () => {
      glMap.setStyle(nextStyle, { diff: false })
    })
    return
  }

  glMap.setStyle(nextStyle, { diff: false })
}
