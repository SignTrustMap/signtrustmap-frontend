import {
  buildMapStyle,
  DEFAULT_SIGNMAP_ATTRIBUTION,
  DEFAULT_SIGNMAP_GLYPHS_URL,
  DEFAULT_SIGNMAP_TILE_BASE_URL,
} from '@/utils/map-style';

describe('buildMapStyle (SignTrustMap Protomaps vector style)', () => {
  it('defaults to https://tiles.signmap.site/osm/{z}/{x}/{y} when no URL is given', () => {
    const style = buildMapStyle();

    expect(style.version).toBe(8);
    expect(style.glyphs).toBe(DEFAULT_SIGNMAP_GLYPHS_URL);

    const source = style.sources?.protomaps as any;
    expect(source).toBeDefined();
    expect(source.type).toBe('vector');
    expect(source.tiles).toEqual([`${DEFAULT_SIGNMAP_TILE_BASE_URL}/osm/{z}/{x}/{y}`]);
    expect(source.minzoom).toBe(0);
    expect(source.maxzoom).toBe(14);
    expect(source.attribution).toBe(DEFAULT_SIGNMAP_ATTRIBUTION);

    const layerIds = (style.layers ?? []).map((layer) => layer.id);
    expect(layerIds).toEqual([
      'bg',
      'earth',
      'landcover',
      'landuse-park',
      'landuse-urban',
      'water',
      'water-line',
      'buildings',
      'roads-all-casing',
      'roads-all',
      'roads-major-casing',
      'roads-major',
      'boundaries',
      'roads-labels',
      'places-labels',
    ]);
  });

  it('normalizes base, /osm, and root /{z}/{x}/{y} tiles.signmap.site URLs to /osm/{z}/{x}/{y}', () => {
    const expected = 'https://tiles.signmap.site/osm/{z}/{x}/{y}';

    for (const input of [
      '',
      '   ',
      'https://tiles.signmap.site',
      'https://tiles.signmap.site/',
      'https://tiles.signmap.site/osm',
      'https://tiles.signmap.site/osm/',
      'https://tiles.signmap.site/{z}/{x}/{y}',
      'https://tiles.signmap.site/osm/{z}/{x}/{y}',
    ]) {
      const source = buildMapStyle(input).sources?.protomaps as any;
      expect(source.tiles).toEqual([expected]);
    }
  });

  it('preserves custom vector tile templates on non-signmap hosts', () => {
    const customUrl = 'https://tiles.custom.example.com/vietnam/{z}/{x}/{y}';
    const source = buildMapStyle(customUrl).sources?.protomaps as any;
    expect(source.tiles).toEqual([customUrl]);
  });

  it('blocks third-party raster URLs and falls back to https://tiles.signmap.site/osm/{z}/{x}/{y}', () => {
    const expected = 'https://tiles.signmap.site/osm/{z}/{x}/{y}';

    for (const rasterUrl of [
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
      'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      'https://a.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png',
      'https://cdn.example.com/map/{z}/{x}/{y}.jpg',
      'https://cdn.example.com/map/{z}/{x}/{y}.webp',
    ]) {
      const source = buildMapStyle(rasterUrl).sources?.protomaps as any;
      expect(source.type).toBe('vector');
      expect(source.tiles).toEqual([expected]);
    }
  });

  it('supports both light and dark palettes', () => {
    const light = buildMapStyle(undefined, false);
    const dark = buildMapStyle(undefined, true);

    const lightBg = light.layers?.find((l) => l.id === 'bg') as any;
    const darkBg = dark.layers?.find((l) => l.id === 'bg') as any;

    expect(lightBg.paint['background-color']).toBe('#eef0ec');
    expect(darkBg.paint['background-color']).toBe('#0f172a');
  });
});
