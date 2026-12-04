import React from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight } from '@phosphor-icons/react'
import type { BackendCatalogSignType } from '@/api/services/catalog.service'
import { TrafficSignGraphic } from './TrafficSignGraphic'
import type { CategoryMeta } from './CatalogDetailModal'

export interface CatalogGridViewProps {
  /** Filtered and paginated array of signs to render. */
  signs: BackendCatalogSignType[]
  /** Callback fired when a sign card is clicked. */
  onSelectSign?: (sign: BackendCatalogSignType) => void
  /** Link builder so cards render as real router links. */
  getSignHref?: (sign: BackendCatalogSignType) => string
  /** Optional router state passed to detail route links. */
  linkState?: unknown
  /** Theme mode indicator for dark/light styling. */
  isDark: boolean
  /** Resolves category visual styling and text. */
  getCategoryMeta: (catCode?: string) => CategoryMeta
  /** Resolves primary localized title. */
  getSignPrimaryName: (sign: BackendCatalogSignType) => string
  /** Resolves secondary subtitle in alternate language. */
  getSignSecondaryName: (sign: BackendCatalogSignType) => string
}

/**
 * Grid view displaying visual cards for each traffic sign with actual API data.
 */
export const CatalogGridView: React.FC<CatalogGridViewProps> = ({
  signs,
  onSelectSign,
  getSignHref,
  linkState,
  isDark,
  getCategoryMeta,
  getSignPrimaryName,
  getSignSecondaryName,
}) => {
  const { t, i18n } = useTranslation('common')
  const isEnglish = i18n.language.startsWith('en')

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 text-left">
      {signs.map((sign) => {
        const meta = getCategoryMeta(sign.category?.code)
        const categoryLabel = sign.category
          ? isEnglish
            ? sign.category.nameEn
            : sign.category.nameVi
          : meta.label
        const isActive = sign.isActive !== false
        const primaryName = getSignPrimaryName(sign)
        const secondaryName = getSignSecondaryName(sign)
        const cardClassName = `p-5 rounded-2xl border transition-all duration-200 cursor-pointer flex flex-col justify-between group hover:-translate-y-1 ${
          isDark
            ? 'bg-[#0A171C] border-white/10 hover:border-[#00c4de] hover:shadow-lg'
            : 'bg-white border-gray-200 hover:border-[#007b8b] hover:shadow-lg'
        }`

        const cardBody = (
          <>
            <div>
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex flex-col gap-1.5 text-left">
                  <span
                    className={`font-mono text-xs font-extrabold px-2.5 py-1 rounded-lg border w-fit ${meta.badgeClass}`}
                  >
                    {sign.signCode}
                  </span>
                  <span className="text-[11px] font-bold text-gray-600 dark:text-gray-400 flex items-center gap-1.5 mt-0.5">
                    <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                    {categoryLabel}
                  </span>
                </div>

                <div
                  className={`w-16 h-16 p-2 rounded-xl border flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 duration-200 ${
                    isDark ? 'bg-black/30 border-white/10' : 'bg-gray-50 border-gray-200 shadow-2xs'
                  }`}
                >
                  <TrafficSignGraphic
                    sign={{
                      code: sign.signCode,
                      imageUrl: sign.representativeImageKey || undefined,
                      nameVi: sign.nameVi,
                      name: sign.nameEn,
                    }}
                    className="w-full h-full object-contain drop-shadow-xs"
                  />
                </div>
              </div>

              <h3 className="font-extrabold text-sm sm:text-base text-gray-900 dark:text-white transition-colors group-hover:text-[#007b8b] dark:group-hover:text-[#00c4de] line-clamp-2 leading-snug">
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
                {isActive
                  ? t('catalog.status_active', isEnglish ? 'Active' : 'Hoạt động')
                  : t('catalog.status_inactive', isEnglish ? 'Inactive' : 'Không hoạt động')}
              </span>

              <span className="text-[#007b8b] dark:text-[#00c4de] text-xs font-bold flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                <span>{t('catalog.inspect', isEnglish ? 'Inspect' : 'Xem chi tiết')}</span>
                <ArrowRight size={14} weight="bold" />
              </span>
            </div>
          </>
        )

        if (getSignHref) {
          return (
            <Link
              key={sign.id || sign.signCode}
              to={getSignHref(sign)}
              state={{ ...(typeof linkState === 'object' && linkState !== null ? linkState : {}), sign }}
              onClick={() => onSelectSign?.(sign)}
              className={cardClassName}
            >
              {cardBody}
            </Link>
          )
        }

        return (
          <div
            key={sign.id || sign.signCode}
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
