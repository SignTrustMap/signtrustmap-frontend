import { Link } from 'react-router-dom'
import { ArrowRight, CheckCircle } from '@phosphor-icons/react'
import { HomeMiniMap } from '@/components/common/HomeMiniMap'
import { useTheme } from '@/context/ThemeContext'
import { useTranslation } from 'react-i18next'

/**
 * Interactive GIS map preview section on the Community Portal landing page.
 */
export function MapPreviewSection() {
  const { isDark } = useTheme()
  const { t } = useTranslation('home')

  return (
    <section
      className={`py-10 sm:py-12 border-t transition-colors ${
        isDark ? 'bg-[#050e11] border-white/5 text-white' : 'bg-[#F8F7F7] border-[#E8E4E3] text-gray-900'
      }`}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Left Description */}
          <div className="lg:col-span-5 text-left">
            <span
              className={`text-xs font-mono uppercase tracking-widest mb-2 block ${
                isDark ? 'text-[#00c4de]' : 'text-[#007b8b] font-bold'
              }`}
            >
              {t('map_preview.eyebrow')}
            </span>
            <h2 className={`text-3xl sm:text-4xl font-bold tracking-tight leading-tight mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>
              {t('map_preview.title')}
            </h2>
            <p className={`text-base leading-relaxed text-justify mb-6 ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>
              {t('map_preview.subtitle')}
            </p>

            <ul className="flex flex-col gap-3.5 mb-8">
              {[
                t('map_preview.feature_1'),
                t('map_preview.feature_2'),
                t('map_preview.feature_3'),
              ].map((item) => (
                <li
                  key={item}
                  className={`flex items-start gap-3 text-sm ${
                    isDark ? 'text-gray-300' : 'text-gray-700'
                  }`}
                >
                  <CheckCircle
                    size={18}
                    weight="fill"
                    className={`shrink-0 mt-0.5 ${isDark ? 'text-[#00c4de]' : 'text-[#007b8b]'}`}
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <Link
              to="/product/map"
              className={`inline-flex items-center gap-2 px-7 py-3 rounded-full text-sm font-bold shadow-lg transition-all ${
                isDark
                  ? 'text-black bg-[#00c4de] hover:bg-[#38dbf1] shadow-[#00c4de]/20'
                  : 'text-white bg-[#007b8b] hover:bg-[#00606d] shadow-[#007b8b]/20'
              }`}
            >
              <span>{t('map_preview.cta')}</span>
              <ArrowRight size={16} weight="bold" />
            </Link>
          </div>

          {/* Right Real Interactive Leaflet OpenStreetMap Card */}
          <div className="lg:col-span-7">
            <HomeMiniMap />
          </div>
        </div>
      </div>
    </section>
  )
}
