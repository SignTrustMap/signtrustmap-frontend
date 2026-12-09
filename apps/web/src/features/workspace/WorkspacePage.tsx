import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  MapTrifold,
  Camera,
  ImageBroken,
  ClockCounterClockwise,
  Trophy,
  BookOpen,
  Plus,
  Compass,
  ChartLineUp,
} from '@phosphor-icons/react'
import { useTheme } from '@/context/ThemeContext'
import { useAuth } from '@/context/AuthContext'
import { PageHeader } from '@/components/common/PageHeader'

interface WorkspaceCardItem {
  to: string
  label: string
  icon: React.ReactNode
  accentClass: string
}

function WorkspaceSection({
  title,
  cards,
  columnsClass,
  isDark,
}: {
  title: string
  cards: WorkspaceCardItem[]
  columnsClass: string
  isDark: boolean
}) {
  return (
    <section className="space-y-3.5">
      <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
        {title}
      </h3>
      <div className={`grid grid-cols-1 ${columnsClass} gap-4`}>
        {cards.map((card) => (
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
              <h4 className="text-sm font-bold text-gray-900 dark:text-white group-hover:text-[#007b8b] dark:group-hover:text-[#00c4de] transition-colors">
                {card.label}
              </h4>
            </div>
          </Link>
        ))}
      </div>
    </section>
  )
}

export default function WorkspacePage() {
  const { t } = useTranslation('common')
  const { isDark } = useTheme()
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()

  const roleList = Array.from(
    new Set(
      (Array.isArray(user?.roles) && user.roles.length > 0 ? user.roles : [user?.role])
        .map((r) => String(r || '').trim().toLowerCase())
        .filter(Boolean),
    ),
  )

  const hasSurveyor = roleList.includes('surveyor')
  const hasReviewer = roleList.includes('reviewer')
  const hasBothRoles = hasSurveyor && hasReviewer

  const requestedTab = searchParams.get('tab')
  const activeTab: 'survey' | 'review' = hasBothRoles
    ? requestedTab === 'review'
      ? 'review'
      : 'survey'
    : hasSurveyor
      ? 'survey'
      : 'review'

  const handleTabChange = (tab: 'survey' | 'review') => {
    setSearchParams({ tab }, { replace: true })
  }

  const surveyFeatureCards: WorkspaceCardItem[] = [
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

  const surveyUtilityCards: WorkspaceCardItem[] = [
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

  const reviewFeatureCards: WorkspaceCardItem[] = [
    {
      to: '/review/bounty',
      label: t('reviewer.workspace.bounty_tasks'),
      icon: <Compass size={22} weight="duotone" />,
      accentClass: 'bg-[#007b8b]/12 text-[#007b8b] dark:bg-[#00c4de]/15 dark:text-[#00c4de]',
    },
    {
      to: '/review/history',
      label: t('reviewer.workspace.review_history'),
      icon: <ClockCounterClockwise size={22} weight="duotone" />,
      accentClass: 'bg-sky-500/12 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400',
    },
  ]

  const reviewUtilityCards: WorkspaceCardItem[] = [
    {
      to: '/wallet?tab=missions',
      label: t('reviewer.workspace.missions'),
      icon: <Trophy size={22} weight="duotone" />,
      accentClass: 'bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400',
    },
    {
      to: '/review/stats',
      label: t('reviewer.workspace.my_stats'),
      icon: <ChartLineUp size={22} weight="duotone" />,
      accentClass: 'bg-amber-500/12 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400',
    },
  ]

  const cardContainerClass = `rounded-3xl border p-6 sm:p-8 space-y-6 backdrop-blur-md shadow-sm ${
    isDark ? 'bg-[#071317]/90 border-white/10' : 'bg-white/90 border-[#E8E4E3]'
  }`

  return (
    <div className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col gap-6 text-left transition-colors">
      <PageHeader title={t('nav.workspace')} />

      {hasBothRoles && (
        <div
          className={`inline-flex items-center p-1.5 rounded-full border self-start ${
            isDark
              ? 'bg-[#071317] border-white/10'
              : 'bg-gray-100/80 border-gray-200/80'
          }`}
        >
          <button
            type="button"
            onClick={() => handleTabChange('survey')}
            className={`px-5 py-2 rounded-full text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'survey'
                ? isDark
                  ? 'bg-white/10 text-white shadow-xs'
                  : 'bg-white text-gray-900 shadow-xs'
                : isDark
                  ? 'text-gray-400 hover:text-white'
                  : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            {t('workspace.zone_survey')}
          </button>
          <button
            type="button"
            onClick={() => handleTabChange('review')}
            className={`px-5 py-2 rounded-full text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'review'
                ? isDark
                  ? 'bg-white/10 text-white shadow-xs'
                  : 'bg-white text-gray-900 shadow-xs'
                : isDark
                  ? 'text-gray-400 hover:text-white'
                  : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            {t('workspace.zone_review')}
          </button>
        </div>
      )}

      {activeTab === 'survey' && hasSurveyor && (
        <div className={cardContainerClass}>
          <div className="flex items-center justify-between gap-3 border-b border-gray-200 dark:border-white/10 pb-4">
            <h2 className="text-base sm:text-lg font-extrabold text-gray-900 dark:text-white">
              {t('workspace.zone_survey')}
            </h2>
            <Link
              to="/survey/upload"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#007b8b] hover:bg-[#00606d] dark:bg-[#00c4de] dark:hover:bg-[#38dbf1] text-white dark:text-black shadow-sm transition-colors shrink-0"
            >
              <Plus size={15} weight="bold" />
              <span>{t('survey.btn_add_photo')}</span>
            </Link>
          </div>

          <WorkspaceSection
            title={t('survey.workspace.section_features')}
            cards={surveyFeatureCards}
            columnsClass="sm:grid-cols-3"
            isDark={isDark}
          />

          <WorkspaceSection
            title={t('survey.workspace.section_utilities')}
            cards={surveyUtilityCards}
            columnsClass="sm:grid-cols-3"
            isDark={isDark}
          />
        </div>
      )}

      {activeTab === 'review' && hasReviewer && (
        <div className={cardContainerClass}>
          <div className="flex items-center justify-between border-b border-gray-200 dark:border-white/10 pb-4">
            <h2 className="text-base sm:text-lg font-extrabold text-gray-900 dark:text-white">
              {t('workspace.zone_review')}
            </h2>
          </div>

          <WorkspaceSection
            title={t('reviewer.workspace.section_features')}
            cards={reviewFeatureCards}
            columnsClass="sm:grid-cols-2"
            isDark={isDark}
          />

          <WorkspaceSection
            title={t('reviewer.workspace.section_utilities')}
            cards={reviewUtilityCards}
            columnsClass="sm:grid-cols-2"
            isDark={isDark}
          />
        </div>
      )}
    </div>
  )
}
