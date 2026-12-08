export interface ResolvedLocation {
  roadName: string | null
  displayAddress: string
}

export async function reverseGeocodeCoordinates(
  lat: number | null | undefined,
  lng: number | null | undefined,
): Promise<ResolvedLocation> {
  if (lat == null || lng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return {
      roadName: null,
      displayAddress: 'Chưa có toạ độ hợp lệ',
    }
  }

  return {
    roadName: null,
    displayAddress: `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
  }
}
