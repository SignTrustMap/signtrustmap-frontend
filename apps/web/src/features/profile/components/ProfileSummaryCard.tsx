import type { RefObject } from 'react'
import { Link } from 'react-router-dom'
import { Camera, Coins, ShieldCheck } from '@phosphor-icons/react'
import { Avatar, AvatarImage, AvatarFallback, getInitials } from '@shared/ui'
import { useTranslation } from 'react-i18next'

interface RoleBadgeItem {
  key: string
  label: string
  bg: string
}

interface ProfileSummaryCardProps {
  isDark: boolean
  user: {
    name: string
    avatar?: string
    role: string
    roles?: string[]
    credits?: number
    trustScore?: number
  }
  avatarPreview: string | null
  roleBadges: RoleBadgeItem[]
  fileInputRef: RefObject<HTMLInputElement | null>
  onAvatarClick: () => void
  onAvatarFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void
}

/**
 * Left-hand profile summary card showing user avatar, role badges, credits, and trust score.
 */
export function ProfileSummaryCard({
  isDark,
  user,
  avatarPreview,
  roleBadges,
  fileInputRef,
  onAvatarClick,
  onAvatarFileChange,
}: ProfileSummaryCardProps) {
  const { t } = useTranslation('common')

  const normalizedUserRoles = (
    Array.isArray(user.roles) && user.roles.length > 0 ? user.roles : [user.role]
  ).map((r) => String(r).trim().toLowerCase())
  const hasCommunityRole = normalizedUserRoles.some((r) => r !== 'staff' && r !== 'admin')

  return (
    <div
      className={`lg:col-span-4 rounded-2xl border p-6 space-y-6 ${
        isDark
          ? 'bg-[#071317] border-white/10 shadow-lg shadow-black/40'
          : 'bg-white border-[#E8E4E3] shadow-xs'
      }`}
    >
      <div className="flex flex-col items-center text-center space-y-3">
        <div
          className="relative group cursor-pointer shrink-0"
          onClick={onAvatarClick}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              onAvatarClick()
            }
          }}
        >
          <Avatar size="2xl" className="border-4 border-[#00c4de] shadow-md">
            <AvatarImage src={avatarPreview || user.avatar} alt={user.name} />
            <AvatarFallback>{getInitials(user.name)}</AvatarFallback>
          </Avatar>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onAvatarClick()
            }}
            className={`absolute bottom-0 right-0 p-2 rounded-full border-2 shadow-md transition-colors cursor-pointer ${
              isDark
                ? 'bg-[#00c4de] hover:bg-[#38dbf1] text-black border-[#071317]'
                : 'bg-[#007b8b] hover:bg-[#00606d] text-white border-white'
            }`}
            title={t('profile.change_avatar')}
            aria-label={t('profile.change_avatar')}
          >
            <Camera size={16} weight="bold" />
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={onAvatarFileChange}
        />

        <div className="space-y-1.5 w-full">
          <h2 className="text-xl font-extrabold text-gray-900 dark:text-white break-words">
            {user.name}
          </h2>
          <div className="pt-1 flex flex-wrap items-center justify-center gap-1.5">
            {roleBadges.map((badge) => (
              <span
                key={badge.key}
                className={`inline-flex items-center py-1 px-3.5 rounded-full border text-xs font-bold ${badge.bg}`}
              >
                {badge.label}
              </span>
            ))}
          </div>
        </div>
      </div>

      {hasCommunityRole && (
        <div className="pt-4 border-t border-gray-200 dark:border-white/10 space-y-3 text-sm">
          <div className="flex items-center justify-between text-xs">
            <span className="text-gray-600 dark:text-gray-400 flex items-center gap-1.5 font-medium">
              <Coins size={14} className="text-amber-500" />
              <span>{t('profile.credits_balance')}</span>
            </span>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-amber-600 dark:text-amber-400 text-sm">
                {user.credits || 0}
              </span>
              <Link
                to="/wallet"
                className="text-[11px] font-bold text-[#007b8b] dark:text-[#00c4de] hover:underline"
              >
                {t('profile.link_wallet')}
              </Link>
            </div>
          </div>

          {user.trustScore !== undefined && (
            <div className="flex items-center justify-between text-xs pt-2 border-t border-gray-100 dark:border-white/5">
              <span className="text-gray-600 dark:text-gray-400 flex items-center gap-1.5 font-medium">
                <ShieldCheck size={14} className="text-emerald-500" />
                <span>{t('profile.trust_score')}</span>
              </span>
              <span className="font-bold text-emerald-700 dark:text-emerald-400">
                {user.trustScore}%
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
