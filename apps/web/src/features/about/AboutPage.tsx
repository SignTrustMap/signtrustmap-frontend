import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useTheme } from '@/context/ThemeContext'
import { CheckCircle, Sparkle } from '@phosphor-icons/react'

interface Person {
  name: string
  roleKey: string
  isLead?: boolean
}

const SUPERVISORS: Person[] = [
  {
    name: 'ThS. Đặng Ngọc Minh Đức',
    roleKey: 'about_page.role_supervisor',
  },
  {
    name: 'ThS. Thân Thị Ngọc Vân',
    roleKey: 'about_page.role_co_supervisor',
  },
]

const TEAM_MEMBERS: Person[] = [
  {
    name: 'Phan Tài Đức',
    roleKey: 'about_page.role_lead',
    isLead: true,
  },
  {
    name: 'Nguyễn Phúc Khang',
    roleKey: 'about_page.role_member',
  },
  {
    name: 'Lương Minh Nhật',
    roleKey: 'about_page.role_member',
  },
  {
    name: 'Nguyễn Lê Quang Hưng',
    roleKey: 'about_page.role_member',
  },
  {
    name: 'Nguyễn Long Vũ',
    roleKey: 'about_page.role_member',
  },
]

function getShortInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/)
  if (parts.length === 0) return 'ST'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export default function AboutPage() {
  const { isDark } = useTheme()
  const { t } = useTranslation('common')

  useEffect(() => {
    const prevTitle = document.title
    document.title = t('about_page.page_title')
    return () => {
      document.title = prevTitle
    }
  }, [t])

  const cardSurface = isDark
    ? 'bg-[#071317]/95 backdrop-blur-md border-white/15 hover:border-[#00c4de]/45 shadow-xl shadow-black/40'
    : 'bg-white backdrop-blur-md border-[#E8E4E3] hover:border-[#007b8b]/45 shadow-md hover:shadow-lg'

  const sectionContainer = isDark
    ? 'bg-[#071317]/92 backdrop-blur-md border-white/12 shadow-xl shadow-black/40'
    : 'bg-white/95 backdrop-blur-md border-[#E8E4E3] shadow-md'

  return (
    <div
      className={`w-full min-h-[calc(100vh-80px)] transition-colors ${
        isDark ? 'text-gray-100' : 'text-gray-900'
      }`}
    >
      {/* ─── Header & Project Metadata ───────────────────────────── */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-6 text-center">
        <p
          className={`text-xs font-mono uppercase tracking-widest mb-3 ${
            isDark ? 'text-[#00c4de]' : 'text-[#007b8b] font-bold'
          }`}
        >
          // Graduation Project
        </p>

        <h1
          className={`text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight mb-6 ${
            isDark ? 'text-white' : 'text-gray-900'
          }`}
        >
          Sign
          <span
            className={`text-transparent bg-clip-text ${
              isDark
                ? 'bg-gradient-to-r from-[#00c4de] via-[#d3f7ff] to-[#007b8b]'
                : 'bg-gradient-to-r from-[#007b8b] to-[#00c4de]'
            }`}
          >
            Trust
          </span>
          Map
        </h1>

        <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 text-xs sm:text-sm">
          {[
            { label: t('about_page.meta_project_code'), value: 'FA26SE003' },
            { label: t('about_page.meta_group_code'), value: 'GFA26SE83' },
            { label: t('about_page.meta_semester'), value: 'Fall 2026' },
          ].map((meta) => (
            <span
              key={meta.label}
              className={`px-4 py-1.5 rounded-full border font-mono text-xs font-semibold shadow-sm ${
                isDark
                  ? 'bg-[#071317]/95 border-white/15 text-gray-200'
                  : 'bg-white border-[#E8E4E3] text-gray-700'
              }`}
            >
              <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>{meta.label}: </span>
              <span className={isDark ? 'text-[#00c4de]' : 'text-[#007b8b]'}>{meta.value}</span>
            </span>
          ))}
        </div>
      </section>

      {/* ─── Project Vision & Background ─────────────────────────── */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
          <div className={`p-6 sm:p-8 rounded-2xl border transition-all ${cardSurface}`}>
            <div className="flex items-center gap-3.5 mb-4">
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                  isDark ? 'bg-[#007b8b]/20 text-[#00c4de]' : 'bg-teal-100/70 text-[#007b8b]'
                }`}
              >
                <Sparkle size={22} weight="duotone" />
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white">
                {t('about_page.context_title')}
              </h2>
            </div>
            <p className="text-sm sm:text-base leading-relaxed text-justify text-gray-600 dark:text-gray-300">
              {t('about_page.context_desc')}
            </p>
          </div>

          <div className={`p-6 sm:p-8 rounded-2xl border transition-all ${cardSurface}`}>
            <div className="flex items-center gap-3.5 mb-4">
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                  isDark ? 'bg-[#007b8b]/20 text-[#00c4de]' : 'bg-teal-100/70 text-[#007b8b]'
                }`}
              >
                <CheckCircle size={22} weight="duotone" />
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white">
                {t('about_page.goal_title')}
              </h2>
            </div>
            <p className="text-sm sm:text-base leading-relaxed text-justify text-gray-600 dark:text-gray-300">
              {t('about_page.goal_desc')}
            </p>
          </div>
        </div>
      </section>

      {/* ─── Project Team ────────────────────────────────────────── */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-20">
        <div className={`rounded-3xl border p-6 sm:p-8 lg:p-10 space-y-8 ${sectionContainer}`}>
          <div className="text-center">
            <p
              className={`text-xs font-mono uppercase tracking-widest mb-2 ${
                isDark ? 'text-[#00c4de]' : 'text-[#007b8b] font-bold'
              }`}
            >
              {t('about_page.team_eyebrow')}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">
              {t('about_page.team_title')}
            </h2>
          </div>

          {/* Supervisors */}
          <div>
            <h3
              className={`text-xs font-mono font-bold uppercase tracking-wider mb-4 ${
                isDark ? 'text-[#00c4de]' : 'text-[#007b8b]'
              }`}
            >
              {t('about_page.supervisors_title')}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
              {SUPERVISORS.map((sup) => (
                <div
                  key={sup.name}
                  className={`p-5 rounded-2xl border flex items-center gap-4 transition-all ${
                    isDark
                      ? 'bg-white/[0.03] border-white/10 hover:border-[#00c4de]/40'
                      : 'bg-[#F8F7F7]/80 border-[#E8E4E3] hover:border-[#007b8b]/40'
                  }`}
                >
                  <div
                    className={`w-12 h-12 rounded-xl flex items-center justify-center font-mono font-extrabold text-sm shrink-0 ${
                      isDark
                        ? 'bg-[#007b8b]/25 text-[#00c4de] border border-[#00c4de]/30'
                        : 'bg-teal-50 text-[#007b8b] border border-teal-200'
                    }`}
                  >
                    GV
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white truncate">
                      {sup.name}
                    </h4>
                    <p className={`text-xs sm:text-sm font-medium mt-0.5 ${isDark ? 'text-[#00c4de]' : 'text-[#007b8b]'}`}>
                      {t(sup.roleKey)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Team Members */}
          <div className="pt-2 border-t border-gray-200/70 dark:border-white/10">
            <h3
              className={`text-xs font-mono font-bold uppercase tracking-wider mb-4 ${
                isDark ? 'text-[#00c4de]' : 'text-[#007b8b]'
              }`}
            >
              {t('about_page.members_title')}
            </h3>
            <div className="flex flex-wrap justify-center gap-4">
              {TEAM_MEMBERS.map((member) => (
                <div
                  key={member.name}
                  className={`w-full sm:w-[calc(50%-0.5rem)] lg:w-[calc(33.333%-0.667rem)] p-4 sm:p-5 rounded-2xl border flex items-center gap-3.5 transition-all ${
                    isDark
                      ? 'bg-white/[0.03] border-white/10 hover:border-[#00c4de]/40'
                      : 'bg-[#F8F7F7]/80 border-[#E8E4E3] hover:border-[#007b8b]/40'
                  }`}
                >
                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center font-mono font-bold text-xs shrink-0 ${
                      member.isLead
                        ? isDark
                          ? 'bg-[#00c4de] text-black'
                          : 'bg-[#007b8b] text-white'
                        : isDark
                          ? 'bg-white/5 text-gray-300 border border-white/10'
                          : 'bg-white text-gray-700 border border-gray-200'
                    }`}
                  >
                    {getShortInitials(member.name)}
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white truncate">
                      {member.name}
                    </h4>
                    <p
                      className={`text-xs font-semibold mt-0.5 ${
                        member.isLead
                          ? isDark
                            ? 'text-[#00c4de]'
                            : 'text-[#007b8b]'
                          : 'text-gray-500 dark:text-gray-400'
                      }`}
                    >
                      {t(member.roleKey)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
