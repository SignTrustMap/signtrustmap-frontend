import type { FormEvent } from 'react'
import { Lock, CircleNotch, WarningCircle } from '@phosphor-icons/react'
import { isValidPersonName } from '@shared/types'
import { useTranslation } from 'react-i18next'

interface ProfileInfoTabProps {
  isDark: boolean
  name: string
  nameError: string | null
  phone: string
  phoneError: string | null
  email: string
  isDirty: boolean
  isSaving: boolean
  onNameChange: (val: string) => void
  onNameError: (err: string | null) => void
  onPhoneChange: (val: string) => void
  onPhoneBlur: () => void
  onCancel: () => void
  onSubmit: (e: FormEvent) => void
}

/**
 * General profile info tab form for editing full name and phone number.
 */
export function ProfileInfoTab({
  isDark,
  name,
  nameError,
  phone,
  phoneError,
  email,
  isDirty,
  isSaving,
  onNameChange,
  onNameError,
  onPhoneChange,
  onPhoneBlur,
  onCancel,
  onSubmit,
}: ProfileInfoTabProps) {
  const { t } = useTranslation('common')

  const getFieldClass = (hasError: boolean) =>
    `w-full px-4 py-2.5 rounded-xl border text-sm font-medium transition-all outline-none ${
      hasError
        ? isDark
          ? 'bg-white/5 border-rose-500 text-white placeholder:text-gray-500 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
          : 'bg-white border-rose-500 text-gray-900 placeholder:text-gray-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 shadow-xs'
        : isDark
        ? 'bg-black/30 border-white/15 text-white placeholder:text-gray-500 focus:border-[#00c4de] focus:ring-1 focus:ring-[#00c4de]'
        : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-[#007b8b] focus:ring-1 focus:ring-[#007b8b]'
    }`

  return (
    <form onSubmit={onSubmit} className="p-6 sm:p-8 space-y-6">
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-bold text-gray-900 dark:text-gray-100 mb-1.5">
            {t('profile.label_fullname')} <span className="text-rose-500 font-bold ml-0.5">*</span>
          </label>
          <input
            type="text"
            required
            value={name}
            maxLength={100}
            onChange={(e) => {
              onNameChange(e.target.value)
              if (nameError) onNameError(null)
            }}
            onBlur={() => {
              const trimmed = name.trim()
              if (!trimmed) {
                onNameError(t('profile.name_required'))
              } else if (!isValidPersonName(trimmed)) {
                onNameError(t('profile.name_invalid'))
              }
            }}
            placeholder={t('profile.placeholder_fullname')}
            aria-invalid={!!nameError}
            className={getFieldClass(!!nameError)}
          />
          {nameError && (
            <p className="mt-1.5 text-[12px] text-rose-500 dark:text-rose-400 font-medium flex items-center gap-1.5 animate-in fade-in slide-in-from-top-0.5 duration-150">
              <WarningCircle size={14} weight="fill" className="shrink-0" />
              <span>{nameError}</span>
            </p>
          )}
        </div>

        <div>
          <label className="block text-sm font-bold text-gray-900 dark:text-gray-100 mb-1.5">
            {t('profile.label_phone')}
          </label>
          <input
            type="tel"
            inputMode="numeric"
            pattern="[0-9]*"
            value={phone}
            maxLength={15}
            onChange={(e) => onPhoneChange(e.target.value)}
            onBlur={onPhoneBlur}
            placeholder={t('profile.placeholder_phone')}
            aria-invalid={!!phoneError}
            className={getFieldClass(!!phoneError)}
          />
          {phoneError && (
            <p className="mt-1.5 text-[12px] text-rose-500 dark:text-rose-400 font-medium flex items-center gap-1.5 animate-in fade-in slide-in-from-top-0.5 duration-150">
              <WarningCircle size={14} weight="fill" className="shrink-0" />
              <span>{phoneError}</span>
            </p>
          )}
        </div>

        <div>
          <label className="block text-sm font-bold text-gray-900 dark:text-gray-100 mb-1.5">
            {t('profile.label_email')}
          </label>
          <div className="relative">
            <input
              type="email"
              disabled
              value={email}
              className={`w-full px-4 py-2.5 rounded-xl border text-sm font-medium cursor-not-allowed ${
                isDark
                  ? 'bg-white/5 border-white/10 text-gray-300'
                  : 'bg-gray-100 border-gray-200 text-gray-700'
              }`}
            />
            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5 text-xs font-semibold text-gray-500">
              <Lock size={14} />
              <span>{t('profile.email_locked')}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="pt-4 border-t border-gray-200 dark:border-white/10 flex items-center justify-end gap-3">
        <button
          type="button"
          disabled={!isDirty || isSaving}
          onClick={onCancel}
          className={`py-2.5 px-5 rounded-xl font-bold text-sm border transition-all ${
            !isDirty || isSaving
              ? 'opacity-40 cursor-not-allowed pointer-events-none border-gray-200 dark:border-white/10 text-gray-400'
              : isDark
              ? 'border-white/15 bg-white/5 hover:bg-white/10 text-gray-300 cursor-pointer'
              : 'border-gray-300 bg-white hover:bg-gray-100 text-gray-700 cursor-pointer'
          }`}
        >
          {t('profile.btn_cancel')}
        </button>

        <button
          type="submit"
          disabled={!isDirty || isSaving || !!phoneError}
          className={`py-2.5 px-6 rounded-xl font-bold text-sm shadow-sm transition-all flex items-center gap-2 ${
            !isDirty || isSaving || !!phoneError
              ? 'opacity-40 cursor-not-allowed pointer-events-none bg-gray-300 dark:bg-white/10 text-gray-500 dark:text-gray-400 border border-transparent shadow-none'
              : isDark
              ? 'bg-[#00c4de] hover:bg-[#38dbf1] text-black shadow-[#00c4de]/20 cursor-pointer'
              : 'bg-[#007b8b] hover:bg-[#00606d] text-white shadow-[#007b8b]/20 cursor-pointer'
          }`}
        >
          {isSaving ? (
            <>
              <CircleNotch size={16} className="animate-spin" />
              <span>{t('profile.saving')}</span>
            </>
          ) : (
            <span>{t('profile.btn_save')}</span>
          )}
        </button>
      </div>
    </form>
  )
}
