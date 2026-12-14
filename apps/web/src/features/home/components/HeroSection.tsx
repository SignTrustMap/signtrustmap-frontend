import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowRight, DeviceMobile } from '@phosphor-icons/react'
import { useTheme } from '@/context/ThemeContext'
import { useTranslation } from 'react-i18next'
import { AiMarqueeLogos } from './AiMarqueeLogos'

/**
 * Primary hero banner section for the Community Portal landing page.
 */
export function HeroSection() {
  const { isDark } = useTheme()
  const { t } = useTranslation('home')

  return (
    <section
      className={`relative overflow-hidden pt-16 sm:pt-24 pb-10 sm:pb-12 transition-colors ${
        isDark ? 'bg-[#030708] text-white' : 'bg-[#F8F7F7] text-gray-900'
      }`}
    >
      {/* 3D Wireframe Terrain Background Asset */}
      <div className="absolute inset-0 pointer-events-none z-0">
        <img
          src="/images/hero-wireframe.jpg"
          alt="3D Wireframe Terrain Mesh"
          className={`w-full h-full object-cover object-bottom transition-all ${
            isDark
              ? 'opacity-50 brightness-[0.75] contrast-[1.2] mix-blend-screen'
              : 'opacity-35 mix-blend-multiply filter invert hue-rotate-180 brightness-95 contrast-125'
          }`}
        />

        {/* Overhead spotlight beam with soft glow */}
        <div
          className={`absolute top-0 left-1/2 -translate-x-1/2 w-[850px] h-[450px] blur-[130px] ${
            isDark
              ? 'bg-gradient-to-b from-[#00c4de]/15 via-[#007b8b]/6 to-transparent'
              : 'bg-gradient-to-b from-[#007b8b]/15 via-[#d3f7ff]/30 to-transparent'
          }`}
        />

        {/* Soft radial scrim behind text */}
        <div
          className={`absolute top-[35%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-[1000px] h-[520px] rounded-full blur-[110px] ${
            isDark ? 'bg-[#030708]/60' : 'bg-[#F8F7F7]/60'
          }`}
        />

        {/* Top and bottom gradient fades */}
        <div
          className={`absolute inset-0 bg-gradient-to-b ${
            isDark
              ? 'from-[#030708] via-transparent to-[#030708]'
              : 'from-[#F8F7F7]/80 via-transparent to-[#F8F7F7]'
          }`}
        />
      </div>

      {/* Main Hero Content */}
      <div className="relative z-10 mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 text-center">
        {/* Eyebrow badge */}
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-medium mb-8 backdrop-blur-md shadow-lg transition-colors ${
            isDark
              ? 'bg-[#007b8b]/20 border border-[#00c4de]/30 text-[#d3f7ff] shadow-[#00c4de]/10'
              : 'bg-white border border-[#007b8b]/25 text-[#007b8b] shadow-gray-200'
          }`}
        >
          <span className={`w-2 h-2 rounded-full animate-ping ${isDark ? 'bg-[#00c4de]' : 'bg-[#007b8b]'}`} />
          <span className={`text-xs uppercase tracking-wider font-semibold ${isDark ? 'text-[#00c4de]' : 'text-[#007b8b]'}`}>
            {t('hero.badge_ai')}
          </span>
          <span className={isDark ? 'text-gray-400' : 'text-gray-300'}>•</span>
          <span className={isDark ? 'text-gray-200' : 'text-gray-700 font-medium'}>{t('hero.badge_standard')}</span>
        </motion.div>

        {/* H1 Title: Project Name */}
        <motion.h1
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
          className={`text-5xl sm:text-7xl lg:text-8xl font-extrabold tracking-tight leading-[1.05] mb-7 ${
            isDark ? 'text-white' : 'text-gray-900'
          }`}
        >
          Sign
          <span
            className={`text-transparent bg-clip-text ${
              isDark
                ? 'bg-gradient-to-r from-[#00c4de] via-[#d3f7ff] to-[#007b8b] glow-cyan'
                : 'bg-gradient-to-r from-[#007b8b] to-[#00c4de]'
            }`}
          >
            Trust
          </span>
          Map
        </motion.h1>

        {/* H2 / Subtitle */}
        <motion.h2
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
          className={`text-lg sm:text-xl md:text-2xl font-medium max-w-3xl mx-auto leading-relaxed mb-10 ${
            isDark ? 'text-gray-200' : 'text-gray-700'
          }`}
        >
          {t('hero.subtitle')}
        </motion.h2>

        {/* CTA Buttons */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-14"
        >
          <Link
            to="/product/map"
            className={`w-full sm:w-auto px-8 py-3.5 rounded-full font-bold text-base shadow-xl active:scale-[0.98] transition-all flex items-center justify-center gap-2 group ${
              isDark
                ? 'text-black bg-[#00c4de] hover:bg-[#38dbf1] shadow-[#00c4de]/25'
                : 'text-white bg-[#007b8b] hover:bg-[#00606d] shadow-[#007b8b]/20'
            }`}
          >
            <span>{t('hero.cta_map')}</span>
            <ArrowRight size={18} weight="bold" className="group-hover:translate-x-1 transition-transform" />
          </Link>
          <Link
            to="/product/app"
            className={`w-full sm:w-auto px-8 py-3.5 rounded-full font-medium text-base backdrop-blur-md transition-all flex items-center justify-center gap-2 ${
              isDark
                ? 'text-white bg-white/5 hover:bg-white/10 border border-white/15'
                : 'text-gray-800 bg-white hover:bg-gray-100 border border-gray-300 shadow-sm'
            }`}
          >
            <DeviceMobile size={18} />
            <span>{t('hero.cta_app')}</span>
          </Link>
        </motion.div>

        {/* Infinite Scrolling Sponsor Marquee */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.7, delay: 0.32 }}
          className="my-6"
        >
          <AiMarqueeLogos />
        </motion.div>
      </div>

      {/* 3 Metric Cards */}
      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 mt-12 sm:mt-16">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
          {[
            {
              stat: t('hero.stats.s1_stat'),
              title: t('hero.stats.s1_title'),
              desc: t('hero.stats.s1_desc'),
            },
            {
              stat: t('hero.stats.s2_stat'),
              title: t('hero.stats.s2_title'),
              desc: t('hero.stats.s2_desc'),
            },
            {
              stat: t('hero.stats.s3_stat'),
              title: t('hero.stats.s3_title'),
              desc: t('hero.stats.s3_desc'),
            },
          ].map((item, idx) => (
            <motion.div
              key={item.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.35 + idx * 0.08, ease: [0.16, 1, 0.3, 1] }}
              className={`rounded-2xl p-7 text-left relative overflow-hidden group transition-all ${
                isDark
                  ? 'glass-card'
                  : 'bg-white border border-[#E8E4E3] shadow-md hover:border-[#007b8b]/50 hover:shadow-xl'
              }`}
            >
              <div className="absolute top-0 right-0 w-28 h-28 bg-[#00c4de]/10 rounded-full blur-2xl group-hover:bg-[#00c4de]/20 transition-all pointer-events-none" />
              <p
                className={`text-2xl sm:text-3xl font-extrabold tracking-tight mb-2 font-mono ${
                  isDark ? 'text-[#00c4de]' : 'text-[#007b8b]'
                }`}
              >
                {item.stat}
              </p>
              <h3 className={`text-base font-bold mb-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                {item.title}
              </h3>
              <p className={`text-sm leading-relaxed text-justify ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>
                {item.desc}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
