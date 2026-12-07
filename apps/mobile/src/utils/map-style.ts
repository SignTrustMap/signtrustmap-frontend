import type { StyleSpecification } from 'maplibre-gl';

export const DEFAULT_SIGNMAP_TILE_BASE_URL = 'https://tiles.signmap.site';
export const DEFAULT_SIGNMAP_GLYPHS_URL =
  'https://protomaps.github.io/basemaps-assets/fonts/{fontstack}/{range}.pbf';
export const DEFAULT_SIGNMAP_ATTRIBUTION = '© OpenStreetMap contributors';

function resolveSignMapTileTemplate(tileBaseUrl?: string): string {
  const trimmed = tileBaseUrl?.trim() || DEFAULT_SIGNMAP_TILE_BASE_URL;
  const withoutTrailingSlash = trimmed.replace(/\/+$/, '');
  const lower = withoutTrailingSlash.toLowerCase();

  // Never feed third-party raster URLs into the Protomaps vector source.
  if (
    lower.includes('arcgisonline.com') ||
    lower.includes('openstreetmap.org') ||
    lower.includes('cartocdn.com') ||
    /\.(png|jpe?g|webp)(\?|$)/i.test(lower)
  ) {
    return `${DEFAULT_SIGNMAP_TILE_BASE_URL}/osm/{z}/{x}/{y}`;
  }

  // Martin on tiles.signmap.site mounts /data/osm.pmtiles under /osm/{z}/{x}/{y};
  // requests to root /{z}/{x}/{y} return 404.
  if (/^https?:\/\/tiles\.signmap\.site\/\{z\}\/\{x\}\/\{y\}$/i.test(withoutTrailingSlash)) {
    return `${DEFAULT_SIGNMAP_TILE_BASE_URL}/osm/{z}/{x}/{y}`;
  }

  if (withoutTrailingSlash.includes('{z}')) {
    return withoutTrailingSlash;
  }

  if (withoutTrailingSlash.endsWith('/osm')) {
    return `${withoutTrailingSlash}/{z}/{x}/{y}`;
  }

  return `${withoutTrailingSlash}/osm/{z}/{x}/{y}`;
}

const KIND = ['coalesce', ['get', 'pmap:kind'], ['get', 'kind']] as any;
const NAME_EXPR = ['coalesce', ['get', 'name:vi'], ['get', 'name']] as any;

/**
 * MapLibre style tailored to SignTrustMap's Protomaps 4.0.0-alpha.3 osm.pmtiles
 * (maxzoom 14 with overzooming up to z19, aligned with the web implementation).
 */
export function buildMapStyle(tileBaseUrl?: string, isDark = false): StyleSpecification {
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
      };

  return {
    version: 8,
    glyphs: DEFAULT_SIGNMAP_GLYPHS_URL,
    sources: {
      protomaps: {
        type: 'vector',
        tiles: [resolveSignMapTileTemplate(tileBaseUrl)],
        minzoom: 0,
        maxzoom: 14,
        attribution: DEFAULT_SIGNMAP_ATTRIBUTION,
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
    ],
  };
}
