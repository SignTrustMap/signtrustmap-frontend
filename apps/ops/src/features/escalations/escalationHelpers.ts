import {
  CheckCircle,
  XCircle,
  Camera,
  UserMinus,
} from '@phosphor-icons/react'
import i18n from '@/i18n'

/** Format Date string cleanly to HH:mm • DD/MM/YYYY */
export function formatDate(dateStr?: string | Date): string {
  if (!dateStr) return '—'
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return String(dateStr)
  const hours = String(d.getHours()).padStart(2, '0')
  const minutes = String(d.getMinutes()).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const year = d.getFullYear()
  return `${hours}:${minutes} • ${day}/${month}/${year}`
}

export interface ResolvedCoordinates {
  lat: number
  lng: number
}

function parseCoordinateNumber(val: any, min: number, max: number): number | null {
  if (val == null || val === '') return null
  const num = typeof val === 'number' ? val : parseFloat(String(val))
  if (Number.isFinite(num) && num >= min && num <= max) {
    return num
  }
  return null
}

export function extractCoordinatesFromAny(source: any): ResolvedCoordinates | null {
  if (!source || typeof source !== 'object') return null

  const directLat = parseCoordinateNumber(source.latitude ?? source.lat ?? source.lat_dd ?? source.gps_latitude ?? source.gps_lat, -90, 90)
  const directLng = parseCoordinateNumber(source.longitude ?? source.lng ?? source.lon ?? source.lon_dd ?? source.gps_longitude ?? source.gps_lng, -180, 180)
  if (directLat != null && directLng != null && (directLat !== 0 || directLng !== 0)) {
    return { lat: directLat, lng: directLng }
  }

  if (source.locationContext) {
    const coords = extractCoordinatesFromAny(source.locationContext.coordinates || source.locationContext)
    if (coords) return coords
  }

  if (source.coordinates) {
    if (Array.isArray(source.coordinates) && source.coordinates.length >= 2) {
      const c0 = parseFloat(source.coordinates[0])
      const c1 = parseFloat(source.coordinates[1])
      if (Number.isFinite(c0) && Number.isFinite(c1) && (c0 !== 0 || c1 !== 0)) {
        if (Math.abs(c0) > 90 || (c0 > 30 && c1 <= 30)) {
          return { lat: c1, lng: c0 }
        }
        if (c1 > 30 && c0 <= 30) {
          return { lat: c0, lng: c1 }
        }
        return { lat: c1, lng: c0 }
      }
    } else if (typeof source.coordinates === 'object') {
      const coords = extractCoordinatesFromAny(source.coordinates)
      if (coords) return coords
    }
  }

  if (source.location) {
    if (typeof source.location === 'object') {
      if (Array.isArray(source.location.coordinates)) {
        const coords = extractCoordinatesFromAny({ coordinates: source.location.coordinates })
        if (coords) return coords
      }
      const coords = extractCoordinatesFromAny(source.location)
      if (coords) return coords
    } else if (typeof source.location === 'string') {
      const wktMatch = source.location.match(/POINT\s*\(\s*([-\d.]+)\s+([-\d.]+)\s*\)/i)
      if (wktMatch) {
        const p1 = parseFloat(wktMatch[1])
        const p2 = parseFloat(wktMatch[2])
        if (Number.isFinite(p1) && Number.isFinite(p2)) {
          if (p2 > 90 || (p1 <= 30 && p2 > 30)) {
            return { lat: p1, lng: p2 }
          }
          return { lat: p2, lng: p1 }
        }
      }
      try {
        const parsed = JSON.parse(source.location)
        const coords = extractCoordinatesFromAny(parsed)
        if (coords) return coords
      } catch {
        // Ignore invalid JSON
      }
    }
  }

  if (source.gps) {
    if (typeof source.gps === 'object') {
      const coords = extractCoordinatesFromAny(source.gps)
      if (coords) return coords
    } else if (typeof source.gps === 'string') {
      const m = source.gps.match(/([-\d.]+)[,\s]+([-\d.]+)/)
      if (m) {
        const p1 = parseFloat(m[1])
        const p2 = parseFloat(m[2])
        if (Number.isFinite(p1) && Number.isFinite(p2)) {
          if (p2 > 90 || (p1 <= 30 && p2 > 30)) {
            return { lat: p1, lng: p2 }
          }
          return { lat: p2, lng: p1 }
        }
      }
    }
  }

  if (source.sign_location || source.signLocation) {
    const coords = extractCoordinatesFromAny(source.sign_location || source.signLocation)
    if (coords) return coords
  }
  if (source.vehicle_location || source.vehicleLocation) {
    const coords = extractCoordinatesFromAny(source.vehicle_location || source.vehicleLocation)
    if (coords) return coords
  }

  if (source.location_wkt || source.locationWkt) {
    const str = String(source.location_wkt || source.locationWkt)
    const wktMatch = str.match(/POINT\s*\(\s*([-\d.]+)\s+([-\d.]+)\s*\)/i)
    if (wktMatch) {
      const p1 = parseFloat(wktMatch[1])
      const p2 = parseFloat(wktMatch[2])
      if (Number.isFinite(p1) && Number.isFinite(p2)) {
        if (p2 > 90 || (p1 <= 30 && p2 > 30)) {
          return { lat: p1, lng: p2 }
        }
        return { lat: p2, lng: p1 }
      }
    }
  }

  const textNote = source.note || source.description || source.reporterNote || source.reporter_note || source.fieldNotes || source.staffNotes
  if (typeof textNote === 'string') {
    const m = textNote.match(/GPS:\s*([-\d.]+)[,\s]+([-\d.]+)/i)
    if (m) {
      const p1 = parseFloat(m[1])
      const p2 = parseFloat(m[2])
      if (Number.isFinite(p1) && Number.isFinite(p2) && (p1 !== 0 || p2 !== 0)) {
        if (p2 > 90 || (p1 <= 30 && p2 > 30)) {
          return { lat: p1, lng: p2 }
        }
        return { lat: p2, lng: p1 }
      }
    }
  }

  return null
}

export interface ActionDecisionConfig {
  label: string
  icon: typeof CheckCircle
  cardClass: string
  titleClass: string
  badgeClass: string
  iconClass: string
}

export function getDecisionConfig(actionType?: string | null, status?: string): ActionDecisionConfig {
  const normAction = (actionType || '').toUpperCase()
  const normStatus = (status || '').toUpperCase()

  if (normAction === 'DISMISS' || normAction === 'REJECT' || normStatus === 'DISMISSED') {
    return {
      label: i18n.t('ops:escalations_i18n.decision_dismissed'),
      icon: XCircle,
      cardClass: 'border-red-500/25 bg-red-50/50 dark:bg-red-950/20',
      titleClass: 'text-red-700 dark:text-red-400',
      badgeClass: 'text-red-600 dark:text-red-400',
      iconClass: 'text-red-600 dark:text-red-400',
    }
  }

  if (normAction === 'REQUEST_RECAPTURE') {
    return {
      label: i18n.t('ops:escalations_i18n.decision_recapture_requested'),
      icon: Camera,
      cardClass: 'border-amber-500/25 bg-amber-50/50 dark:bg-amber-950/20',
      titleClass: 'text-amber-700 dark:text-amber-400',
      badgeClass: 'text-amber-600 dark:text-amber-400',
      iconClass: 'text-amber-600 dark:text-amber-400',
    }
  }

  if (normAction === 'BAN_USER') {
    return {
      label: i18n.t('ops:escalations_i18n.decision_user_banned'),
      icon: UserMinus,
      cardClass: 'border-red-600/30 bg-red-100/30 dark:bg-red-950/30',
      titleClass: 'text-red-800 dark:text-red-400',
      badgeClass: 'text-red-700 dark:text-red-400',
      iconClass: 'text-red-600 dark:text-red-400',
    }
  }

  return {
    label: i18n.t('ops:escalations_i18n.decision_approved'),
    icon: CheckCircle,
    cardClass: 'border-emerald-500/25 bg-emerald-50/60 dark:bg-emerald-950/20',
    titleClass: 'text-emerald-700 dark:text-emerald-400',
    badgeClass: 'text-emerald-600 dark:text-emerald-400',
    iconClass: 'text-emerald-600 dark:text-emerald-400',
  }
}

export function getCaseType(type?: string): { label: string; dot: string } {
  const t = (type || '').toUpperCase()
  switch (t) {
    case 'REVIEW_CONFLICT':
      return { label: i18n.t('ops:escalations_i18n.case_type_review_conflict'), dot: 'bg-purple-500' }
    case 'SUSPICIOUS_GPS':
      return { label: i18n.t('ops:escalations_i18n.case_type_suspicious_gps'), dot: 'bg-amber-500' }
    case 'SPAM_SUBMISSION':
      return { label: i18n.t('ops:escalations_i18n.case_type_spam_submission'), dot: 'bg-red-500' }
    case 'PAYMENT_DISCREPANCY':
      return { label: i18n.t('ops:escalations_i18n.case_type_payment_discrepancy'), dot: 'bg-emerald-500' }
    case 'CATALOG_PROPOSAL':
      return { label: i18n.t('ops:escalations_i18n.case_type_catalog_proposal'), dot: 'bg-sky-500' }
    default:
      return { label: type || i18n.t('ops:escalations_i18n.case_type_other'), dot: 'bg-gray-400' }
  }
}

export function getTargetEntityType(type?: string): { label: string } {
  const t = (type || '').toLowerCase()
  switch (t) {
    case 'candidate':
      return { label: i18n.t('ops:escalations_i18n.target_type_candidate') }
    case 'revalidation_task':
    case 'revalidation':
      return { label: i18n.t('ops:escalations_i18n.target_type_revalidation') }
    case 'missing_type_report':
    case 'missing_sign_type_report':
    case 'report':
      return { label: i18n.t('ops:escalations_i18n.target_type_missing_report') }
    case 'user':
      return { label: i18n.t('ops:escalations_i18n.target_type_user') }
    default:
      return { label: type || i18n.t('ops:escalations_i18n.target_type_other') }
  }
}

export function getStatus(status?: string): { label: string; dot: string; textColor: string } {
  const s = (status || '').toUpperCase()
  switch (s) {
    case 'PENDING':
    case 'PENDING ADMIN REVIEW':
      return {
        label: i18n.t('ops:escalations_i18n.status_pending'),
        dot: 'bg-amber-500',
        textColor: 'text-amber-700 dark:text-amber-400',
      }
    case 'IN_REVIEW':
      return {
        label: i18n.t('ops:escalations_i18n.status_in_review'),
        dot: 'bg-sky-500',
        textColor: 'text-sky-700 dark:text-sky-400',
      }
    case 'RESOLVED':
      return {
        label: i18n.t('ops:escalations_i18n.status_resolved'),
        dot: 'bg-emerald-500',
        textColor: 'text-emerald-700 dark:text-emerald-400',
      }
    case 'DISMISSED':
    case 'REJECTED':
      return {
        label: i18n.t('ops:escalations_i18n.status_dismissed'),
        dot: 'bg-gray-400',
        textColor: 'text-gray-500 dark:text-gray-400',
      }
    case 'ESCALATED_ADMIN':
      return {
        label: i18n.t('ops:escalations_i18n.status_escalated_admin'),
        dot: 'bg-purple-500',
        textColor: 'text-purple-700 dark:text-purple-400',
      }
    default:
      return {
        label: status || i18n.t('ops:escalations_i18n.status_pending'),
        dot: 'bg-amber-500',
        textColor: 'text-amber-700 dark:text-amber-400',
      }
  }
}

export function removeAccents(str?: string | null): string {
  if (!str) return ''
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim()
}
