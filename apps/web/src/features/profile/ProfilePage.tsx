import { useState, useEffect, useRef, type FormEvent, type ChangeEvent } from 'react'
import { isValidVietnamPhone, normalizeVietnamPhone, isValidPersonName } from '@shared/types'
import { useAuth } from '@/context/AuthContext'
import { useTheme } from '@/context/ThemeContext'
import { useToast } from '@/context/ToastContext'
import { useTranslation } from 'react-i18next'
import { authService } from '@/api/services/auth.service'
import { PageHeader } from '@shared/ui'
import { ProfileSummaryCard } from './components/ProfileSummaryCard'
import { ProfileInfoTab } from './components/ProfileInfoTab'
import { ProfileSecurityTab } from './components/ProfileSecurityTab'
import { ProfileRolesTab } from './components/ProfileRolesTab'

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
          <ProfileSummaryCard
            isDark={isDark}
            user={user}
            avatarPreview={avatarPreview}
            roleBadges={roleBadges}
            fileInputRef={fileInputRef}
            onAvatarClick={handleAvatarClick}
            onAvatarFileChange={handleAvatarFileChange}
          />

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
              <ProfileInfoTab
                isDark={isDark}
                name={name}
                nameError={nameError}
                phone={phone}
                phoneError={phoneError}
                email={user.email}
                isDirty={isDirty}
                isSaving={isSaving}
                onNameChange={setName}
                onNameError={setNameError}
                onPhoneChange={handlePhoneChange}
                onPhoneBlur={handlePhoneBlur}
                onCancel={handleCancel}
                onSubmit={handleUpdateProfile}
              />
            )}

            {activeTab === 'security' && (
              <ProfileSecurityTab
                isDark={isDark}
                currentPw={currentPw}
                newPw={newPw}
                confirmPw={confirmPw}
                showCurrentPw={showCurrentPw}
                showNewPw={showNewPw}
                showConfirmPw={showConfirmPw}
                onCurrentPwChange={setCurrentPw}
                onNewPwChange={setNewPw}
                onConfirmPwChange={setConfirmPw}
                onToggleShowCurrentPw={() => setShowCurrentPw((v) => !v)}
                onToggleShowNewPw={() => setShowNewPw((v) => !v)}
                onToggleShowConfirmPw={() => setShowConfirmPw((v) => !v)}
                onSubmit={handleChangePassword}
              />
            )}

            {activeTab === 'roles' && (
              <ProfileRolesTab
                isDark={isDark}
                roleList={roleList}
                togglingRole={togglingRole}
                onToggleRole={async (roleKey, nextEnabled) => {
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
                }}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

