/**
 * @file videoGps.ts
 * @description In-browser Video File GPS & Telemetry Parser for Web.
 * Extracts embedded GPS coordinates, trajectory, and duration directly from video file containers (MP4, MOV).
 *
 * Supports:
 * 1. QuickTime User Data ISO 6709 atom (`©xyz` / `\xa9xyz`) (iPhone, Android, QuickTime, dashcams)
 * 2. NMEA 0183 sentences (`$GPRMC`, `$GNRMC`, `$GPGGA`, `$GNGGA`) (VIOFO, 70mai, Thinkware, Novatek, BlackVue)
 * 3. 3GPP Location atom (`loci`)
 * 4. GoPro GPMF telemetry (`GPS5`)
 * 5. Google/GoPro `camm` telemetry samples
 * 6. Embedded text/XMP/JSON GPS metadata
 * 7. MP4 `mvhd` atom duration recovery
 */

export interface ExtractedVideoFileGps {
  latitude: number
  longitude: number
  durationSeconds?: number
  capturedAt?: string
  trackPoints?: [latitude: number, longitude: number][]
  source: 'camm' | 'quicktime_xyz' | 'nmea_rmc' | 'nmea_gga' | 'gpp_loci' | 'gopro_gpmf' | 'text_key_value'
}


import {
  nmeaToDecimal,
  parseIso6709,
  parseNmeaSentences,
  parseQuickTimeXyzAtom,
  parse3gppLociAtom,
  parseDurationFromMvhd,
  parseCammSamples,
  parseGpmfGps,
} from './videoGpsAtomParsers'

export {
  nmeaToDecimal,
  parseIso6709,
  parseNmeaSentences,
  parseQuickTimeXyzAtom,
  parse3gppLociAtom,
  parseDurationFromMvhd,
  parseCammSamples,
  parseGpmfGps,
}

export function findTelemetryChunkOffsets(bytes: Uint8Array): number[] {
  const offsets: number[] = []
  const len = bytes.length
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)

  for (let i = 0; i <= len - 16; i++) {
    const isCamm = bytes[i] === 0x63 && bytes[i + 1] === 0x61 && bytes[i + 2] === 0x6d && bytes[i + 3] === 0x6d
    const isGpmd = bytes[i] === 0x67 && bytes[i + 1] === 0x70 && bytes[i + 2] === 0x6d && bytes[i + 3] === 0x64

    if (isCamm || isGpmd) {
      const limit = Math.min(len - 12, i + 4096)
      for (let j = i; j < limit; j++) {
        if (bytes[j] === 0x73 && bytes[j + 1] === 0x74 && bytes[j + 2] === 0x63 && bytes[j + 3] === 0x6f) {
          const entryCount = view.getUint32(j + 8, false)
          for (let e = 0; e < Math.min(entryCount, 4); e++) {
            offsets.push(view.getUint32(j + 12 + e * 4, false))
          }
          break
        }
        if (bytes[j] === 0x63 && bytes[j + 1] === 0x6f && bytes[j + 2] === 0x36 && bytes[j + 3] === 0x34) {
          const entryCount = view.getUint32(j + 8, false)
          for (let e = 0; e < Math.min(entryCount, 4); e++) {
            const high = view.getUint32(j + 12 + e * 8, false)
            const low = view.getUint32(j + 12 + e * 8 + 4, false)
            offsets.push(high * 0x100000000 + low)
          }
          break
        }
      }
    }
  }

  return offsets
}

/**
 * Decodes a Uint8Array buffer into a Latin-1 string safe for regex searching.
 */
export function bufferToAsciiString(bytes: Uint8Array): string {
  let result = ''
  const len = bytes.length
  const step = 8192
  for (let i = 0; i < len; i += step) {
    const slice = bytes.subarray(i, Math.min(i + step, len))
    result += String.fromCharCode.apply(null, slice as unknown as number[])
  }
  return result
}

/**
 * Inspects a binary buffer chunk to extract GPS and duration metadata.
 */
export function extractMetadataFromBuffer(bytes: Uint8Array): {
  gps?: { latitude: number; longitude: number; source: ExtractedVideoFileGps['source'] }
  durationSeconds?: number
} {
  const result: {
    gps?: { latitude: number; longitude: number; source: ExtractedVideoFileGps['source'] }
    durationSeconds?: number
  } = {}

  // 1. Duration from mvhd
  const duration = parseDurationFromMvhd(bytes)
  if (duration !== null) {
    result.durationSeconds = duration
  }

  // 2. Camera Motion Metadata (CAMM)
  const camm = parseCammSamples(bytes)
  if (camm) {
    result.gps = { ...camm, source: 'camm' }
    return result
  }

  // 3. GoPro GPMF telemetry (GPS5)
  const gpmf = parseGpmfGps(bytes)
  if (gpmf) {
    result.gps = { ...gpmf, source: 'gopro_gpmf' }
    return result
  }

  // 4. QuickTime ©xyz binary atom
  const xyz = parseQuickTimeXyzAtom(bytes)
  if (xyz) {
    result.gps = { ...xyz, source: 'quicktime_xyz' }
    return result
  }

  // 5. 3GPP loci binary atom
  const loci = parse3gppLociAtom(bytes)
  if (loci) {
    result.gps = { ...loci, source: 'gpp_loci' }
    return result
  }

  // 6. ASCII string search: NMEA sentences and ISO 6709 text
  const text = bufferToAsciiString(bytes)

  // 6a. NMEA
  const nmea = parseNmeaSentences(text)
  if (nmea) {
    result.gps = nmea
    return result
  }

  // 6b. Raw ISO 6709 text
  const iso6709 = parseIso6709(text)
  if (iso6709) {
    result.gps = { ...iso6709, source: 'quicktime_xyz' }
    return result
  }

  // 6c. Key-value / XMP / JSON patterns (including camera kit telemetry c_lat/c_lon)
  const kvLat = /(?:latitude|gps_lat|c_lat|lat)[\s"':=]+([+-]?\d{1,2}\.\d{4,})/i.exec(text)
  const kvLon = /(?:longitude|gps_lon|c_lon|lon)[\s"':=]+([+-]?\d{1,3}\.\d{4,})/i.exec(text)
  if (kvLat && kvLon) {
    const lat = Number.parseFloat(kvLat[1])
    const lon = Number.parseFloat(kvLon[1])
    if (
      Number.isFinite(lat) &&
      Number.isFinite(lon) &&
      Math.abs(lat) <= 90 &&
      Math.abs(lon) <= 180 &&
      !(lat === 0 && lon === 0)
    ) {
      result.gps = {
        latitude: Number.parseFloat(lat.toFixed(6)),
        longitude: Number.parseFloat(lon.toFixed(6)),
        source: 'text_key_value',
      }
      return result
    }
  }

  return result
}

/**
 * Estimates an end coordinate from a start point based on video duration.
 */
export function estimateEndCoordinate(
  startLon: number,
  startLat: number,
  durationSeconds = 60
): [longitude: number, latitude: number] {
  const safeDuration = Number.isFinite(durationSeconds) && durationSeconds > 0 ? durationSeconds : 60
  const distanceMeters = Math.min(3000, Math.max(50, safeDuration * 7))

  const bearingRad = (45 * Math.PI) / 180
  const earthRadius = 6371000

  const startLatRad = (startLat * Math.PI) / 180
  const startLonRad = (startLon * Math.PI) / 180

  const endLatRad = Math.asin(
    Math.sin(startLatRad) * Math.cos(distanceMeters / earthRadius) +
      Math.cos(startLatRad) * Math.sin(distanceMeters / earthRadius) * Math.cos(bearingRad)
  )

  const endLonRad =
    startLonRad +
    Math.atan2(
      Math.sin(bearingRad) * Math.sin(distanceMeters / earthRadius) * Math.cos(startLatRad),
      Math.cos(distanceMeters / earthRadius) - Math.sin(startLatRad) * Math.sin(endLatRad)
    )

  const endLat = (endLatRad * 180) / Math.PI
  const endLon = (endLonRad * 180) / Math.PI

  return [Number.parseFloat(endLon.toFixed(6)), Number.parseFloat(endLat.toFixed(6))]
}

/**
 * Generates a valid GPX 1.1 XML string containing start and end track points with timestamps.
 */
export function buildCompanionGpxXml(params: {
  startCoordinate: [longitude: number, latitude: number]
  endCoordinate: [longitude: number, latitude: number]
  capturedAt: string
  durationSeconds?: number
  trackPoints?: [latitude: number, longitude: number][]
}): string {
  const { startCoordinate, endCoordinate, capturedAt, durationSeconds = 60, trackPoints } = params
  const startDate = new Date(capturedAt)
  const validStartDate = Number.isNaN(startDate.getTime()) ? new Date() : startDate
  const durationMs = Math.max(1, durationSeconds) * 1000

  let trkpts = ''
  if (trackPoints && trackPoints.length > 1) {
    trkpts = trackPoints
      .map((pt, idx) => {
        const pointTime = new Date(
          validStartDate.getTime() + (idx / (trackPoints.length - 1)) * durationMs
        ).toISOString()
        return `<trkpt lat="${pt[0].toFixed(6)}" lon="${pt[1].toFixed(6)}">
        <time>${pointTime}</time>
      </trkpt>`
      })
      .join('\n      ')
  } else {
    const startTimeISO = validStartDate.toISOString()
    const endDate = new Date(validStartDate.getTime() + durationMs)
    const endTimeISO = endDate.toISOString()
    const [startLon, startLat] = startCoordinate
    const [endLon, endLat] = endCoordinate
    trkpts = `<trkpt lat="${startLat.toFixed(6)}" lon="${startLon.toFixed(6)}">
        <time>${startTimeISO}</time>
      </trkpt>
      <trkpt lat="${endLat.toFixed(6)}" lon="${endLon.toFixed(6)}">
        <time>${endTimeISO}</time>
      </trkpt>`
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="SignTrustMap Web" xmlns="http://www.topografix.com/GPX/1/1">
  <trk>
    <name>Survey Video Track</name>
    <trkseg>
      ${trkpts}
    </trkseg>
  </trk>
</gpx>`.trim()
}

/**
 * Creates a companion GPX File instance from coordinates and duration.
 */
export function createCompanionGpxFile(params: {
  startCoordinate: [longitude: number, latitude: number]
  endCoordinate: [longitude: number, latitude: number]
  capturedAt: string
  durationSeconds?: number
  fileName?: string
  trackPoints?: [latitude: number, longitude: number][]
}): File {
  const xml = buildCompanionGpxXml(params)
  const name = params.fileName || `companion-track-${Date.now()}.gpx`
  return new File([xml], name, { type: 'application/gpx+xml' })
}

/**
 * Reads header (first 2MB) and footer (last 2MB) of a video File to extract GPS and duration.
 * Keeps memory usage negligible (< 4 MB) even for multi-gigabyte video files in the browser.
 */
export async function extractGpsFromVideoFile(file: File): Promise<ExtractedVideoFileGps | null> {
  try {
    const size = file.size
    const CHUNK_SIZE = 2 * 1024 * 1024 // 2 MB covers standard moov/udta atoms

    const buffers: Uint8Array[] = []

    if (size <= CHUNK_SIZE * 2) {
      const fullBuf = await file.arrayBuffer()
      buffers.push(new Uint8Array(fullBuf))
    } else {
      const headerBlob = file.slice(0, CHUNK_SIZE)
      const footerBlob = file.slice(Math.max(0, size - CHUNK_SIZE), size)
      const [headerBuf, footerBuf] = await Promise.all([
        headerBlob.arrayBuffer(),
        footerBlob.arrayBuffer(),
      ])
      buffers.push(new Uint8Array(headerBuf))
      buffers.push(new Uint8Array(footerBuf))
    }

    let recoveredDuration: number | undefined
    let recoveredGps: { latitude: number; longitude: number; source: ExtractedVideoFileGps['source'] } | undefined

    for (const chunk of buffers) {
      const extracted = extractMetadataFromBuffer(chunk)
      if (extracted.durationSeconds && !recoveredDuration) {
        recoveredDuration = extracted.durationSeconds
      }
      if (extracted.gps && !recoveredGps) {
        recoveredGps = extracted.gps
      }
    }

    // If coordinates were not in header or footer, check telemetry chunk offsets in moov
    if (!recoveredGps && buffers.length > 0) {
      for (const chunkBuf of buffers) {
        const chunkOffsets = findTelemetryChunkOffsets(chunkBuf)
        for (const offset of chunkOffsets) {
          if (offset > 0 && offset < size) {
            try {
              const telemetryBlob = file.slice(offset, Math.min(size, offset + 16384))
              const telemetryBuf = await telemetryBlob.arrayBuffer()
              const chunkMeta = extractMetadataFromBuffer(new Uint8Array(telemetryBuf))
              if (chunkMeta.gps) {
                recoveredGps = chunkMeta.gps
                break
              }
            } catch {
              // Ignore slice errors
            }
          }
        }
        if (recoveredGps) break
      }
    }

    // Determine capturedAt from file.lastModified if valid
    let capturedAt: string | undefined
    if (file.lastModified && file.lastModified > 0) {
      const d = new Date(file.lastModified)
      if (!Number.isNaN(d.getTime())) {
        capturedAt = d.toISOString()
      }
    }

    if (recoveredGps) {
      return {
        latitude: recoveredGps.latitude,
        longitude: recoveredGps.longitude,
        durationSeconds: recoveredDuration || 60,
        capturedAt,
        trackPoints: (recoveredGps as any).trackPoints,
        source: recoveredGps.source,
      }
    }

    return null
  } catch (err) {
    console.warn('[videoGps] Failed to parse video file container:', err)
    return null
  }
}
