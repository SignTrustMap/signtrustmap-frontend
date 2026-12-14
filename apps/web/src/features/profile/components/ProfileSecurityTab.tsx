import { Eye, EyeSlash } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'

interface ProfileSecurityTabProps {
  isDark: boolean
  currentPw: string
  newPw: string
  confirmPw: string
  showCurrentPw: boolean
  showNewPw: boolean
  showConfirmPw: boolean
  onCurrentPwChange: (v: string) => void
  onNewPwChange: (v: string) => void
  onConfirmPwChange: (v: string) => void
  onToggleShowCurrentPw: () => void
  onToggleShowNewPw: () => void
  onToggleShowConfirmPw: () => void
  onSubmit: (e: React.FormEvent) => void
}

/**
 * Security tab form allowing authenticated users to update their password.
 */
export function ProfileSecurityTab({
  isDark,
  currentPw,
  newPw,
  confirmPw,
  showCurrentPw,
  showNewPw,
  showConfirmPw,
  onCurrentPwChange,
  onNewPwChange,
  onConfirmPwChange,
  onToggleShowCurrentPw,
  onToggleShowNewPw,
  onToggleShowConfirmPw,
  onSubmit,
}: ProfileSecurityTabProps) {
  const { t } = useTranslation('common')

  const inputClass = `w-full px-4 py-2.5 pr-12 rounded-xl border text-sm font-medium transition-colors outline-none ${
    isDark
      ? 'bg-black/30 border-white/15 text-white focus:border-[#00c4de] focus:ring-1 focus:ring-[#00c4de]'
      : 'bg-white border-gray-300 text-gray-900 focus:border-[#007b8b] focus:ring-1 focus:ring-[#007b8b]'
  }`

  return (
    <form onSubmit={onSubmit} className="p-6 sm:p-8 space-y-6">
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-bold text-gray-900 dark:text-gray-100 mb-1.5">
            {t('profile.label_current_pw')} <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <input
              type={showCurrentPw ? 'text' : 'password'}
              required
              value={currentPw}
              onChange={(e) => onCurrentPwChange(e.target.value)}
              placeholder={t('profile.placeholder_current_pw')}
              className={inputClass}
            />
            <button
              type="button"
              onClick={onToggleShowCurrentPw}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 cursor-pointer"
            >
              {showCurrentPw ? <EyeSlash size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </div>

        <div>
          <label className="block text-sm font-bold text-gray-900 dark:text-gray-100 mb-1.5">
            {t('profile.label_new_pw')} <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <input
              type={showNewPw ? 'text' : 'password'}
              required
              value={newPw}
              onChange={(e) => onNewPwChange(e.target.value)}
              placeholder={t('profile.placeholder_new_pw')}
              className={inputClass}
            />
            <button
              type="button"
              onClick={onToggleShowNewPw}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 cursor-pointer"
            >
              {showNewPw ? <EyeSlash size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </div>

        <div>
          <label className="block text-sm font-bold text-gray-900 dark:text-gray-100 mb-1.5">
            {t('profile.label_confirm_pw')} <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <input
              type={showConfirmPw ? 'text' : 'password'}
              required
              value={confirmPw}
              onChange={(e) => onConfirmPwChange(e.target.value)}
              placeholder={t('profile.placeholder_confirm_pw')}
              className={inputClass}
            />
            <button
              type="button"
              onClick={onToggleShowConfirmPw}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 cursor-pointer"
            >
              {showConfirmPw ? <EyeSlash size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </div>
      </div>

      <div className="pt-4 border-t border-gray-200 dark:border-white/10 flex justify-end">
        <button
          type="submit"
          className={`py-2.5 px-6 rounded-xl font-bold text-sm shadow-sm transition-all cursor-pointer ${
            isDark
              ? 'bg-[#00c4de] hover:bg-[#38dbf1] text-black shadow-[#00c4de]/20'
              : 'bg-[#007b8b] hover:bg-[#00606d] text-white shadow-[#007b8b]/20'
          }`}
        >
          {t('profile.btn_change_pw')}
        </button>
      </div>
    </form>
  )
}
