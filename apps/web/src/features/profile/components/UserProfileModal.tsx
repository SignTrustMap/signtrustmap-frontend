import { useState, useRef, useEffect, type FormEvent, type ChangeEvent } from 'react'
import { X, User, Envelope, ShieldCheck, Coins, Key, SignOut, Phone, CircleNotch, WarningCircle, Camera } from '@phosphor-icons/react'
import { isValidVietnamPhone, normalizeVietnamPhone, isValidPersonName } from '@shared/types'
import { useAuth } from '@/context/AuthContext'
import { useTheme } from '@/context/ThemeContext'
import { useToast } from '@/context/ToastContext'
import { useTranslation } from 'react-i18next'
import { Avatar, AvatarImage, AvatarFallback, getInitials } from '@shared/ui'

interface UserProfileModalProps {
  isOpen: boolean
  onClose: () => void
}

export default function UserProfileModal({ isOpen, onClose }: UserProfileModalProps) {
  const { user, updateProfile, logout } = useAuth()
  const { isDark } = useTheme()
  const { t } = useTranslation('common')
  const toast = useToast()

  const [name, setName] = useState(user?.name || '')
  const [nameError, setNameError] = useState<string | null>(null)
  const [phone, setPhone] = useState(user?.phone || '')
  const [phoneError, setPhoneError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [currentPw, setCurrentPw] = useState('')
  const [newPw, setNewPw] = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [activeTab, setActiveTab] = useState<'info' | 'security'>('info')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)
  const [isAvatarDirty, setIsAvatarDirty] = useState(false)

  useEffect(() => {
    if (user) {
      setName(user.name || '')
      setPhone(user.phone || '')
    }
    setAvatarPreview(null)
    setIsAvatarDirty(false)
    setNameError(null)
    setPhoneError(null)
  }, [user, isOpen])

  const handleAvatarFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      toast.error(t('profile.avatar_type_error', { defaultValue: 'Vui lòng chọn file hình ảnh hợp lệ (PNG, JPG, WebP...)' }))
      return
    }

    if (file.size > 20 * 1024 * 1024) {
      toast.error(t('profile.avatar_size_error', { defaultValue: 'Kích thước ảnh không được vượt quá 20MB' }))
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = reader.result as string
      setAvatarPreview(dataUrl)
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

  if (!isOpen || !user) return null

  const handleUpdateProfile = async (e: FormEvent) => {
    e.preventDefault()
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

    if (!isDirty || isSaving || hasError) return

    setIsSaving(true)
    try {
      const normalizedPhone = trimmedPhone ? normalizeVietnamPhone(trimmedPhone) : undefined
      const payload: Parameters<typeof updateProfile>[0] = {
        name: cleanName,
        phone: normalizedPhone,
      }
      if (isAvatarDirty && avatarPreview) {
        payload.avatar = avatarPreview
      }
      await updateProfile(payload)
      setIsAvatarDirty(false)
      setPhoneError(null)
      toast.success(t('profile.save_success'))
    } catch (err: any) {
      toast.error(err?.message || t('profile.save_error'))
    } finally {
      setIsSaving(false)
    }
  }

  const isDirty = Boolean(
    user && (
      name.trim() !== (user.name || '').trim() ||
      (phone.trim() || '') !== (user.phone || '').trim() ||
      isAvatarDirty
    )
  )

  const handleCancel = () => {
    setName(user.name || '')
    setPhone(user.phone || '')
    setPhoneError(null)
    setAvatarPreview(null)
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
    switch (r) {
      case 'admin':
        return { label: t('profile.roles.admin'), bg: 'bg-purple-500/15 text-purple-400 border-purple-500/30' }
      case 'staff':
        return { label: t('profile.roles.staff'), bg: 'bg-blue-500/15 text-blue-400 border-blue-500/30' }
      case 'reviewer':
        return { label: t('profile.roles.reviewer'), bg: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' }
      case 'surveyor':
        return { label: t('profile.roles.surveyor'), bg: 'bg-amber-500/15 text-amber-400 border-amber-500/30' }
      default:
        return { label: t('profile.roles.driver'), bg: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30' }
    }
  }

  const roleBadge = getRoleBadge(user.role)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
      <div
        className={`relative w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden transition-all ${
          isDark
            ? 'bg-[#061417]/95 border-white/10 text-white shadow-black/80'
            : 'bg-white/95 border-gray-200 text-gray-900 shadow-gray-400/40'
        }`}
      >
        {/* Header */}
        <div className={`flex items-center justify-between px-6 py-4 border-b ${isDark ? 'border-white/10' : 'border-gray-100'}`}>
          <div className="flex items-center gap-2">
            <span className="text-xl">{user.icon || '👤'}</span>
            <div>
              <h2 className="text-base font-bold">{t('profile.modal_title')}</h2>
              <p className="text-xs text-gray-400">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              isDark ? 'hover:bg-white/10 text-gray-400 hover:text-white' : 'hover:bg-gray-100 text-gray-500 hover:text-gray-900'
            }`}
          >
            <X size={18} />
          </button>
        </div>

        {/* User Summary Card */}
        <div className={`p-6 border-b ${isDark ? 'border-white/10 bg-white/[0.02]' : 'border-gray-100 bg-gray-50/50'}`}>
          <div className="flex items-center gap-4">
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
              <Avatar size="lg" className="border-2 border-[#00c4de]">
                <AvatarImage src={avatarPreview || user.avatar} alt={user.name} />
                <AvatarFallback>{getInitials(user.name)}</AvatarFallback>
              </Avatar>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  handleAvatarClick()
                }}
                className={`absolute -bottom-1 -right-1 p-1 rounded-full border shadow-sm transition-colors cursor-pointer ${
                  isDark
                    ? "bg-[#00c4de] hover:bg-[#38dbf1] text-black border-[#061417]"
                    : "bg-[#007b8b] hover:bg-[#00606d] text-white border-white"
                }`}
                title={t("profile.change_avatar", { defaultValue: "Đổi ảnh đại diện" })}
                aria-label={t("profile.change_avatar", { defaultValue: "Đổi ảnh đại diện" })}
              >
                <Camera size={12} weight="bold" />
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleAvatarFileChange}
            />

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <h3 className="font-bold text-base truncate">{user.name}</h3>
                <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${roleBadge.bg}`}>
                  {roleBadge.label}
                </span>
              </div>
              <p className="text-xs text-gray-400 truncate">{user.email}</p>
            </div>
          </div>

          {/* Stats Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-4">
            <div className={`p-2.5 rounded-xl border ${isDark ? 'bg-white/5 border-white/10' : 'bg-white border-gray-200'}`}>
              <span className="text-[10px] uppercase font-mono text-gray-400 block mb-0.5 flex items-center gap-1">
                <Coins size={12} className="text-amber-400" />
                {t('profile.credits_balance')}
              </span>
              <span className="text-sm font-bold text-amber-400">{user.credits || 0}</span>
            </div>

            <div className={`p-2.5 rounded-xl border ${isDark ? 'bg-white/5 border-white/10' : 'bg-white border-gray-200'}`}>
              <span className="text-[10px] uppercase font-mono text-gray-400 block mb-0.5 flex items-center gap-1">
                <ShieldCheck size={12} className="text-emerald-400" />
                {t('profile.trust_score')}
              </span>
              <span className="text-sm font-bold text-emerald-400">{user.trustScore || 100}%</span>
            </div>

            <div className={`p-2.5 rounded-xl border col-span-2 sm:col-span-1 ${isDark ? 'bg-white/5 border-white/10' : 'bg-white border-gray-200'}`}>
              <span className="text-[10px] uppercase font-mono text-gray-400 block mb-0.5">
                {t('profile.joined_date')}
              </span>
              <span className="text-xs font-semibold">{user.joinDate || '2026'}</span>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className={`flex border-b text-xs font-semibold px-6 ${isDark ? 'border-white/10' : 'border-gray-200'}`}>
          <button
            type="button"
            onClick={() => setActiveTab('info')}
            className={`py-3 px-3 border-b-2 transition-colors cursor-pointer ${
              activeTab === 'info'
                ? isDark
                  ? 'border-[#00c4de] text-[#00c4de]'
                  : 'border-[#007b8b] text-[#007b8b]'
                : 'border-transparent text-gray-400 hover:text-gray-200'
            }`}
          >
            {t('profile.tab_general')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('security')}
            className={`py-3 px-3 border-b-2 transition-colors cursor-pointer ${
              activeTab === 'security'
                ? isDark
                  ? 'border-[#00c4de] text-[#00c4de]'
                  : 'border-[#007b8b] text-[#007b8b]'
                : 'border-transparent text-gray-400 hover:text-gray-200'
            }`}
          >
            {t('profile.tab_security')}
          </button>
        </div>

        {/* Tab Contents */}
        <div className="p-6">
          {activeTab === 'info' ? (
            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1">
                  {t('profile.label_fullname')} <span className="text-rose-500 font-bold ml-0.5">*</span>
                </label>
                <div className="relative">
                  <User size={16} className={`absolute left-3.5 top-1/2 -translate-y-1/2 ${nameError ? 'text-rose-500' : 'text-gray-400'}`} />
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={name}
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
                    aria-invalid={!!nameError}
                    className={`w-full pl-10 pr-3.5 py-2.5 text-xs rounded-xl border outline-none transition-all ${
                      nameError
                        ? isDark
                          ? 'bg-white/5 border-rose-500 text-white placeholder:text-gray-500 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                          : 'bg-white border-rose-500 text-gray-900 placeholder:text-gray-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 shadow-xs'
                        : isDark
                        ? 'bg-white/5 border-white/10 focus:border-[#00c4de] text-white'
                        : 'bg-white border-gray-300 focus:border-[#007b8b] text-gray-900'
                    }`}
                  />
                </div>
                {nameError && (
                  <p className="text-[11px] text-rose-500 dark:text-rose-400 mt-1 flex items-center gap-1 font-medium">
                    <WarningCircle size={12} weight="fill" className="shrink-0" />
                    <span>{nameError}</span>
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1">
                  {t('profile.label_phone')}
                </label>
                <div className="relative">
                  <Phone size={16} className={`absolute left-3.5 top-1/2 -translate-y-1/2 ${phoneError ? 'text-rose-500' : 'text-gray-400'}`} />
                  <input
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={15}
                    value={phone}
                    onChange={(e) => handlePhoneChange(e.target.value)}
                    onBlur={handlePhoneBlur}
                    placeholder={t('profile.placeholder_phone')}
                    aria-invalid={!!phoneError}
                    className={`w-full pl-10 pr-3.5 py-2.5 text-xs rounded-xl border outline-none transition-all ${
                      phoneError
                        ? isDark
                          ? 'bg-white/5 border-rose-500 text-white placeholder:text-gray-500 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                          : 'bg-white border-rose-500 text-gray-900 placeholder:text-gray-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 shadow-xs'
                        : isDark
                        ? 'bg-white/5 border-white/10 focus:border-[#00c4de] text-white'
                        : 'bg-white border-gray-300 focus:border-[#007b8b] text-gray-900'
                    }`}
                  />
                </div>
                {phoneError ? (
                  <p className="text-[11px] text-rose-500 dark:text-rose-400 mt-1 flex items-center gap-1 font-medium">
                    <WarningCircle size={12} weight="fill" className="shrink-0" />
                    <span>{phoneError}</span>
                  </p>
                ) : (
                  <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1">
                    {t('profile.phone_helper')}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1">
                  {t('profile.label_email')}
                </label>
                <div className="relative">
                  <Envelope size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="email"
                    value={user.email}
                    disabled
                    className={`w-full pl-10 pr-3.5 py-2.5 text-xs rounded-xl border opacity-60 cursor-not-allowed ${
                      isDark ? 'bg-white/5 border-white/10 text-gray-400' : 'bg-gray-100 border-gray-200 text-gray-500'
                    }`}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={!isDirty || isSaving}
                  onClick={handleCancel}
                  className={`px-4 py-2 text-xs font-bold rounded-xl border transition-all ${
                    !isDirty || isSaving
                      ? 'opacity-40 cursor-not-allowed pointer-events-none border-gray-200 dark:border-white/10 text-gray-400'
                      : isDark
                      ? 'border-white/15 bg-white/5 hover:bg-white/10 text-gray-300 cursor-pointer'
                      : 'border-gray-300 bg-white hover:bg-gray-100 text-gray-700 cursor-pointer'
                  }`}
                >
                  {t('profile.btn_cancel', { defaultValue: 'Hủy thay đổi' })}
                </button>

                <button
                  type="submit"
                  disabled={!isDirty || isSaving || !!phoneError}
                  className={`px-4 py-2 text-xs font-bold rounded-xl transition-all shadow-md flex items-center gap-1.5 ${
                    !isDirty || isSaving || !!phoneError
                      ? 'opacity-40 cursor-not-allowed pointer-events-none bg-gray-300 dark:bg-white/10 text-gray-500 dark:text-gray-400'
                      : isDark
                      ? 'bg-[#00c4de] hover:bg-[#38dbf1] text-black cursor-pointer active:scale-95'
                      : 'bg-[#007b8b] hover:bg-[#00606d] text-white cursor-pointer active:scale-95'
                  }`}
                >
                  {isSaving ? (
                    <>
                      <CircleNotch size={14} className="animate-spin" />
                      <span>{t('profile.saving')}</span>
                    </>
                  ) : (
                    <span>{t('profile.btn_save')}</span>
                  )}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleChangePassword} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1">
                  {t('profile.label_current_pw')}
                </label>
                <div className="relative">
                  <Key size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="password"
                    value={currentPw}
                    onChange={(e) => setCurrentPw(e.target.value)}
                    placeholder={t('profile.placeholder_current_pw')}
                    className={`w-full pl-10 pr-3.5 py-2 text-xs rounded-xl border outline-none transition-colors ${
                      isDark
                        ? 'bg-white/5 border-white/10 focus:border-[#00c4de] text-white'
                        : 'bg-white border-gray-300 focus:border-[#007b8b] text-gray-900'
                    }`}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1">
                  {t('profile.label_new_pw')}
                </label>
                <div className="relative">
                  <Key size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="password"
                    value={newPw}
                    onChange={(e) => setNewPw(e.target.value)}
                    placeholder={t('profile.placeholder_new_pw')}
                    className={`w-full pl-10 pr-3.5 py-2 text-xs rounded-xl border outline-none transition-colors ${
                      isDark
                        ? 'bg-white/5 border-white/10 focus:border-[#00c4de] text-white'
                        : 'bg-white border-gray-300 focus:border-[#007b8b] text-gray-900'
                    }`}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1">
                  {t('profile.label_confirm_pw')}
                </label>
                <div className="relative">
                  <Key size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="password"
                    value={confirmPw}
                    onChange={(e) => setConfirmPw(e.target.value)}
                    placeholder={t('profile.placeholder_confirm_pw')}
                    className={`w-full pl-10 pr-3.5 py-2 text-xs rounded-xl border outline-none transition-colors ${
                      isDark
                        ? 'bg-white/5 border-white/10 focus:border-[#00c4de] text-white'
                        : 'bg-white border-gray-300 focus:border-[#007b8b] text-gray-900'
                    }`}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="submit"
                  className={`px-4 py-2 text-xs font-bold rounded-xl transition-all shadow-md active:scale-95 cursor-pointer ${
                    isDark
                      ? 'bg-[#00c4de] hover:bg-[#38dbf1] text-black'
                      : 'bg-[#007b8b] hover:bg-[#00606d] text-white'
                  }`}
                >
                  {t('profile.btn_change_pw')}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Footer with Sign Out */}
        <div className={`px-6 py-3.5 border-t flex items-center justify-between ${isDark ? 'border-white/10 bg-white/[0.02]' : 'border-gray-100 bg-gray-50/50'}`}>
          <button
            type="button"
            onClick={() => {
              onClose()
              logout('/')
            }}
            className="text-xs font-semibold text-red-400 hover:text-red-300 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <SignOut size={16} />
            <span>{t('profile.btn_logout')}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
              isDark ? 'bg-white/5 hover:bg-white/10 border-white/15 text-gray-300' : 'bg-gray-100 hover:bg-gray-200 border-gray-200 text-gray-700'
            }`}
          >
            {t('common.close')}
          </button>
        </div>
      </div>
    </div>
  )
}
