import L from 'leaflet'
import type { TFunction } from 'i18next'
import i18n from '@/i18n'
import type { RouteSign, SignItem } from '@shared/types'

export { setupLeafletDefaultIcons } from '@shared/map'

export interface CategoryMeta {
  code: string
  name: string
  bgHex: string
  badgeClass: string
}


export function getCategoryMeta(cat: string, t: TFunction): CategoryMeta {
  switch (cat) {
    case 'P':
      return {
        code: 'P',
        name: t('map_page.groups.P'),
        bgHex: '#ef4444',
        badgeClass:
          'bg-red-100 text-red-950 border-red-300 dark:bg-red-500/20 dark:text-red-300 dark:border-red-500/30',
      }
    case 'R':
      return {
        code: 'R',
        name: t('map_page.groups.R'),
        bgHex: '#007b8b',
        badgeClass:
          'bg-teal-100 text-teal-950 border-teal-300 dark:bg-teal-500/20 dark:text-teal-300 dark:border-teal-500/30',
      }
    case 'W':
      return {
        code: 'W',
        name: t('map_page.groups.W'),
        bgHex: '#f59e0b',
        badgeClass:
          'bg-amber-100 text-amber-950 border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/30',
      }
    case 'I':
      return {
        code: 'I',
        name: t('map_page.groups.I'),
        bgHex: '#00c4de',
        badgeClass:
          'bg-cyan-100 text-cyan-950 border-cyan-300 dark:bg-cyan-500/20 dark:text-cyan-300 dark:border-cyan-500/30',
      }
    case 'S':
      return {
        code: 'S',
        name: t('map_page.groups.S'),
        bgHex: '#6b7280',
        badgeClass:
          'bg-gray-200 text-gray-900 border-gray-300 dark:bg-gray-700/50 dark:text-gray-300 dark:border-gray-600',
      }
    default:
      return {
        code: 'ALL',
        name: t('map_page.groups.ALL'),
        bgHex: '#007b8b',
        badgeClass:
          'bg-teal-100 text-teal-950 border-teal-300 dark:bg-teal-500/20 dark:text-teal-300 dark:border-teal-500/30',
      }
  }
}

interface CreateMarkerParams {
  sign: SignItem
  meta: CategoryMeta
  isSelected: boolean
  isDark: boolean
  isDriver: boolean
  t: TFunction
  onSelect: (signId: string) => void
}

export function createSignMarker({
  sign,
  meta,
  isSelected,
  isDark,
  isDriver,
  t,
  onSelect,
}: CreateMarkerParams): L.Marker {
  const customIcon = L.divIcon({
    className: 'custom-sign-marker',
    html: `
      <div style="
        background: ${meta.bgHex};
        width: ${isSelected ? '38px' : '32px'};
        height: ${isSelected ? '38px' : '32px'};
        border-radius: 50%;
        border: ${isSelected ? '3px solid #ffffff' : '2px solid #ffffff'};
        box-shadow: ${
          isSelected
            ? '0 0 0 4px ' + meta.bgHex + ', 0 8px 20px rgba(0,0,0,0.5)'
            : '0 4px 12px rgba(0,0,0,0.35)'
        };
        display: flex;
        align-items: center;
        justify-content: center;
        color: #ffffff;
        font-weight: 800;
        font-size: ${isSelected ? '13px' : '11px'};
        font-family: monospace;
        cursor: pointer;
        transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
      ">
        ${sign.category}
      </div>
    `,
    iconSize: [isSelected ? 38 : 32, isSelected ? 38 : 32],
    iconAnchor: [isSelected ? 19 : 16, isSelected ? 19 : 16],
  })

  const marker = L.marker([sign.lat, sign.lng], { icon: customIcon })

  const popupBg = isDark ? '#081215' : '#ffffff'
  const textColor = isDark ? '#f8fafc' : '#0f172a'
  const subTextColor = isDark ? '#94a3b8' : '#475569'
  const borderColor = isDark ? 'rgba(255,255,255,0.12)' : '#e2e8f0'
  const specColor = isDark ? '#cbd5e1' : '#334155'

  const popupContent = `
    <div style="font-family: system-ui, -apple-system, sans-serif; padding: 4px; background: ${popupBg}; color: ${textColor}; min-width: 230px; border-radius: 12px;">
      <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; gap: 8px;">
        <span style="background: ${meta.bgHex}; color: #ffffff; padding: 3px 8px; border-radius: 6px; font-size: 11px; font-weight: 800; font-family: monospace;">${sign.code}</span>
        <span style="color: #047857; background: #ecfdf5; border: 1px solid #a7f3d0; padding: 2px 7px; border-radius: 6px; font-size: 10.5px; font-weight: 800;">✓ ${sign.trustScore}% ${t('mini_map.popup_trust')}</span>
      </div>
      <p style="font-size: 13px; font-weight: 800; margin: 4px 0 3px 0; line-height: 1.35; color: ${textColor};">${sign.name}</p>
      <p style="font-size: 11.5px; color: ${subTextColor}; margin: 0 0 8px 0; font-weight: 500;">${sign.location}</p>
      <div style="display: flex; justify-content: space-between; font-size: 10.5px; color: ${specColor}; font-family: monospace; font-weight: 600; border-top: 1px solid ${borderColor}; padding-top: 6px;">
        <span>${t('mini_map.popup_heading')} ${sign.heading}°</span>
        <span>GPS: ${sign.lat.toFixed(4)}, ${sign.lng.toFixed(4)}</span>
      </div>
      ${
        isDriver
          ? `
        <div style="margin-top: 8px; padding-top: 6px; border-top: 1px solid ${borderColor};">
          <button
            type="button"
            data-report-sign-id="${sign.id}"
            style="
              width: 100%;
              padding: 6px 10px;
              border-radius: 8px;
              background: #f59e0b;
              color: #000000;
              border: none;
              font-size: 11px;
              font-weight: 800;
              cursor: pointer;
              display: flex;
              align-items: center;
              justify-content: center;
              gap: 5px;
              box-shadow: 0 1px 3px rgba(0,0,0,0.15);
            "
          >
            🚩 ${t('map_page.btn_report_issue')}
          </button>
        </div>
      `
          : ''
      }
    </div>
  `

  marker.bindPopup(popupContent, {
    closeButton: true,
    className: isDark ? 'dark-leaflet-popup' : 'light-leaflet-popup',
  })

  marker.on('click', () => {
    onSelect(sign.id)
  })

  return marker
}

interface CreateRouteSignMarkerParams {
  sign: RouteSign
  isDark: boolean
  t?: TFunction
  onSelect?: (sign: RouteSign) => void
  showDemoActions?: boolean
}

/**
 * Creates a Leaflet Marker matching Mobile Navigation UX:
 * - Uses representative sign icon from S3 CDN.
 * - Displays Mobile-identical Sign Callout (Representative Icon, Sign Name, Sign Code, and Field Crop Thumbnail).
 */
export function createRouteSignMarker({
  sign,
  isDark,
  t,
  onSelect,
  showDemoActions = false,
}: CreateRouteSignMarkerParams): L.Marker {
  const iconUrl = (sign.imageUrl || '/leaflet/marker-icon.png').replace(/&/g, '&amp;').replace(/"/g, '&quot;')
  const defaultSignTitle = t ? t('map_page.sign_marker.traffic_sign') : ''
  const signTitle = sign.name || sign.signCode || defaultSignTitle
  const signCode = sign.signCode || ''

  const upperCode = (signCode || '').toUpperCase().trim()
  let fallbackBg = '#007b8b'
  let fallbackColor = '#ffffff'
  let fallbackBorder = '2px solid #ffffff'

  if (upperCode.startsWith('P')) {
    // Prohibitory (Red circle): White background, thick red border, red text
    fallbackBg = '#ffffff'
    fallbackColor = '#dc2626'
    fallbackBorder = '3px solid #dc2626'
  } else if (upperCode.startsWith('W')) {
    // Warning: Amber yellow background, dark text
    fallbackBg = '#f59e0b'
    fallbackColor = '#1f2937'
    fallbackBorder = '2px solid #1f2937'
  } else if (upperCode.startsWith('R')) {
    // Mandatory: Solid blue/teal
    fallbackBg = '#0284c7'
    fallbackColor = '#ffffff'
    fallbackBorder = '2px solid #ffffff'
  } else if (upperCode.startsWith('I')) {
    // Information: Cyan
    fallbackBg = '#00c4de'
    fallbackColor = '#071317'
    fallbackBorder = '2px solid #ffffff'
  }

  const fallbackFontSize =
    signCode.length >= 7
      ? '6px'
      : signCode.length === 6
        ? '7px'
        : signCode.length === 5
          ? '8px'
          : '9.5px'

  const customIcon = L.divIcon({
    className: 'custom-mobile-sign-marker',
    html: `
      <div style="
        width: 38px;
        height: 38px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        filter: drop-shadow(0 3px 6px rgba(0, 0, 0, 0.35));
        transition: transform 0.18s ease;
      "
      onmouseover="this.style.transform='scale(1.15)';"
      onmouseout="this.style.transform='scale(1)';"
      >
        <img
          src="${iconUrl}"
          alt="${signTitle}"
          style="width: 36px; height: 36px; object-fit: contain; pointer-events: none;"
          onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';"
        />
        <div style="
          display: none;
          width: 36px;
          height: 36px;
          padding: 0 3px;
          box-sizing: border-box;
          border-radius: 9999px;
          background: ${fallbackBg};
          color: ${fallbackColor};
          font-weight: 800;
          font-size: ${fallbackFontSize};
          letter-spacing: -0.03em;
          line-height: 1;
          white-space: nowrap;
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          align-items: center;
          justify-content: center;
          border: ${fallbackBorder};
          box-shadow: 0 2px 5px rgba(0,0,0,0.25);
        ">
          ${signCode || '🚦'}
        </div>
      </div>
    `,
    iconSize: [38, 38],
    iconAnchor: [19, 19],
    popupAnchor: [0, -20],
  })

  // Leaflet uses [latitude, longitude]
  const marker = L.marker([sign.coordinate[1], sign.coordinate[0]], { icon: customIcon })

  const cardBg = isDark ? '#071317' : '#ffffff'
  const textColor = isDark ? '#f8fafc' : '#09233c'
  const subColor = isDark ? '#94a3b8' : '#64748b'
  const borderColor = isDark ? 'rgba(255, 255, 255, 0.12)' : '#e2e8f0'
  const badgeBg = isDark ? '#142a30' : '#f1f5f9'
  const badgeText = isDark ? '#38bdf8' : '#0284c7'

  const cropAlt = t ? t('map_page.sign_marker.camera_crop_alt') : ''
  const cropZoomTitle = t ? t('map_page.sign_marker.click_to_zoom') : ''
  const cropBadge = t ? t('map_page.sign_marker.camera_crop_badge') : ''

  const actualCropHtml = sign.actualCropUrl && sign.actualCropUrl !== sign.imageUrl
    ? `
      <div style="display: flex; flex-direction: column; align-items: center; margin-left: 8px;">
        <img
          src="${sign.actualCropUrl}"
          alt="${cropAlt}"
          title="${cropZoomTitle}"
          data-crop-preview="${sign.actualCropUrl}"
          style="
            width: 38px;
            height: 38px;
            border-radius: 6px;
            border: 1px solid ${borderColor};
            object-fit: cover;
            cursor: pointer;
            box-shadow: 0 1px 3px rgba(0,0,0,0.12);
          "
        />
        <span style="font-size: 9px; color: ${subColor}; margin-top: 2px; font-weight: 600;">${cropBadge}</span>
      </div>
    `
    : ''

  const demoActionsHtml = showDemoActions
    ? `
      <div style="
        margin-top: 10px;
        padding-top: 8px;
        border-top: 1px solid ${borderColor};
        display: flex;
        align-items: center;
        gap: 6px;
      ">
        <button
          type="button"
          data-demo-freshness="${sign.id}"
          style="
            flex: 1;
            padding: 6px 8px;
            border-radius: 8px;
            border: 1px solid ${isDark ? 'rgba(0, 196, 222, 0.45)' : 'rgba(0, 123, 139, 0.35)'};
            background: ${isDark ? 'rgba(0, 196, 222, 0.14)' : 'rgba(0, 123, 139, 0.1)'};
            color: ${isDark ? '#00c4de' : '#007b8b'};
            font-size: 11px;
            font-weight: 700;
            cursor: pointer;
            white-space: nowrap;
          "
        >
          ${i18n.t('ops:map_svc.demo_adjust_freshness')}
        </button>
        <button
          type="button"
          data-demo-delete="${sign.id}"
          style="
            flex: 1;
            padding: 6px 8px;
            border-radius: 8px;
            border: 1px solid ${isDark ? 'rgba(248, 113, 113, 0.45)' : 'rgba(220, 38, 38, 0.3)'};
            background: ${isDark ? 'rgba(220, 38, 38, 0.18)' : '#fef2f2'};
            color: ${isDark ? '#f87171' : '#dc2626'};
            font-size: 11px;
            font-weight: 700;
            cursor: pointer;
            white-space: nowrap;
          "
        >
          ${i18n.t('ops:map_svc.demo_delete_sign')}
        </button>
      </div>
    `
    : ''

  const popupHtml = `
    <div style="
      font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      padding: 10px 12px;
      background: ${cardBg};
      color: ${textColor};
      border-radius: 14px;
      box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.25);
      border: 1px solid ${borderColor};
      min-width: 220px;
      max-width: 280px;
    ">
      <div style="display: flex; align-items: center; gap: 10px;">
        <img
          src="${iconUrl}"
          alt="${signTitle}"
          style="width: 36px; height: 36px; object-fit: contain; flex-shrink: 0;"
          onerror="this.style.display='none';"
        />
        <div style="flex: 1; min-width: 0;">
          <div style="
            font-size: 13px;
            font-weight: 700;
            line-height: 1.3;
            color: ${textColor};
            overflow: hidden;
            display: -webkit-box;
            -webkit-line-clamp: 2;
            -webkit-box-orient: vertical;
          ">
            ${signTitle}
          </div>
          ${
            signCode
              ? `
            <div style="margin-top: 3px;">
              <span style="
                display: inline-block;
                background: ${badgeBg};
                color: ${badgeText};
                padding: 1px 6px;
                border-radius: 4px;
                font-size: 10.5px;
                font-family: monospace;
                font-weight: 700;
              ">
                ${signCode}
              </span>
            </div>
          `
              : ''
          }
        </div>
        ${actualCropHtml}
      </div>
      ${demoActionsHtml}
    </div>
  `

  marker.bindPopup(popupHtml, {
    closeButton: false,
    className: 'sign-callout-leaflet-popup',
    offset: [0, -18],
    autoPan: true,
  })

  if (onSelect) {
    marker.on('click', () => {
      onSelect(sign)
    })
  }

  return marker
}

/**
 * Creates a Leaflet marker representing the user's current GPS location with a pulsing halo.
 * Visually identical to mobile's driver location indicator (pulsing cyan/teal halo with solid dot).
 */
export function createCurrentLocationMarker(
  lat: number,
  lng: number,
  isDark: boolean
): L.Marker {
  const primaryColor = isDark ? '#00c4de' : '#007b8b'
  const haloColor = isDark ? 'rgba(0, 196, 222, 0.2)' : 'rgba(0, 123, 139, 0.16)'
  const pulseColor = isDark ? 'rgba(0, 196, 222, 0.35)' : 'rgba(0, 123, 139, 0.28)'

  const customIcon = L.divIcon({
    className: 'current-location-marker-container',
    html: `
      <div style="
        width: 52px;
        height: 52px;
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        pointer-events: none;
      ">
        <div style="
          position: absolute;
          width: 52px;
          height: 52px;
          border-radius: 50%;
          background: ${haloColor};
          border: 1px solid ${primaryColor}40;
        "></div>
        <div style="
          position: absolute;
          width: 32px;
          height: 32px;
          border-radius: 50%;
          background: ${pulseColor};
          animation: ping 2s cubic-bezier(0, 0, 0.2, 1) infinite;
        "></div>
        <div style="
          width: 14px;
          height: 14px;
          border-radius: 50%;
          background: ${primaryColor};
          border: 2.5px solid #ffffff;
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
          position: relative;
          z-index: 2;
        "></div>
      </div>
    `,
    iconSize: [52, 52],
    iconAnchor: [26, 26],
  })

  return L.marker([lat, lng], {
    icon: customIcon,
    zIndexOffset: 1000,
  })
}

export type PlaceCategoryType = 'mall' | 'hospital' | 'education' | 'dining' | 'building' | 'general'

export interface PlaceCategoryInfo {
  type: PlaceCategoryType
  label: string
  colorClass: string
}

export function detectCategory(
  title: string,
  address?: string | null,
  t?: TFunction
): PlaceCategoryInfo {
  const text = `${title || ''} ${address || ''}`.toLowerCase()

  if (
    text.includes('mall') ||
    text.includes('takashimaya') ||
    text.includes('vincom') ||
    text.includes('aeon') ||
    text.includes('plaza') ||
    text.includes('trung tâm thương mại') ||
    text.includes('tttm')
  ) {
    return {
      type: 'mall',
      label: t ? t('map_page.categories.mall') : '',
      colorClass: 'text-amber-500 bg-amber-500/10 border-amber-500/20',
    }
  }

  if (
    text.includes('bệnh viện') ||
    text.includes('phòng khám') ||
    text.includes('viện y') ||
    text.includes('trạm y tế') ||
    text.includes('hospital')
  ) {
    return {
      type: 'hospital',
      label: t ? t('map_page.categories.hospital') : '',
      colorClass: 'text-rose-500 bg-rose-500/10 border-rose-500/20',
    }
  }

  if (
    text.includes('trường') ||
    text.includes('đại học') ||
    text.includes('cao đẳng') ||
    text.includes('thpt') ||
    text.includes('tiểu học') ||
    text.includes('mầm non') ||
    text.includes('học viện')
  ) {
    return {
      type: 'education',
      label: t ? t('map_page.categories.education') : '',
      colorClass: 'text-blue-500 bg-blue-500/10 border-blue-500/20',
    }
  }

  if (
    text.includes('quán') ||
    text.includes('cà phê') ||
    text.includes('cafe') ||
    text.includes('coffee') ||
    text.includes('nhà hàng') ||
    text.includes('bún') ||
    text.includes('phở') ||
    text.includes('trà')
  ) {
    return {
      type: 'dining',
      label: t ? t('map_page.categories.dining') : '',
      colorClass: 'text-orange-500 bg-orange-500/10 border-orange-500/20',
    }
  }

  if (
    text.includes('tòa nhà') ||
    text.includes('tower') ||
    text.includes('building') ||
    text.includes('công ty') ||
    text.includes('văn phòng')
  ) {
    return {
      type: 'building',
      label: t ? t('map_page.categories.building') : '',
      colorClass: 'text-indigo-500 bg-indigo-500/10 border-indigo-500/20',
    }
  }

  return {
    type: 'general',
    label: t ? t('map_page.categories.general') : '',
    colorClass:
      'text-[#007b8b] dark:text-[#00c4de] bg-[#007b8b]/10 dark:bg-[#00c4de]/10 border-[#007b8b]/20 dark:border-[#00c4de]/20',
  }
}

export {
  getTrafficSignPriority,
  filterSignsByCollision,
  calculateHaversineDistance,
  formatDistance,
  calculateBearing,
  formatBearing,
  TILE_PROVIDERS,
  createTileLayer,
} from '@shared/map'


