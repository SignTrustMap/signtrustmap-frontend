import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  MapTrifold,
  Camera,
  ImageBroken,
  ClockCounterClockwise,
  Trophy,
  BookOpen,
  Plus,
} from '@phosphor-icons/react'
import { useTheme } from '@/context/ThemeContext'
import { PageHeader } from '@/components/common/PageHeader'

export default function SurveyWorkspacePage() {
  const { t } = useTranslation('common')
  const { isDark } = useTheme()

  const featureCards = [
    {
      to: '/survey/revalidation',
      label: t('nav.survey_revalidation'),
      icon: <MapTrifold size={22} weight="duotone" />,
      accentClass: 'bg-[#007b8b]/12 text-[#007b8b] dark:bg-[#00c4de]/15 dark:text-[#00c4de]',
    },
    {
      to: '/survey/recaptures',
      label: t('nav.survey_recaptures'),
      icon: <Camera size={22} weight="duotone" />,
      accentClass: 'bg-amber-500/12 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400',
    },
    {
      to: '/survey/returned',
      label: t('nav.survey_returned'),
      icon: <ImageBroken size={22} weight="duotone" />,
      accentClass: 'bg-rose-500/12 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400',
    },
  ]

  const utilityCards = [
    {
      to: '/survey/history',
      label: t('nav.survey_history'),
      icon: <ClockCounterClockwise size={22} weight="duotone" />,
      accentClass: 'bg-sky-500/12 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400',
    },
    {
      to: '/wallet?tab=missions',
      label: t('survey.workspace.missions'),
      icon: <Trophy size={22} weight="duotone" />,
      accentClass: 'bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400',
    },
    {
      to: '/catalog',
      label: t('survey.workspace.catalog'),
      icon: <BookOpen size={22} weight="duotone" />,
      accentClass: 'bg-purple-500/12 text-purple-600 dark:bg-purple-500/15 dark:text-purple-400',
    },
  ]

  return (
    <div className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col gap-6 text-left transition-colors">
      <PageHeader
        title={t('nav.survey_workspace')}
        actions={
          <Link
            to="/survey"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#007b8b] hover:bg-[#00606d] dark:bg-[#00c4de] dark:hover:bg-[#38dbf1] text-white dark:text-black shadow-sm transition-colors shrink-0"
          >
            <Plus size={15} weight="bold" />
            <span>{t('survey.btn_add_photo')}</span>
          </Link>
        }
      />

      <div
        className={`rounded-3xl border p-6 sm:p-8 space-y-8 backdrop-blur-md shadow-sm ${
          isDark ? 'bg-[#071317]/90 border-white/10' : 'bg-white/90 border-[#E8E4E3]'
        }`}
      >
        {/* Section 1: Tính năng */}
        <section className="space-y-3.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            {t('survey.workspace.section_features')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {featureCards.map((card) => (
              <Link
                key={card.to}
                to={card.to}
                className={`p-5 rounded-2xl border flex items-center gap-4 transition-all group ${
                  isDark
                    ? 'bg-white/[0.03] border-white/10 hover:border-[#00c4de]/50 hover:bg-white/[0.06]'
                    : 'bg-gray-50/70 border-gray-200 hover:border-[#007b8b]/40 hover:bg-white hover:shadow-md'
                }`}
              >
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${card.accentClass}`}>
                  {card.icon}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-bold text-gray-900 dark:text-white group-hover:text-[#007b8b] dark:group-hover:text-[#00c4de] transition-colors">
                    {card.label}
                  </h3>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Section 2: Nhiệm vụ và tiện ích */}
        <section className="space-y-3.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            {t('survey.workspace.section_utilities')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {utilityCards.map((card) => (
              <Link
                key={card.to}
                to={card.to}
                className={`p-5 rounded-2xl border flex items-center gap-4 transition-all group ${
                  isDark
                    ? 'bg-white/[0.03] border-white/10 hover:border-[#00c4de]/50 hover:bg-white/[0.06]'
                    : 'bg-gray-50/70 border-gray-200 hover:border-[#007b8b]/40 hover:bg-white hover:shadow-md'
                }`}
              >
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${card.accentClass}`}>
                  {card.icon}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-bold text-gray-900 dark:text-white group-hover:text-[#007b8b] dark:group-hover:text-[#00c4de] transition-colors">
                    {card.label}
                  </h3>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
