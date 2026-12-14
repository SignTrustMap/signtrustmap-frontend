import { Camera, Car, CircleNotch, ShieldCheck } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'

interface ProfileRolesTabProps {
  isDark: boolean
  roleList: string[]
  togglingRole: 'surveyor' | 'reviewer' | null
  onToggleRole: (roleKey: 'surveyor' | 'reviewer', nextEnabled: boolean) => void
}

/**
 * Community roles tab allowing users to enable or disable surveyor and reviewer roles.
 */
export function ProfileRolesTab({
  isDark,
  roleList,
  togglingRole,
  onToggleRole,
}: ProfileRolesTabProps) {
  const { t } = useTranslation('common')
  const effectiveRoles = roleList.includes('driver') ? roleList : ['driver', ...roleList]

  const roleItems = [
    {
      key: 'driver' as const,
      title: t('profile.roles.driver'),
      icon: <Car size={20} weight="duotone" className="text-[#007b8b] dark:text-[#00c4de]" />,
      isEnabled: true,
      toggleable: false,
    },
    {
      key: 'surveyor' as const,
      title: t('profile.roles.surveyor'),
      icon: <Camera size={20} weight="duotone" className="text-[#007b8b] dark:text-[#00c4de]" />,
      isEnabled: effectiveRoles.includes('surveyor'),
      toggleable: true,
    },
    {
      key: 'reviewer' as const,
      title: t('profile.roles.reviewer'),
      icon: <ShieldCheck size={20} weight="duotone" className="text-[#007b8b] dark:text-[#00c4de]" />,
      isEnabled: effectiveRoles.includes('reviewer'),
      toggleable: true,
    },
  ]

  return (
    <div className="p-6 sm:p-8">
      <div className="divide-y divide-gray-200 dark:divide-white/10 rounded-2xl border border-gray-200 dark:border-white/10 overflow-hidden">
        {roleItems.map((item) => {
          const isBusy = togglingRole === item.key
          return (
            <div
              key={item.key}
              className={`px-4 sm:px-5 py-4 flex items-center justify-between gap-4 ${
                isDark ? 'bg-white/[0.02]' : 'bg-white'
              }`}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    isDark ? 'bg-[#00c4de]/10' : 'bg-[#007b8b]/10'
                  }`}
                >
                  {item.icon}
                </div>
                <div className="text-sm font-bold text-gray-900 dark:text-white truncate">
                  {item.title}
                </div>
              </div>

              {item.toggleable ? (
                <button
                  type="button"
                  disabled={Boolean(togglingRole)}
                  onClick={() => onToggleRole(item.key as 'surveyor' | 'reviewer', !item.isEnabled)}
                  className={`px-4 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer disabled:opacity-50 min-w-16 flex items-center justify-center ${
                    item.isEnabled
                      ? isDark
                        ? 'bg-[#00c4de]/15 border-[#00c4de]/60 text-[#00c4de] hover:bg-[#00c4de]/25'
                        : 'bg-teal-50 border-[#007b8b] text-[#007b8b] hover:bg-teal-100'
                      : isDark
                        ? 'bg-white/5 border-white/15 text-gray-400 hover:text-white'
                        : 'bg-gray-50 border-gray-300 text-gray-500 hover:text-gray-800'
                  }`}
                >
                  {isBusy ? (
                    <CircleNotch size={14} className="animate-spin" />
                  ) : item.isEnabled ? (
                    t('profile.role_on')
                  ) : (
                    t('profile.role_off')
                  )}
                </button>
              ) : (
                <span
                  className={`px-4 py-1.5 rounded-full text-xs font-bold border min-w-16 text-center ${
                    isDark
                      ? 'bg-[#00c4de]/15 border-[#00c4de]/60 text-[#00c4de]'
                      : 'bg-teal-50 border-[#007b8b] text-[#007b8b]'
                  }`}
                >
                  {t('profile.role_on')}
                </span>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
