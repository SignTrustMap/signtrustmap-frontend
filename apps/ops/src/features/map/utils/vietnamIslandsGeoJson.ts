import type { FeatureCollection, Point, Polygon } from 'geojson'

interface IslandDef {
  name: string
  lon: number
  lat: number
  /** Approximate visual radius in degrees so islands remain legible at regional zooms. */
  radius: number
  archipelago: 'hoang_sa' | 'truong_sa'
}

const ISLANDS: IslandDef[] = [
  // Quần đảo Hoàng Sa (Paracel Islands)
  { name: 'Đảo Phú Lâm', lon: 112.337, lat: 16.835, radius: 0.018, archipelago: 'hoang_sa' },
  { name: 'Đảo Linh Côn', lon: 112.733, lat: 16.667, radius: 0.014, archipelago: 'hoang_sa' },
  { name: 'Đảo Hoàng Sa', lon: 111.607, lat: 16.535, radius: 0.012, archipelago: 'hoang_sa' },
  { name: 'Đảo Quang Ảnh', lon: 111.508, lat: 16.447, radius: 0.011, archipelago: 'hoang_sa' },
  { name: 'Đảo Hữu Nhật', lon: 111.586, lat: 16.506, radius: 0.01, archipelago: 'hoang_sa' },
  { name: 'Đảo Quang Hòa', lon: 111.711, lat: 16.453, radius: 0.012, archipelago: 'hoang_sa' },
  { name: 'Đảo Duy Mộng', lon: 111.744, lat: 16.464, radius: 0.01, archipelago: 'hoang_sa' },
  { name: 'Đảo Tri Tôn', lon: 111.203, lat: 15.785, radius: 0.013, archipelago: 'hoang_sa' },
  { name: 'Đảo Cây', lon: 112.271, lat: 16.98, radius: 0.01, archipelago: 'hoang_sa' },
  { name: 'Đảo Bắc', lon: 112.309, lat: 16.963, radius: 0.009, archipelago: 'hoang_sa' },
  { name: 'Đảo Trung', lon: 112.322, lat: 16.954, radius: 0.009, archipelago: 'hoang_sa' },
  { name: 'Đảo Nam', lon: 112.334, lat: 16.947, radius: 0.009, archipelago: 'hoang_sa' },

  // Quần đảo Trường Sa (Spratly Islands)
  { name: 'Đảo Trường Sa', lon: 111.919, lat: 8.644, radius: 0.014, archipelago: 'truong_sa' },
  { name: 'Đảo Song Tử Tây', lon: 114.331, lat: 11.428, radius: 0.013, archipelago: 'truong_sa' },
  { name: 'Đảo Thị Tứ', lon: 114.285, lat: 11.053, radius: 0.014, archipelago: 'truong_sa' },
  { name: 'Đảo Ba Bình', lon: 114.365, lat: 10.377, radius: 0.015, archipelago: 'truong_sa' },
  { name: 'Đảo Nam Yết', lon: 114.364, lat: 10.179, radius: 0.012, archipelago: 'truong_sa' },
  { name: 'Đảo Sinh Tồn', lon: 114.329, lat: 9.885, radius: 0.012, archipelago: 'truong_sa' },
  { name: 'Đảo Sơn Ca', lon: 114.479, lat: 10.375, radius: 0.011, archipelago: 'truong_sa' },
  { name: 'Đảo Phan Vinh', lon: 113.694, lat: 8.972, radius: 0.011, archipelago: 'truong_sa' },
  { name: 'Đảo An Bang', lon: 112.903, lat: 7.892, radius: 0.011, archipelago: 'truong_sa' },
  { name: 'Đảo Trường Sa Đông', lon: 112.348, lat: 8.935, radius: 0.011, archipelago: 'truong_sa' },
]

function makeIslandPolygon(lon: number, lat: number, radius: number, sides = 12): Polygon {
  const ring: [number, number][] = []
  const lonScale = 1 / Math.cos((lat * Math.PI) / 180)
  for (let i = 0; i <= sides; i++) {
    const angle = (i / sides) * Math.PI * 2
    ring.push([
      Number((lon + Math.cos(angle) * radius * lonScale).toFixed(5)),
      Number((lat + Math.sin(angle) * radius).toFixed(5)),
    ])
  }
  return { type: 'Polygon', coordinates: [ring] }
}

export const VIETNAM_ISLANDS_POLYGONS: FeatureCollection<Polygon> = {
  type: 'FeatureCollection',
  features: ISLANDS.map((island) => ({
    type: 'Feature',
    properties: {
      name: island.name,
      archipelago: island.archipelago,
    },
    geometry: makeIslandPolygon(island.lon, island.lat, island.radius),
  })),
}

export const VIETNAM_ISLANDS_LABELS: FeatureCollection<Point> = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: {
        kind: 'archipelago',
        name: 'Quần đảo Hoàng Sa\n(Việt Nam)',
      },
      geometry: {
        type: 'Point',
        coordinates: [111.95, 16.55],
      },
    },
    {
      type: 'Feature',
      properties: {
        kind: 'archipelago',
        name: 'Quần đảo Trường Sa\n(Việt Nam)',
      },
      geometry: {
        type: 'Point',
        coordinates: [114.2, 9.95],
      },
    },
    ...ISLANDS.map((island) => ({
      type: 'Feature' as const,
      properties: {
        kind: 'island',
        name: island.name,
        archipelago: island.archipelago,
      },
      geometry: {
        type: 'Point' as const,
        coordinates: [island.lon, island.lat],
      },
    })),
  ],
}
