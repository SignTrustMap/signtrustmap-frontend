import { Link } from 'react-router-dom'
import { DeviceMobile } from '@phosphor-icons/react'
import { useTheme } from '@/context/ThemeContext'
import { useTranslation } from 'react-i18next'

/**
 * Mobile app & contributor credit incentive CTA section.
 */
export function MobileDownloadSection() {
  const { isDark } = useTheme()
  const { t } = useTranslation('home')

  return (
    <section
      className={`py-10 sm:py-12 border-t relative overflow-hidden transition-colors ${
        isDark ? 'bg-[#030708] border-white/5 text-white' : 'bg-white border-[#E8E4E3] text-gray-900'
      }`}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div
          className={`rounded-3xl p-8 sm:p-14 relative overflow-hidden border shadow-xl transition-all ${
            isDark
              ? 'glass-panel border-[#00c4de]/20 bg-gradient-to-br from-[#061519] to-[#030a0c]'
              : 'bg-gradient-to-br from-teal-50/80 via-[#F8F7F7] to-white border-[#007b8b]/25 shadow-gray-200/60'
          }`}
        >
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center text-left">
            <div>
              <span
                className={`text-xs font-mono uppercase tracking-widest mb-2 block ${
                  isDark ? 'text-[#00c4de]' : 'text-[#007b8b] font-bold'
                }`}
              >
                {t('mobile_cta.eyebrow')}
              </span>
              <h2 className={`text-3xl sm:text-4xl font-bold tracking-tight leading-tight mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                {t('mobile_cta.title')}
              </h2>
              <p className={`text-base leading-relaxed text-justify mb-8 ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>
                {t('mobile_cta.subtitle')}
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-4">
                <Link
                  to="/product/app"
                  className={`px-5 sm:px-6 py-3 sm:py-3.5 rounded-full font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 shadow-lg whitespace-nowrap active:scale-[0.98] ${
                    isDark
                      ? 'text-black bg-[#00c4de] hover:bg-[#38dbf1] shadow-[#00c4de]/20'
                      : 'text-white bg-[#007b8b] hover:bg-[#00606d] shadow-[#007b8b]/20'
                  }`}
                >
                  <DeviceMobile size={18} />
                  <span>{t('mobile_cta.cta_app')}</span>
                </Link>
              </div>
            </div>

            {/* Right Mini Spec Badges */}
            <div className="grid grid-cols-2 gap-3.5">
              {[
                { title: t('mobile_cta.badge_1_title'), desc: t('mobile_cta.badge_1_desc') },
                { title: t('mobile_cta.badge_2_title'), desc: t('mobile_cta.badge_2_desc') },
                { title: t('mobile_cta.badge_3_title'), desc: t('mobile_cta.badge_3_desc') },
                { title: t('mobile_cta.badge_4_title'), desc: t('mobile_cta.badge_4_desc') },
              ].map((b) => (
                <div
                  key={b.title}
                  className={`p-4 rounded-xl flex flex-col justify-center border transition-all ${
                    isDark
                      ? 'bg-white/[0.03] border-white/10'
                      : 'bg-white border-gray-200 shadow-sm'
                  }`}
                >
                  <h4 className={`text-sm font-bold mb-1 ${isDark ? 'text-[#00c4de]' : 'text-[#007b8b]'}`}>
                    {b.title}
                  </h4>
                  <p className={`text-xs text-justify ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>{b.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
