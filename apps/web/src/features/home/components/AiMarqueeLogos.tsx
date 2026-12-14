import { useTheme } from '@/context/ThemeContext'
import { useTranslation } from 'react-i18next'
import { sponsorList } from '@/features/home/constants/sponsors'

/**
 * Infinite-scroll marquee displaying AI & tech ecosystem sponsor logos.
 */
export function AiMarqueeLogos() {
  const { isDark } = useTheme()
  const { t } = useTranslation('home')

  return (
    <div className="w-full pt-8 pb-6 overflow-hidden">
      <p
        className={`text-center text-xs sm:text-sm font-medium tracking-wide mb-6 ${
          isDark ? 'text-gray-300' : 'text-gray-600'
        }`}
      >
        {t('hero.marquee_label')}
      </p>

      {/* Infinite Scrolling Track with Soft Gradient Fade Mask */}
      <div className="relative w-full overflow-hidden marquee-mask">
        <div className="animate-marquee flex items-center gap-12 sm:gap-16 py-2">
          {[1, 2].map((setIdx) =>
            sponsorList.map((s) => (
              <a
                key={`logo-${setIdx}-${s.id}`}
                href={s.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`flex items-center gap-3 transition-all cursor-pointer shrink-0 group ${
                  isDark ? 'text-gray-300 hover:text-[#00c4de]' : 'text-gray-700 hover:text-[#007b8b]'
                }`}
                title={s.label}
                aria-label={s.label}
              >
                <img
                  src={s.logoUrl}
                  alt={s.name}
                  className={`w-8 h-8 object-contain transition-all group-hover:scale-110 ${
                    isDark
                      ? 'brightness-90 group-hover:brightness-100'
                      : 'brightness-0 opacity-85 group-hover:opacity-100'
                  }`}
                />
                <span
                  className={`text-base sm:text-lg font-bold tracking-wide font-sans transition-colors ${
                    isDark
                      ? 'text-white group-hover:text-[#00c4de]'
                      : 'text-gray-900 group-hover:text-[#007b8b]'
                  }`}
                >
                  {s.name}
                </span>
              </a>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
