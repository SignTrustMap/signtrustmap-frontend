import { Brain, ShieldCheck, ArrowsClockwise } from '@phosphor-icons/react'
import { TopographicContour } from '@/components/common/TopographicContour'
import { useTheme } from '@/context/ThemeContext'
import { useTranslation } from 'react-i18next'

/**
 * Topographic contour section highlighting the 3 core platform pillars.
 */
export function TopographicTransitionSection() {
  const { isDark } = useTheme()
  const { t } = useTranslation('home')

  return (
    <section
      className={`relative py-10 sm:py-12 overflow-hidden border-t transition-colors ${
        isDark ? 'bg-[#030708] border-white/5 text-white' : 'bg-white border-[#E8E4E3] text-gray-900'
      }`}
    >
      {/* Background Contour SVG */}
      <div className={`absolute inset-0 pointer-events-none overflow-hidden ${isDark ? 'opacity-25' : 'opacity-10'}`}>
        <TopographicContour className="w-full h-full" />
      </div>

      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-14">
          <p
            className={`text-xs font-mono uppercase tracking-widest mb-3 ${
              isDark ? 'text-[#00c4de]' : 'text-[#007b8b] font-bold'
            }`}
          >
            {t('topo.eyebrow')}
          </p>
          <h2 className={`text-3xl sm:text-5xl font-bold tracking-tight leading-tight ${isDark ? 'text-white' : 'text-gray-900'}`}>
            {t('topo.title')}
          </h2>
          <p className={`text-base sm:text-lg mt-4 leading-relaxed ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>
            {t('topo.subtitle')}
          </p>
        </div>

        {/* 3 Core Bento Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
          {[
            {
              icon: <Brain size={28} weight="duotone" className={isDark ? 'text-[#00c4de]' : 'text-[#007b8b]'} />,
              tag: t('topo.cards.c1_tag'),
              title: t('topo.cards.c1_title'),
              body: t('topo.cards.c1_body'),
            },
            {
              icon: <ShieldCheck size={28} weight="duotone" className={isDark ? 'text-[#00c4de]' : 'text-[#007b8b]'} />,
              tag: t('topo.cards.c2_tag'),
              title: t('topo.cards.c2_title'),
              body: t('topo.cards.c2_body'),
            },
            {
              icon: <ArrowsClockwise size={28} weight="duotone" className={isDark ? 'text-[#00c4de]' : 'text-[#007b8b]'} />,
              tag: t('topo.cards.c3_tag'),
              title: t('topo.cards.c3_title'),
              body: t('topo.cards.c3_body'),
            },
          ].map((card) => (
            <div
              key={card.title}
              className={`rounded-2xl p-7 flex flex-col justify-between group transition-all text-left ${
                isDark
                  ? 'glass-panel hover:border-[#00c4de]/40'
                  : 'bg-[#F8F7F7] border border-[#E8E4E3] hover:border-[#007b8b]/50 shadow-sm hover:shadow-lg'
              }`}
            >
              <div>
                <div className="flex items-center gap-3.5 mb-3.5">
                  <div
                    className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                      isDark ? 'bg-[#007b8b]/20' : 'bg-teal-100/60'
                    }`}
                  >
                    {card.icon}
                  </div>
                  <h3
                    className={`text-base sm:text-lg font-bold leading-snug transition-colors ${
                      isDark ? 'text-white group-hover:text-[#00c4de]' : 'text-gray-900 group-hover:text-[#007b8b]'
                    }`}
                  >
                    {card.title}
                  </h3>
                </div>
                <p className={`text-sm leading-relaxed text-justify ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>
                  {card.body}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
