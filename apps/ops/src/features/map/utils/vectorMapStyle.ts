import { setWorkerUrl, type StyleSpecification } from 'maplibre-gl'
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import { VIETNAM_ISLANDS_LABELS, VIETNAM_ISLANDS_POLYGONS } from './vietnamIslandsGeoJson'

setWorkerUrl(maplibreWorkerUrl)

export const VECTOR_TILE_URL =
  import.meta.env.VITE_VECTOR_TILE_URL || 'https://tiles.signmap.site/osm/{z}/{x}/{y}'

const KIND = ['coalesce', ['get', 'pmap:kind'], ['get', 'kind']] as any

/**
 * MapLibre style tailored to SignTrustMap's Protomaps 4.0.0-alpha.3 osm.pmtiles
 * (maxzoom 14 with overzooming up to z19, supports light & dark themes).
 */
export function createProtomapsStyle(
  tileUrl: string = VECTOR_TILE_URL,
  isDark = false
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

  const NAME_EXPR = ['coalesce', ['get', 'name:vi'], ['get', 'name']] as any

  return {
    version: 8,
    glyphs: 'https://protomaps.github.io/basemaps-assets/fonts/{fontstack}/{range}.pbf',
    sources: {
      protomaps: {
        type: 'vector',
        tiles: [tileUrl],
        minzoom: 0,
        maxzoom: 14,
      },
      'vietnam-islands-land': {
        type: 'geojson',
        data: VIETNAM_ISLANDS_POLYGONS,
      },
      'vietnam-islands-labels': {
        type: 'geojson',
        data: VIETNAM_ISLANDS_LABELS,
      },
    },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': palette.bg } },
      { id: 'earth', type: 'fill', source: 'protomaps', 'source-layer': 'earth', paint: { 'fill-color': palette.earth } },
      { id: 'landcover', type: 'fill', source: 'protomaps', 'source-layer': 'landcover', paint: { 'fill-color': palette.park, 'fill-opacity': 0.7 } },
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
        filter: ['in', KIND, ['literal', ['residential', 'commercial', 'industrial', 'retail', 'hospital', 'school', 'university']]],
        paint: { 'fill-color': palette.landuse, 'fill-opacity': 0.6 },
      },
      { id: 'water', type: 'fill', source: 'protomaps', 'source-layer': 'water', paint: { 'fill-color': palette.water } },
      {
        id: 'vietnam-islands-fill',
        type: 'fill',
        source: 'vietnam-islands-land',
        paint: {
          'fill-color': palette.earth,
          'fill-outline-color': palette.boundary,
        },
      },
      { id: 'water-line', type: 'line', source: 'protomaps', 'source-layer': 'physical_line', paint: { 'line-color': palette.water, 'line-width': 2 } },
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
        paint: { 'line-color': palette.roadMajorCasing, 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 3.5, 16, 11] },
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
      {
        id: 'vietnam-islands-island-labels',
        type: 'symbol',
        source: 'vietnam-islands-labels',
        minzoom: 8,
        filter: ['==', ['get', 'kind'], 'island'],
        layout: {
          'text-field': ['get', 'name'],
          'text-font': ['Noto Sans Regular'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 8, 10, 12, 13],
          'text-offset': [0, 0.9],
          'text-anchor': 'top',
          'text-max-width': 10,
        },
        paint: {
          'text-color': palette.labelText,
          'text-halo-color': palette.labelHalo,
          'text-halo-width': 1.5,
        },
      },
      {
        id: 'vietnam-islands-archipelago-labels',
        type: 'symbol',
        source: 'vietnam-islands-labels',
        minzoom: 3,
        filter: ['==', ['get', 'kind'], 'archipelago'],
        layout: {
          'text-field': ['get', 'name'],
          'text-font': ['Noto Sans Medium'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 4, 11, 8, 14],
          'text-max-width': 14,
          'text-justify': 'center',
        },
        paint: {
          'text-color': palette.placeText,
          'text-halo-color': palette.labelHalo,
          'text-halo-width': 2,
        },
      },
    ],
  }
}
