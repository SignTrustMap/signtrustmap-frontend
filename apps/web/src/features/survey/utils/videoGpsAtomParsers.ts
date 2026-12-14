/**
 * Converts NMEA coordinate format (DDMM.MMMM or DDDMM.MMMM) to decimal degrees.
 */
export function nmeaToDecimal(nmeaCoord: string, direction: string): number | null {
  const dotIndex = nmeaCoord.indexOf('.')
  if (dotIndex < 2) return null

  const degLen = dotIndex - 2
  const degrees = Number.parseFloat(nmeaCoord.slice(0, degLen))
  const minutes = Number.parseFloat(nmeaCoord.slice(degLen))

  if (!Number.isFinite(degrees) || !Number.isFinite(minutes)) return null

  let decimal = degrees + minutes / 60
  const dir = direction.toUpperCase()
  if (dir === 'S' || dir === 'W') {
    decimal = -decimal
  }

  return Number.parseFloat(decimal.toFixed(6))
}

/**
 * Parses ISO 6709 coordinate strings commonly found in QuickTime `©xyz` atoms.
 * Formats: `+10.770046+106.691383/` or `+10.770046+106.691383+015.000/` or `-33.8568+151.2153/`
 */
export function parseIso6709(text: string): { latitude: number; longitude: number } | null {
  const regex = /([+-]\d{2,3}(?:\.\d+)?)([+-]\d{2,3}(?:\.\d+)?)(?:([+-]\d+(?:\.\d+)?))?\/?/g
  let match: RegExpExecArray | null

  while ((match = regex.exec(text)) !== null) {
    const lat = Number.parseFloat(match[1])
    const lon = Number.parseFloat(match[2])

    if (
      Number.isFinite(lat) &&
      Number.isFinite(lon) &&
      Math.abs(lat) <= 90 &&
      Math.abs(lon) <= 180 &&
      !(lat === 0 && lon === 0)
    ) {
      const hasDecimalOrMinLength = match[1].includes('.') || match[1].length >= 3
      if (hasDecimalOrMinLength) {
        return {
          latitude: Number.parseFloat(lat.toFixed(6)),
          longitude: Number.parseFloat(lon.toFixed(6)),
        }
      }
    }
  }

  return null
}

/**
 * Parses NMEA 0183 sentences ($GPRMC, $GNRMC, $GPGGA, $GNGGA) embedded in dashcam video metadata.
 */
export function parseNmeaSentences(
  text: string
): { latitude: number; longitude: number; trackPoints?: [latitude: number, longitude: number][]; source: 'nmea_rmc' | 'nmea_gga' } | null {
  const points: [latitude: number, longitude: number][] = []

  // 1. Check RMC sentences: $GPRMC,hhmmss.ss,status,lat,N/S,lon,E/W,...
  const rmcRegex = /\$G[PNBLA]RMC,\s*[^,]*,\s*([AV]),\s*(\d{2,4}\.\d+),\s*([NSns]),\s*(\d{3,5}\.\d+),\s*([EWew])/g
  let rmcMatch: RegExpExecArray | null

  while ((rmcMatch = rmcRegex.exec(text)) !== null) {
    const status = rmcMatch[1].toUpperCase()
    const latStr = rmcMatch[2]
    const latDir = rmcMatch[3]
    const lonStr = rmcMatch[4]
    const lonDir = rmcMatch[5]

    const lat = nmeaToDecimal(latStr, latDir)
    const lon = nmeaToDecimal(lonStr, lonDir)

    if (
      (status === 'A' || status === 'V') &&
      lat !== null &&
      lon !== null &&
      Math.abs(lat) <= 90 &&
      Math.abs(lon) <= 180 &&
      !(lat === 0 && lon === 0)
    ) {
      points.push([lat, lon])
    }
  }

  if (points.length > 0) {
    return {
      latitude: points[0][0],
      longitude: points[0][1],
      trackPoints: points.length > 1 ? points : undefined,
      source: 'nmea_rmc',
    }
  }

  // 2. Check GGA sentences: $GPGGA,hhmmss.ss,lat,N/S,lon,E/W,...
  const ggaRegex = /\$G[PNBLA]GGA,\s*[^,]*,\s*(\d{2,4}\.\d+),\s*([NSns]),\s*(\d{3,5}\.\d+),\s*([EWew])/g
  let ggaMatch: RegExpExecArray | null

  while ((ggaMatch = ggaRegex.exec(text)) !== null) {
    const latStr = ggaMatch[1]
    const latDir = ggaMatch[2]
    const lonStr = ggaMatch[3]
    const lonDir = ggaMatch[4]

    const lat = nmeaToDecimal(latStr, latDir)
    const lon = nmeaToDecimal(lonStr, lonDir)

    if (
      lat !== null &&
      lon !== null &&
      Math.abs(lat) <= 90 &&
      Math.abs(lon) <= 180 &&
      !(lat === 0 && lon === 0)
    ) {
      points.push([lat, lon])
    }
  }

  if (points.length > 0) {
    return {
      latitude: points[0][0],
      longitude: points[0][1],
      trackPoints: points.length > 1 ? points : undefined,
      source: 'nmea_gga',
    }
  }

  return null
}

/**
 * Searches for QuickTime `©xyz` atom (bytes: 0xa9, 0x78, 0x79, 0x7a) in binary buffer.
 */
export function parseQuickTimeXyzAtom(
  bytes: Uint8Array
): { latitude: number; longitude: number } | null {
  const len = bytes.length
  for (let i = 4; i < len - 16; i++) {
    if (
      bytes[i] === 0xa9 &&
      bytes[i + 1] === 0x78 &&
      bytes[i + 2] === 0x79 &&
      bytes[i + 3] === 0x7a
    ) {
      let str = ''
      const limit = Math.min(len, i + 48)
      for (let j = i + 4; j < limit; j++) {
        const code = bytes[j]
        if (code === 0 || code === 0x2f) {
          if (str.length > 5) {
            str += '/'
            break
          }
        }
        if (code >= 0x20 && code <= 0x7e) {
          str += String.fromCharCode(code)
        }
      }

      const parsed = parseIso6709(str)
      if (parsed) return parsed
    }
  }
  return null
}

/**
 * Searches for 3GPP `loci` atom (bytes: 'l', 'o', 'c', 'i') in binary buffer.
 */
export function parse3gppLociAtom(
  bytes: Uint8Array
): { latitude: number; longitude: number } | null {
  const len = bytes.length
  for (let i = 4; i < len - 24; i++) {
    if (
      bytes[i] === 0x6c &&
      bytes[i + 1] === 0x6f &&
      bytes[i + 2] === 0x63 &&
      bytes[i + 3] === 0x69
    ) {
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
      let offset = i + 10
      while (offset < len && bytes[offset] !== 0) {
        offset++
      }
      offset += 2 // skip null + role

      if (offset + 8 <= len) {
        const lonRaw = view.getInt32(offset, false)
        const latRaw = view.getInt32(offset + 4, false)
        const lon = Number.parseFloat((lonRaw / 65536.0).toFixed(6))
        const lat = Number.parseFloat((latRaw / 65536.0).toFixed(6))

        if (
          Number.isFinite(lat) &&
          Number.isFinite(lon) &&
          Math.abs(lat) <= 90 &&
          Math.abs(lon) <= 180 &&
          !(lat === 0 && lon === 0)
        ) {
          return { latitude: lat, longitude: lon }
        }
      }
    }
  }
  return null
}

/**
 * Recovers video duration in seconds from MP4 `mvhd` atom.
 */
export function parseDurationFromMvhd(bytes: Uint8Array): number | null {
  const len = bytes.length
  for (let i = 4; i < len - 32; i++) {
    if (
      bytes[i] === 0x6d &&
      bytes[i + 1] === 0x76 &&
      bytes[i + 2] === 0x68 &&
      bytes[i + 3] === 0x64
    ) {
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
      const version = bytes[i + 4]

      let timescale = 0
      let duration = 0

      if (version === 0) {
        timescale = view.getUint32(i + 16, false)
        duration = view.getUint32(i + 20, false)
      } else if (version === 1) {
        timescale = view.getUint32(i + 24, false)
        duration = view.getUint32(i + 32, false)
      }

      if (timescale > 0 && duration > 0) {
        const durationSeconds = duration / timescale
        if (Number.isFinite(durationSeconds) && durationSeconds > 0 && durationSeconds < 86400) {
          return Math.round(durationSeconds)
        }
      }
    }
  }
  return null
}

/**
 * Parses Google / GoPro Camera Motion Metadata (`camm`) samples.
 */
export function parseCammSamples(
  bytes: Uint8Array
): { latitude: number; longitude: number } | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const len = bytes.length

  for (let i = 0; i <= len - 60; i += 2) {
    const reservedLE = view.getUint16(i, true)
    if (reservedLE === 0) {
      const typeLE = view.getUint16(i + 2, true)
      if (typeLE === 6) {
        const fixType = view.getInt32(i + 12, true)
        if (fixType >= 0 && fixType <= 5) {
          const lat = view.getFloat64(i + 16, true)
          const lon = view.getFloat64(i + 24, true)
          if (
            Number.isFinite(lat) &&
            Number.isFinite(lon) &&
            Math.abs(lat) <= 90 &&
            Math.abs(lon) <= 180 &&
            Math.abs(lat) > 0.0001 &&
            Math.abs(lon) > 0.0001
          ) {
            return {
              latitude: Number.parseFloat(lat.toFixed(6)),
              longitude: Number.parseFloat(lon.toFixed(6)),
            }
          }
        }
      } else if (typeLE === 5) {
        const lat = view.getFloat64(i + 4, true)
        const lon = view.getFloat64(i + 12, true)
        if (
          Number.isFinite(lat) &&
          Number.isFinite(lon) &&
          Math.abs(lat) <= 90 &&
          Math.abs(lon) <= 180 &&
          Math.abs(lat) > 0.0001 &&
          Math.abs(lon) > 0.0001
        ) {
          return {
            latitude: Number.parseFloat(lat.toFixed(6)),
            longitude: Number.parseFloat(lon.toFixed(6)),
          }
        }
      }
    }
  }

  return null
}

/**
 * Parses GoPro GPMF telemetry stream (`GPS5` FourCC).
 */
export function parseGpmfGps(
  bytes: Uint8Array
): { latitude: number; longitude: number } | null {
  const len = bytes.length
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)

  for (let i = 0; i <= len - 28; i++) {
    if (
      bytes[i] === 0x47 &&
      bytes[i + 1] === 0x50 &&
      bytes[i + 2] === 0x53 &&
      bytes[i + 3] === 0x35
    ) {
      let scale = 10000000
      const lookbackLimit = Math.max(0, i - 128)
      for (let s = i - 8; s >= lookbackLimit; s--) {
        if (
          bytes[s] === 0x53 &&
          bytes[s + 1] === 0x43 &&
          bytes[s + 2] === 0x41 &&
          bytes[s + 3] === 0x4c
        ) {
          const scalType = bytes[s + 4]
          if (scalType === 0x6c || scalType === 0x4c) {
            const parsedScale = view.getInt32(s + 8, false)
            if (parsedScale > 0 && parsedScale <= 1e9) {
              scale = parsedScale
            }
          }
          break
        }
      }

      const dataOffset = i + 8
      if (dataOffset + 8 <= len) {
        const rawLat = view.getInt32(dataOffset, false)
        const rawLon = view.getInt32(dataOffset + 4, false)

        const lat = rawLat / scale
        const lon = rawLon / scale

        if (
          Number.isFinite(lat) &&
          Number.isFinite(lon) &&
          Math.abs(lat) <= 90 &&
          Math.abs(lon) <= 180 &&
          Math.abs(lat) > 0.0001 &&
          Math.abs(lon) > 0.0001
        ) {
          return {
            latitude: Number.parseFloat(lat.toFixed(6)),
            longitude: Number.parseFloat(lon.toFixed(6)),
          }
        }
      }
    }
  }

  return null
}

/**
 * Searches the moov atom for telemetry tracks (camm or gpmd) and returns sample chunk offsets.
 */
