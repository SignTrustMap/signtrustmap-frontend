import L from 'leaflet'
import type { TFunction } from 'i18next'
import type { RouteSign } from '@shared/types'

export interface CreateRouteSignMarkerParams {
  sign: RouteSign
  isDark: boolean
  t?: TFunction
  onSelect?: (sign: RouteSign) => void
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
    fallbackBg = '#ffffff'
    fallbackColor = '#dc2626'
    fallbackBorder = '3px solid #dc2626'
  } else if (upperCode.startsWith('W')) {
    fallbackBg = '#f59e0b'
    fallbackColor = '#1f2937'
    fallbackBorder = '2px solid #1f2937'
  } else if (upperCode.startsWith('R')) {
    fallbackBg = '#0284c7'
    fallbackColor = '#ffffff'
    fallbackBorder = '2px solid #ffffff'
  } else if (upperCode.startsWith('I')) {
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
