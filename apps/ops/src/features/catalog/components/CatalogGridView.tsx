import React from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight } from '@phosphor-icons/react'
import type { CatalogEntry } from '@/data/catalogData'
import { TrafficSignGraphic } from './TrafficSignGraphic'
import type { CategoryMeta } from '../catalogUtils'

export interface CatalogGridViewProps {
  /** Filtered and paginated list of catalog entries to render. */
  signs: CatalogEntry[]
  /** Selection handler invoked when user clicks any card to view specs. */
  onSelectSign?: (sign: CatalogEntry) => void
  /** Optional link builder so cards render as real router links. */
  getSignHref?: (sign: CatalogEntry) => string
  /** Optional router state passed to detail route links. */
  linkState?: unknown
  /** Resolves category styling and label. */
  getCategoryMeta: (cat: string) => CategoryMeta
  /** Resolves primary localized sign name. */
  getSignPrimaryName: (sign: CatalogEntry) => string
  /** Resolves secondary localized sign name. */
  getSignSecondaryName: (sign: CatalogEntry) => string
  /** Optional backward-compatible props */
  getSignPrimaryDesc?: (sign: CatalogEntry) => string
  getShapeLabel?: (shape: string) => string
  renderColorPill?: (color: string) => React.ReactNode
}

/**
 * Grid view displaying visual cards for each traffic sign with clean vector plate preview.
 */
export const CatalogGridView: React.FC<CatalogGridViewProps> = ({
  signs,
  onSelectSign,
  getSignHref,
  linkState,
  getCategoryMeta,
  getSignPrimaryName,
  getSignSecondaryName,
}) => {
  const { t } = useTranslation('ops')

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 text-left">
      {signs.map((sign) => {
        const meta = getCategoryMeta(sign.category)
        const isActive = sign.status === 'Active'
        const primaryName = getSignPrimaryName(sign)
        const secondaryName = getSignSecondaryName(sign)
        const cardClassName =
          'p-5 rounded-2xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0A171C] hover:border-[#007b8b] dark:hover:border-[#00c4de] hover:shadow-lg transition-all duration-200 cursor-pointer flex flex-col justify-between group hover:-translate-y-1'

        const cardBody = (
          <>
            <div>
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex flex-col gap-1.5">
                  <span className={`font-mono text-xs font-extrabold px-2.5 py-1 rounded-lg border w-fit ${meta.badgeClass}`}>
                    {sign.code}
                  </span>
                  <span className="text-[11px] font-bold text-gray-600 dark:text-gray-400 flex items-center gap-1.5 mt-0.5">
                    <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                    {meta.label}
                  </span>
                </div>

                <div className="w-16 h-16 p-2 rounded-xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-black/30 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform duration-200 shadow-2xs">
                  <TrafficSignGraphic sign={sign} className="w-full h-full object-contain drop-shadow-xs" />
                </div>
              </div>

              <h3 className="font-extrabold text-sm sm:text-base text-gray-900 dark:text-white group-hover:text-[#007b8b] dark:group-hover:text-[#00c4de] transition-colors line-clamp-2 leading-snug">
                {primaryName}
              </h3>
              {secondaryName && secondaryName !== primaryName && (
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mt-1 line-clamp-1">
                  {secondaryName}
                </p>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-gray-100 dark:border-white/10 flex items-center justify-between text-xs">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                  isActive
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20'
                    : 'bg-gray-100 text-gray-600 dark:bg-white/5 dark:text-gray-400 border border-gray-200 dark:border-white/10'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-emerald-500' : 'bg-gray-400'}`} />
                {isActive ? t('catalog.status_active', 'Hoạt động') : t('catalog.status_inactive', 'Không hoạt động')}
              </span>

              <span className="text-[#007b8b] dark:text-[#00c4de] text-xs font-bold flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                <span>{t('catalog.inspect', 'Xem chi tiết')}</span>
                <ArrowRight size={14} weight="bold" />
              </span>
            </div>
          </>
        )

        if (getSignHref) {
          return (
            <Link
              key={sign.id || sign.code}
              to={getSignHref(sign)}
              state={linkState}
              onClick={() => onSelectSign?.(sign)}
              className={cardClassName}
            >
              {cardBody}
            </Link>
          )
        }

        return (
          <div
            key={sign.id || sign.code}
            onClick={() => onSelectSign?.(sign)}
            className={cardClassName}
          >
            {cardBody}
          </div>
        )
      })}
    </div>
  )
}
