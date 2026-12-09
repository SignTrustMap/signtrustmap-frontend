import type { GeoJSONSourceSpecification, LayerSpecification } from 'maplibre-gl'

interface ArchipelagoFeatureDef {
  name: string
  coords: [number, number]
  kind: 'archipelago' | 'sea'
}

interface IslandFeatureDef {
  name: string
  coords: [number, number]
  radiusDeg: number
}

export interface VnIslandsPalette {
  earth: string
  water: string
  boundary: string
  placeText: string
  labelHalo: string
}

const ARCHIPELAGO_LABELS: ArchipelagoFeatureDef[] = [
  {
    name: 'Quần đảo Hoàng Sa\n(TP. Đà Nẵng)',
    coords: [112.0786, 16.3713],
    kind: 'archipelago',
  },
  {
    name: 'Quần đảo Trường Sa\n(Tỉnh Khánh Hòa)',
    coords: [114.0, 9.9],
    kind: 'archipelago',
  },
  {
    name: 'BIỂN ĐÔNG',
    coords: [112.6, 13.4],
    kind: 'sea',
  },
]

const HOANG_SA_ISLANDS: IslandFeatureDef[] = [
  { name: 'Đảo Hoàng Sa', coords: [111.61, 16.535], radiusDeg: 0.006 },
  { name: 'Đảo Phú Lâm', coords: [112.339, 16.835], radiusDeg: 0.009 },
  { name: 'Đảo Linh Côn', coords: [112.737, 16.663], radiusDeg: 0.008 },
  { name: 'Đảo Tri Tôn', coords: [111.204, 15.783], radiusDeg: 0.007 },
  { name: 'Đảo Quang Hòa', coords: [111.71, 16.453], radiusDeg: 0.006 },
  { name: 'Đảo Hữu Nhật', coords: [111.586, 16.506], radiusDeg: 0.005 },
  { name: 'Đảo Duy Mộng', coords: [111.744, 16.464], radiusDeg: 0.005 },
  { name: 'Đảo Quang Ảnh', coords: [111.509, 16.447], radiusDeg: 0.005 },
  { name: 'Đảo Bạch Quy', coords: [111.773, 16.057], radiusDeg: 0.006 },
  { name: 'Đảo Cây', coords: [112.271, 16.98], radiusDeg: 0.005 },
  { name: 'Đảo Bắc', coords: [112.31, 16.963], radiusDeg: 0.004 },
  { name: 'Đảo Trung', coords: [112.323, 16.955], radiusDeg: 0.004 },
  { name: 'Đảo Nam', coords: [112.334, 16.947], radiusDeg: 0.004 },
  { name: 'Đá Bắc', coords: [111.5, 17.09], radiusDeg: 0.005 },
]

const TRUONG_SA_ISLANDS: IslandFeatureDef[] = [
  { name: 'Đảo Trường Sa', coords: [111.919, 8.644], radiusDeg: 0.006 },
  { name: 'Đảo Song Tử Tây', coords: [114.333, 11.428], radiusDeg: 0.006 },
  { name: 'Đảo Sơn Ca', coords: [114.477, 10.376], radiusDeg: 0.005 },
  { name: 'Đảo Nam Yết', coords: [114.366, 10.179], radiusDeg: 0.006 },
  { name: 'Đảo Sinh Tồn', coords: [114.329, 9.884], radiusDeg: 0.005 },
  { name: 'Đảo Sinh Tồn Đông', coords: [114.56, 9.903], radiusDeg: 0.004 },
  { name: 'Đảo An Bang', coords: [112.912, 7.89], radiusDeg: 0.005 },
  { name: 'Đảo Trường Sa Đông', coords: [112.347, 8.936], radiusDeg: 0.005 },
  { name: 'Đảo Phan Vinh', coords: [113.688, 8.969], radiusDeg: 0.005 },
  { name: 'Đảo Thuyền Chài', coords: [113.309, 8.169], radiusDeg: 0.006 },
  { name: 'Đảo Đá Tây', coords: [112.22, 8.855], radiusDeg: 0.006 },
  { name: 'Đảo Đá Lớn', coords: [113.852, 10.056], radiusDeg: 0.006 },
  { name: 'Đảo Cô Lin', coords: [114.256, 9.769], radiusDeg: 0.004 },
  { name: 'Đảo Len Đao', coords: [114.371, 9.776], radiusDeg: 0.004 },
  { name: 'Đảo Tiên Nữ', coords: [114.661, 8.85], radiusDeg: 0.005 },
  { name: 'Đảo Tốc Tan', coords: [113.99, 8.817], radiusDeg: 0.005 },
  { name: 'Đảo Núi Le', coords: [114.185, 8.712], radiusDeg: 0.005 },
  { name: 'Đảo Ba Bình', coords: [114.365, 10.376], radiusDeg: 0.007 },
  { name: 'Đảo Thị Tứ', coords: [114.285, 11.053], radiusDeg: 0.007 },
  { name: 'Đảo Loại Ta', coords: [114.421, 10.672], radiusDeg: 0.005 },
  { name: 'Đá Chữ Thập', coords: [112.893, 9.549], radiusDeg: 0.006 },
  { name: 'Đá Xu Bi', coords: [114.084, 10.923], radiusDeg: 0.006 },
  { name: 'Đá Vành Khăn', coords: [115.535, 9.9], radiusDeg: 0.007 },
]

const ALL_ISLANDS: IslandFeatureDef[] = [...HOANG_SA_ISLANDS, ...TRUONG_SA_ISLANDS]

/** Build an octagonal island footprint polygon around a coordinate. */
function buildIslandPolygonRing(
  [lon, lat]: [number, number],
  radiusDeg: number
): [number, number][] {
  const sides = 8
  const latScale = Math.cos((lat * Math.PI) / 180) || 1
  const lonRadius = radiusDeg / latScale
  const ring: [number, number][] = []
  for (let i = 0; i < sides; i += 1) {
    const angle = (i / sides) * Math.PI * 2
    ring.push([
      Number((lon + Math.cos(angle) * lonRadius).toFixed(5)),
      Number((lat + Math.sin(angle) * radiusDeg).toFixed(5)),
    ])
  }
  ring.push(ring[0])
  return ring
}

/**
 * GeoJSON source providing Vietnamese archipelago labels, East Sea label,
 * and major island geometries/labels for Hoàng Sa and Trường Sa.
 */
export function buildVnIslandsGeoJsonSource(): GeoJSONSourceSpecification {
  const polygonFeatures = ALL_ISLANDS.map((island) => ({
    type: 'Feature' as const,
    properties: {
      kind: 'island-polygon',
      name: island.name,
    },
    geometry: {
      type: 'Polygon' as const,
      coordinates: [buildIslandPolygonRing(island.coords, island.radiusDeg)],
    },
  }))

  const islandPointFeatures = ALL_ISLANDS.map((island) => ({
    type: 'Feature' as const,
    properties: {
      kind: 'island',
      name: island.name,
    },
    geometry: {
      type: 'Point' as const,
      coordinates: island.coords,
    },
  }))

  const archipelagoFeatures = ARCHIPELAGO_LABELS.map((item) => ({
    type: 'Feature' as const,
    properties: {
      kind: item.kind,
      name: item.name,
    },
    geometry: {
      type: 'Point' as const,
      coordinates: item.coords,
    },
  }))

  return {
    type: 'geojson',
    data: {
      type: 'FeatureCollection',
      features: [...polygonFeatures, ...islandPointFeatures, ...archipelagoFeatures],
    },
  }
}

/**
 * MapLibre layers for Hoàng Sa & Trường Sa islands (placed under labels)
 * and their Vietnamese labels (placed above basemap places).
 */
export function buildVnIslandsSurfaceLayers(palette: VnIslandsPalette): LayerSpecification[] {
  return [
    {
      id: 'vn-islands-fill',
      type: 'fill',
      source: 'vn-islands',
      filter: ['==', ['get', 'kind'], 'island-polygon'],
      paint: {
        'fill-color': palette.earth,
        'fill-outline-color': palette.boundary,
      },
    },
    {
      id: 'vn-islands-dots',
      type: 'circle',
      source: 'vn-islands',
      filter: ['==', ['get', 'kind'], 'island'],
      maxzoom: 11,
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 1.5, 7, 2.8, 10, 4],
        'circle-color': palette.earth,
        'circle-stroke-color': palette.boundary,
        'circle-stroke-width': 1,
      },
    },
  ]
}

export function buildVnIslandsLabelLayers(palette: VnIslandsPalette): LayerSpecification[] {
  return [
    {
      id: 'vn-sea-label',
      type: 'symbol',
      source: 'vn-islands',
      filter: ['==', ['get', 'kind'], 'sea'],
      minzoom: 3,
      maxzoom: 9,
      layout: {
        'text-field': ['get', 'name'],
        'text-font': ['Noto Sans Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 4, 11, 8, 15],
        'text-letter-spacing': 0.25,
      },
      paint: {
        'text-color': palette.boundary,
        'text-halo-color': palette.water,
        'text-halo-width': 1.5,
      },
    },
    {
      id: 'vn-archipelago-labels',
      type: 'symbol',
      source: 'vn-islands',
      filter: ['==', ['get', 'kind'], 'archipelago'],
      minzoom: 3,
      layout: {
        'text-field': ['get', 'name'],
        'text-font': ['Noto Sans Medium'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 4, 11, 8, 13, 14, 15],
        'text-line-height': 1.25,
        'text-max-width': 12,
        'text-allow-overlap': true,
      },
      paint: {
        'text-color': palette.placeText,
        'text-halo-color': palette.labelHalo,
        'text-halo-width': 2,
      },
    },
    {
      id: 'vn-island-labels',
      type: 'symbol',
      source: 'vn-islands',
      filter: ['==', ['get', 'kind'], 'island'],
      minzoom: 8,
      layout: {
        'text-field': ['get', 'name'],
        'text-font': ['Noto Sans Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 8, 10, 14, 13],
        'text-offset': [0, 0.9],
        'text-anchor': 'top',
        'text-max-width': 10,
      },
      paint: {
        'text-color': palette.placeText,
        'text-halo-color': palette.labelHalo,
        'text-halo-width': 1.5,
      },
    },
  ]
}
