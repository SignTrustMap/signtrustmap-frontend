import {
  Camera,
  CheckCircle,
  Coins,
  DeviceMobile,
  GooglePlayLogo,
  NavigationArrow,
  VideoCamera,
} from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import { useTheme } from '@/context/ThemeContext'
import { TopographicContour } from '@/components/common/TopographicContour'

export default function ProductApp() {
  const { isDark } = useTheme()
  const { t } = useTranslation('product')

  const keyFeatures = [
    {
      num: '01',
      icon: <NavigationArrow size={22} weight="duotone" />,
      title: t('app_page.feature_1_title'),
      desc: t('app_page.feature_1_desc'),
    },
    {
      num: '02',
      icon: <VideoCamera size={22} weight="duotone" />,
      title: t('app_page.feature_2_title'),
      desc: t('app_page.feature_2_desc'),
    },
    {
      num: '03',
      icon: <Camera size={22} weight="duotone" />,
      title: t('app_page.feature_3_title'),
      desc: t('app_page.feature_3_desc'),
    },
    {
      num: '04',
      icon: <Coins size={22} weight="duotone" />,
      title: t('app_page.feature_4_title'),
      desc: t('app_page.feature_4_desc'),
    },
  ]

  const checklistItems = [
    t('app_page.checklist_1'),
    t('app_page.checklist_2'),
    t('app_page.checklist_3'),
    t('app_page.checklist_4'),
  ]

  const workflowSteps = [
    {
      step: '01',
      title: t('app_page.step_1_title'),
      desc: t('app_page.step_1_desc'),
    },
    {
      step: '02',
      title: t('app_page.step_2_title'),
      desc: t('app_page.step_2_desc'),
    },
    {
      step: '03',
      title: t('app_page.step_3_title'),
      desc: t('app_page.step_3_desc'),
    },
    {
      step: '04',
      title: t('app_page.step_4_title'),
      desc: t('app_page.step_4_desc'),
    },
  ]

  return (
    <div
      className={`w-full min-h-[calc(100vh-80px)] py-8 sm:py-12 transition-colors ${
        isDark ? 'bg-[#030708] text-gray-100' : 'bg-[#F8F7F7] text-gray-900'
      }`}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Hero Stage */}
        <section
          className={`rounded-3xl p-6 sm:p-10 lg:p-14 border relative overflow-hidden transition-colors text-left ${
            isDark
              ? 'bg-gradient-to-br from-[#071317] via-[#07161b] to-[#041f27] border-white/10 shadow-2xl shadow-black/50'
              : 'bg-gradient-to-br from-white via-white to-teal-50/70 border-[#E8E4E3] shadow-sm'
          }`}
        >
          {/* Subtle Topographic Backdrop on Right Half */}
          <div className="absolute inset-y-0 right-0 w-full lg:w-1/2 opacity-40 pointer-events-none">
            <TopographicContour />
          </div>

          {/* Radial Spotlight Glow behind Phone */}
          <div
            className={`absolute -top-12 right-6 w-96 h-96 rounded-full blur-3xl pointer-events-none ${
              isDark ? 'bg-[#00c4de]/15' : 'bg-teal-300/25'
            }`}
          />
          <div
            className={`absolute -bottom-16 right-28 w-72 h-72 rounded-full blur-3xl pointer-events-none ${
              isDark ? 'bg-emerald-500/10' : 'bg-cyan-200/30'
            }`}
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center relative z-10">
            {/* Left Info */}
            <div className="lg:col-span-7 flex flex-col">
              <div className="flex items-center gap-2 mb-4">
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-colors ${
                    isDark
                      ? 'bg-[#007b8b]/25 border-[#00c4de]/30 text-[#00c4de]'
                      : 'bg-teal-50 border-teal-200 text-[#007b8b]'
                  }`}
                >
                  <DeviceMobile size={14} weight="bold" />
                  <span>{t('app_page.eyebrow')}</span>
                </span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-gray-900 dark:text-white tracking-tight leading-[1.15]">
                {t('app_page.title')}{' '}
                <span className="text-[#007b8b] dark:text-[#00c4de]">
                  {t('app_page.title_highlight')}
                </span>
              </h1>

              <p className="text-sm sm:text-base text-gray-600 dark:text-gray-300 mt-4 leading-relaxed max-w-xl">
                {t('app_page.subtitle')}
              </p>

              <ul className="mt-6 space-y-3">
                {checklistItems.map((item) => (
                  <li key={item} className="flex items-start gap-3 text-xs sm:text-sm">
                    <CheckCircle
                      size={18}
                      weight="fill"
                      className="shrink-0 mt-0.5 text-[#007b8b] dark:text-[#00c4de]"
                    />
                    <span className="font-medium text-gray-800 dark:text-gray-200 leading-relaxed">
                      {item}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="flex flex-wrap items-center gap-3 mt-8">
                <a
                  href="#download-android"
                  onClick={(e) => e.preventDefault()}
                  className={`inline-flex items-center gap-3.5 px-6 py-3 rounded-xl text-xs sm:text-sm font-bold shadow-md transition-all cursor-pointer ${
                    isDark
                      ? 'bg-[#00c4de] hover:bg-[#38dbf1] text-black shadow-[#00c4de]/20'
                      : 'bg-[#007b8b] hover:bg-[#00606d] text-white shadow-[#007b8b]/20'
                  }`}
                >
                  <GooglePlayLogo size={24} weight="fill" className="shrink-0" />
                  <div className="text-left leading-none">
                    <p
                      className={`text-[10px] mb-1 ${
                        isDark ? 'text-black/75' : 'text-white/80'
                      }`}
                    >
                      {t('app_page.download_on')}
                    </p>
                    <p className="text-sm font-extrabold">{t('app_page.download_android')}</p>
                  </div>
                </a>
              </div>
            </div>

            {/* Right: Decorative 3D Android Phone Stage */}
            <div className="lg:col-span-5 flex justify-center py-4 pointer-events-none select-none">
              <div className="relative" style={{ perspective: '1300px' }}>
                {/* Ground reflection shadow */}
                <div
                  className={`absolute -bottom-6 left-1/2 -translate-x-1/2 w-60 h-10 rounded-full blur-2xl ${
                    isDark ? 'bg-[#00c4de]/30' : 'bg-[#007b8b]/25'
                  }`}
                />

                {/* 3D Tilted Android Device */}
                <div
                  className="relative w-[248px] sm:w-[272px] rounded-[2.4rem] p-[10px] bg-gradient-to-br from-[#353f47] via-[#1b2126] to-[#0c1013] border border-white/20"
                  style={{
                    transform: 'rotateY(-16deg) rotateX(6deg) rotateZ(2deg)',
                    transformStyle: 'preserve-3d',
                    boxShadow: isDark
                      ? '1px 1px 0 #262e35, 2px 2px 0 #21282e, 3px 3px 0 #1c2228, 4px 4px 0 #181d22, 5px 5px 0 #14181c, 6px 6px 0 #101417, 7px 7px 0 #0d1013, 8px 8px 0 #0a0c0e, 9px 9px 0 #07090b, 10px 10px 0 #050608, 28px 36px 64px -12px rgba(0, 0, 0, 0.92)'
                      : '1px 1px 0 #3f4a54, 2px 2px 0 #37414a, 3px 3px 0 #2f3840, 4px 4px 0 #283037, 5px 5px 0 #21282e, 6px 6px 0 #1b2126, 7px 7px 0 #161b1f, 8px 8px 0 #121619, 9px 9px 0 #0e1114, 10px 10px 0 #0a0c0f, 28px 36px 62px -14px rgba(15, 23, 42, 0.42)',
                  }}
                >
                  {/* Subtle metallic edge highlight */}
                  <div
                    className="absolute inset-0 rounded-[2.4rem] ring-1 ring-inset ring-white/20 pointer-events-none"
                    aria-hidden="true"
                  />

                  {/* Screen Bezel */}
                  <div className="relative rounded-[1.95rem] overflow-hidden bg-black aspect-[9/19.5]">
                    {/* Subtle Android punch-hole camera */}
                    <div className="absolute top-2.5 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-black ring-1 ring-white/15 z-20" />

                    <img
                      src="/images/marketing.png"
                      alt={t('app_page.phone_alt')}
                      className="w-full h-full object-cover object-top"
                      draggable={false}
                    />

                    {/* Soft glass sheen */}
                    <div
                      className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/[0.03] to-white/[0.12] pointer-events-none"
                      aria-hidden="true"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features: 2x2 Spacious Bento Grid */}
        <section className="space-y-5 text-left">
          <div className="flex items-end justify-between gap-4">
            <h2 className="text-xl sm:text-2xl font-extrabold text-gray-900 dark:text-white tracking-tight">
              {t('app_page.section_features_title')}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {keyFeatures.map((f) => (
              <div
                key={f.num}
                className={`rounded-2xl p-6 border flex items-start gap-4 transition-all ${
                  isDark
                    ? 'bg-[#071317] border-white/10 hover:border-[#00c4de]/40'
                    : 'bg-white border-[#E8E4E3] hover:border-[#007b8b]/40 shadow-xs hover:shadow-sm'
                }`}
              >
                <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 bg-teal-50 text-[#007b8b] dark:bg-[#007b8b]/20 dark:text-[#00c4de] border border-teal-200/70 dark:border-[#00c4de]/25">
                  {f.icon}
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="font-bold text-base text-gray-900 dark:text-white leading-snug mb-1">
                    {f.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                    {f.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Workflow: Connected Horizontal Timeline */}
        <section
          className={`rounded-2xl p-6 sm:p-8 border text-left transition-colors ${
            isDark
              ? 'bg-[#071317] border-white/10 shadow-lg shadow-black/40'
              : 'bg-white border-[#E8E4E3] shadow-xs'
          }`}
        >
          <h2 className="text-xl sm:text-2xl font-extrabold text-gray-900 dark:text-white tracking-tight mb-7">
            {t('app_page.section_steps_title')}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-5">
            {workflowSteps.map((s, idx) => (
              <div key={s.step} className="relative flex flex-col">
                {idx < workflowSteps.length - 1 && (
                  <div
                    className="hidden lg:block absolute top-5 left-12 -right-3 h-px bg-gray-200 dark:bg-white/15 pointer-events-none"
                    aria-hidden="true"
                  />
                )}
                <div
                  className={`w-10 h-10 rounded-full border-2 flex items-center justify-center font-mono text-xs font-extrabold mb-3.5 relative z-10 ${
                    isDark
                      ? 'bg-[#071317] border-[#00c4de] text-[#00c4de]'
                      : 'bg-white border-[#007b8b] text-[#007b8b]'
                  }`}
                >
                  {s.step}
                </div>
                <h3 className="font-bold text-sm sm:text-base text-gray-900 dark:text-white mb-1.5 leading-snug">
                  {s.title}
                </h3>
                <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                  {s.desc}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
