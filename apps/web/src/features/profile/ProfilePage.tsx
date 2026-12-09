import { useState, useEffect, useRef, type FormEvent, type ChangeEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  ShieldCheck,
  Coins,
  Eye,
  EyeSlash,
  Lock,
  CircleNotch,
  WarningCircle,
  Camera,
  Car,
} from '@phosphor-icons/react'
import { isValidVietnamPhone, normalizeVietnamPhone, isValidPersonName } from '@shared/types'
import { useAuth } from '@/context/AuthContext'
import { useTheme } from '@/context/ThemeContext'
import { useToast } from '@/context/ToastContext'
import { useTranslation } from 'react-i18next'
import { authService } from '@/api/services/auth.service'
import { Avatar, AvatarImage, AvatarFallback, getInitials, PageHeader } from '@shared/ui'

/**
 * Dedicated Account Profile view for SignTrustMap Community Portal.
 * Enables users to review contribution statistics, edit personal information
 * (fullName, phone via PATCH /api/v1/auth/me), update security credentials,
 * and view accessible workspace environments.
 */
export default function ProfilePage() {
  const { user, updateProfile, toggleAccountRole } = useAuth()
  const { isDark } = useTheme()
  const { t } = useTranslation('common')
  const toast = useToast()

  const [activeTab, setActiveTab] = useState<'info' | 'security' | 'roles'>('info')
  const [togglingRole, setTogglingRole] = useState<'surveyor' | 'reviewer' | null>(null)
  const [name, setName] = useState(user?.name || '')
  const [nameError, setNameError] = useState<string | null>(null)
  const [phone, setPhone] = useState(user?.phone || '')
  const [phoneError, setPhoneError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [currentPw, setCurrentPw] = useState('')
  const [newPw, setNewPw] = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [showCurrentPw, setShowCurrentPw] = useState(false)
  const [showNewPw, setShowNewPw] = useState(false)
  const [showConfirmPw, setShowConfirmPw] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [isAvatarDirty, setIsAvatarDirty] = useState(false)

  useEffect(() => {
    if (user) {
      setName(user.name || '')
      setPhone(user.phone || '')
    }
    setAvatarPreview(null)
    setAvatarFile(null)
    setIsAvatarDirty(false)
    setNameError(null)
    setPhoneError(null)
  }, [user])

  const handleAvatarFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const isImage =
      file.type.startsWith('image/') ||
      /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(file.name)
    if (!isImage) {
      toast.error(t('profile.avatar_type_error'))
      return
    }

    if (file.size > 20 * 1024 * 1024) {
      toast.error(t('profile.avatar_size_error'))
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = reader.result as string
      setAvatarPreview(dataUrl)
      setAvatarFile(file)
      setIsAvatarDirty(true)
    }
    reader.readAsDataURL(file)
  }

  const handleAvatarClick = () => {
    fileInputRef.current?.click()
  }

  const handlePhoneChange = (val: string) => {
    setPhone(val.replace(/\D/g, ''))
    if (phoneError) setPhoneError(null)
  }

  const handlePhoneBlur = () => {
    const trimmed = phone.trim()
    if (trimmed && !isValidVietnamPhone(trimmed)) {
      setPhoneError(t('profile.phone_invalid'))
    } else {
      setPhoneError(null)
    }
  }

  if (!user) {
    return null
  }

  const isDirty = Boolean(
    user && (
      name.trim() !== (user.name || '').trim() ||
      (phone.trim() || '') !== (user.phone || '').trim() ||
      isAvatarDirty
    )
  )

  const handleUpdateProfile = async (e: FormEvent) => {
    e.preventDefault()
    if (!isDirty || isSaving) return

    let hasError = false
    const cleanName = name.trim()
    if (!cleanName) {
      setNameError(t('profile.name_required'))
      hasError = true
    } else if (!isValidPersonName(cleanName)) {
      setNameError(t('profile.name_invalid'))
      hasError = true
    } else {
      setNameError(null)
    }

    const trimmedPhone = phone.trim()
    if (trimmedPhone && !isValidVietnamPhone(trimmedPhone)) {
      setPhoneError(t('profile.phone_invalid'))
      hasError = true
    } else {
      setPhoneError(null)
    }

    if (hasError) return

    setIsSaving(true)
    try {
      const normalizedPhone = trimmedPhone ? normalizeVietnamPhone(trimmedPhone) : undefined
      let uploadedAvatarUrl: string | undefined
      if (isAvatarDirty && avatarFile) {
        try {
          const uploadedProfile = await authService.uploadAvatar(avatarFile)
          uploadedAvatarUrl = uploadedProfile.avatarUrl || undefined
        } catch (uploadErr: any) {
          const status = uploadErr?.status ?? uploadErr?.response?.status
          // Fallback to localStorage cache if backend /auth/me/avatar is not deployed yet
          if (status !== 404 && status !== 405 && status !== 501) {
            throw uploadErr
          }
        }
      }
      const payload: Parameters<typeof updateProfile>[0] = {
        name: cleanName,
        phone: normalizedPhone,
      }
      if (uploadedAvatarUrl) {
        payload.avatar = uploadedAvatarUrl
      } else if (isAvatarDirty && avatarPreview) {
        payload.avatar = avatarPreview
      }
      await updateProfile(payload)
      setAvatarFile(null)
      setIsAvatarDirty(false)
      setPhoneError(null)
      toast.success(t('profile.save_success'))
    } catch (err: any) {
      toast.error(err?.message || t('profile.save_error'))
    } finally {
      setIsSaving(false)
    }
  }

  const handleCancel = () => {
    if (user) {
      setName(user.name || '')
      setPhone(user.phone || '')
    }
    setPhoneError(null)
    setAvatarPreview(null)
    setAvatarFile(null)
    setIsAvatarDirty(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleChangePassword = (e: FormEvent) => {
    e.preventDefault()
    if (!newPw || newPw.length < 8) {
      toast.error(t('profile.pw_too_short'))
      return
    }
    if (newPw !== confirmPw) {
      toast.error(t('profile.pw_mismatch'))
      return
    }
    updateProfile({ password: newPw })
    setCurrentPw('')
    setNewPw('')
    setConfirmPw('')
    toast.success(t('profile.pw_change_success'))
  }

  const getRoleBadge = (role: string) => {
    const r = (role || '').trim().toLowerCase()
    const bg = isDark
      ? 'bg-cyan-900/40 text-cyan-200 border-cyan-500/50'
      : 'bg-cyan-100 text-cyan-950 border-cyan-300'

    switch (r) {
      case 'admin':
        return { label: t('profile.roles.admin'), bg }
      case 'staff':
        return { label: t('profile.roles.staff'), bg }
      case 'reviewer':
        return { label: t('profile.roles.reviewer'), bg }
      case 'surveyor':
        return { label: t('profile.roles.surveyor'), bg }
      default:
        return { label: t('profile.roles.driver'), bg }
    }
  }

  const roleList = Array.from(
    new Set(
      (Array.isArray(user.roles) && user.roles.length > 0 ? user.roles : [user.role]).map((r) =>
        String(r || '').trim().toLowerCase()
      ).filter(Boolean)
    )
  )
  const roleBadges = roleList.map((r) => ({ key: r, ...getRoleBadge(r) }))

  return (
    <div
      className={`w-full min-h-[calc(100vh-80px)] py-8 sm:py-12 transition-colors ${
        isDark ? 'text-gray-100' : 'text-gray-900'
      }`}
    >
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 space-y-6">
        <PageHeader
          title={t('profile.modal_title')}
          bordered
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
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
                onClick={handleAvatarClick}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    handleAvatarClick()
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
                    handleAvatarClick()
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
                onChange={handleAvatarFileChange}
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

            {(() => {
              const normalizedUserRoles = (
                Array.isArray(user.roles) && user.roles.length > 0 ? user.roles : [user.role]
              ).map((r) => String(r).trim().toLowerCase())
              const hasCommunityRole = normalizedUserRoles.some(
                (r) => r !== 'staff' && r !== 'admin',
              )
              if (!hasCommunityRole) return null

              return (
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
              )
            })()}
          </div>

          <div
            className={`lg:col-span-8 rounded-2xl border overflow-hidden ${
              isDark
                ? 'bg-[#071317] border-white/10 shadow-lg shadow-black/40'
                : 'bg-white border-[#E8E4E3] shadow-xs'
            }`}
          >
            <div className="flex items-center border-b border-gray-200 dark:border-white/10 bg-gray-50/70 dark:bg-black/20 px-4 pt-2 gap-2 overflow-x-auto">
              <button
                type="button"
                onClick={() => setActiveTab('info')}
                className={`py-3 px-4 text-xs sm:text-sm font-bold border-b-2 transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === 'info'
                    ? isDark
                      ? 'border-[#00c4de] text-[#00c4de]'
                      : 'border-[#007b8b] text-[#007b8b]'
                    : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                <span>{t('profile.tab_general')}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('security')}
                className={`py-3 px-4 text-xs sm:text-sm font-bold border-b-2 transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === 'security'
                    ? isDark
                      ? 'border-[#00c4de] text-[#00c4de]'
                      : 'border-[#007b8b] text-[#007b8b]'
                    : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                <span>{t('profile.tab_security')}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('roles')}
                className={`py-3 px-4 text-xs sm:text-sm font-bold border-b-2 transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === 'roles'
                    ? isDark
                      ? 'border-[#00c4de] text-[#00c4de]'
                      : 'border-[#007b8b] text-[#007b8b]'
                    : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                <span>{t('profile.tab_roles')}</span>
              </button>
            </div>

            {activeTab === 'info' && (
              <form onSubmit={handleUpdateProfile} className="p-6 sm:p-8 space-y-6">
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
                        setName(e.target.value)
                        if (nameError) setNameError(null)
                      }}
                      onBlur={() => {
                        const trimmed = name.trim()
                        if (!trimmed) {
                          setNameError(t('profile.name_required'))
                        } else if (!isValidPersonName(trimmed)) {
                          setNameError(t('profile.name_invalid'))
                        }
                      }}
                      placeholder={t('profile.placeholder_fullname')}
                      aria-invalid={!!nameError}
                      className={`w-full px-4 py-2.5 rounded-xl border text-sm font-medium transition-all outline-none ${
                        nameError
                          ? isDark
                            ? 'bg-white/5 border-rose-500 text-white placeholder:text-gray-500 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                            : 'bg-white border-rose-500 text-gray-900 placeholder:text-gray-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 shadow-xs'
                          : isDark
                          ? 'bg-black/30 border-white/15 text-white placeholder:text-gray-500 focus:border-[#00c4de] focus:ring-1 focus:ring-[#00c4de]'
                          : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-[#007b8b] focus:ring-1 focus:ring-[#007b8b]'
                      }`}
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
                      onChange={(e) => handlePhoneChange(e.target.value)}
                      onBlur={handlePhoneBlur}
                      placeholder={t('profile.placeholder_phone')}
                      aria-invalid={!!phoneError}
                      className={`w-full px-4 py-2.5 rounded-xl border text-sm font-medium transition-all outline-none ${
                        phoneError
                          ? isDark
                            ? 'bg-white/5 border-rose-500 text-white placeholder:text-gray-500 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                            : 'bg-white border-rose-500 text-gray-900 placeholder:text-gray-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 shadow-xs'
                          : isDark
                          ? 'bg-black/30 border-white/15 text-white placeholder:text-gray-500 focus:border-[#00c4de] focus:ring-1 focus:ring-[#00c4de]'
                          : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-[#007b8b] focus:ring-1 focus:ring-[#007b8b]'
                      }`}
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
                        value={user.email}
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
                    onClick={handleCancel}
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
            )}

            {activeTab === 'security' && (
              <form onSubmit={handleChangePassword} className="p-6 sm:p-8 space-y-6">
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
                        onChange={(e) => setCurrentPw(e.target.value)}
                        placeholder={t('profile.placeholder_current_pw')}
                        className={`w-full px-4 py-2.5 pr-12 rounded-xl border text-sm font-medium transition-colors outline-none ${
                          isDark
                            ? 'bg-black/30 border-white/15 text-white focus:border-[#00c4de] focus:ring-1 focus:ring-[#00c4de]'
                            : 'bg-white border-gray-300 text-gray-900 focus:border-[#007b8b] focus:ring-1 focus:ring-[#007b8b]'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPw(!showCurrentPw)}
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
                        onChange={(e) => setNewPw(e.target.value)}
                        placeholder={t('profile.placeholder_new_pw')}
                        className={`w-full px-4 py-2.5 pr-12 rounded-xl border text-sm font-medium transition-colors outline-none ${
                          isDark
                            ? 'bg-black/30 border-white/15 text-white focus:border-[#00c4de] focus:ring-1 focus:ring-[#00c4de]'
                            : 'bg-white border-gray-300 text-gray-900 focus:border-[#007b8b] focus:ring-1 focus:ring-[#007b8b]'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPw(!showNewPw)}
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
                        onChange={(e) => setConfirmPw(e.target.value)}
                        placeholder={t('profile.placeholder_confirm_pw')}
                        className={`w-full px-4 py-2.5 pr-12 rounded-xl border text-sm font-medium transition-colors outline-none ${
                          isDark
                            ? 'bg-black/30 border-white/15 text-white focus:border-[#00c4de] focus:ring-1 focus:ring-[#00c4de]'
                            : 'bg-white border-gray-300 text-gray-900 focus:border-[#007b8b] focus:ring-1 focus:ring-[#007b8b]'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPw(!showConfirmPw)}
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
            )}

            {activeTab === 'roles' && (() => {
              const effectiveRoles = roleList.includes('driver')
                ? roleList
                : ['driver', ...roleList]

              const handleToggleRole = async (
                roleKey: 'surveyor' | 'reviewer',
                nextEnabled: boolean,
              ) => {
                if (togglingRole) return
                setTogglingRole(roleKey)
                try {
                  await toggleAccountRole(roleKey, nextEnabled)
                  toast.success(t('profile.role_updated'))
                } catch (err: any) {
                  toast.error(err?.message || t('profile.role_update_failed'))
                } finally {
                  setTogglingRole(null)
                }
              }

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
                              onClick={() =>
                                void handleToggleRole(
                                  item.key as 'surveyor' | 'reviewer',
                                  !item.isEnabled,
                                )
                              }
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
            })()}
          </div>
        </div>
      </div>
    </div>
  )
}

