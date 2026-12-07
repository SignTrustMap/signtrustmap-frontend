import { useState, useEffect, useRef, type FormEvent } from 'react'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import { useAuth } from './AuthContext'
import { useTheme } from '@/context/ThemeContext'
import { useToast } from '@/context/ToastContext'
import { useTranslation } from 'react-i18next'
import { LANG_STORAGE_KEY } from '@/i18n'
import { communityPortalUrl, env } from '@/config/env'
import { authService } from '@/api/services/auth.service'
import { mockOpsDemoAccounts, type DemoAccount } from '@/data/mockAccounts'
import {
  Eye,
  EyeSlash,
  CircleNotch,
  ArrowSquareOut,
  Sun,
  Moon,
  Globe,
  WarningCircle,
} from '@phosphor-icons/react'

/**
 * Authentication and Login view for the Operations Command Center.
 * Handles credential-based login for Staff and Admin roles with RBAC enforcement.
 */
export default function LoginPage() {
  const { login, isLoading, isAuthenticated } = useAuth()
  const { isDark, toggleTheme } = useTheme()
  const { t, i18n } = useTranslation('common')
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [isGoogleProcessing, setIsGoogleProcessing] = useState(false)

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/', { replace: true })
    }
  }, [isAuthenticated, navigate])

  // Handle Google OAuth callback redirect with ?token=...
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const token = params.get('token')
    if (!token) return

    let active = true
    setIsGoogleProcessing(true)
    localStorage.setItem('stm_access_token', token)

    authService
      .getMe()
      .then((profile) => {
        if (!active) return
        const upperRoles = (profile.roles || []).map((r: string) => r.toUpperCase())
        const primaryRole = upperRoles.includes('ADMIN')
          ? 'admin'
          : upperRoles.includes('STAFF')
            ? 'staff'
            : null

        if (!primaryRole) {
          localStorage.removeItem('stm_access_token')
          localStorage.removeItem('stm_ops_user')
          toast.error(
            t('login.forbidden_community_role', {
              role: upperRoles[0] || 'USER',
              defaultValue: 'Chỉ tài khoản Admin hoặc Staff mới được phép truy cập.',
            }),
          )
          navigate('/login', { replace: true })
          setIsGoogleProcessing(false)
          return
        }

        const displayName = profile.fullName || profile.email.split('@')[0]
        const parts = displayName.trim().split(/\s+/)
        const initials =
          parts.length >= 2
            ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
            : displayName.slice(0, 2).toUpperCase()

        const userObj = {
          id: profile.id,
          name: displayName,
          email: profile.email,
          phone: profile.phone || undefined,
          role: primaryRole,
          avatar: profile.avatarUrl || undefined,
          initials,
        }
        localStorage.setItem('stm_ops_user', JSON.stringify(userObj))
        toast.success(t('login.success', { defaultValue: 'Đăng nhập thành công' }))
        window.location.replace('/')
      })
      .catch((err) => {
        if (!active) return
        localStorage.removeItem('stm_access_token')
        localStorage.removeItem('stm_ops_user')
        toast.error(err?.message || 'Google authentication failed')
        navigate('/login', { replace: true })
        setIsGoogleProcessing(false)
      })

    return () => {
      active = false
    }
  }, [location.search, navigate, t, toast])

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [emailError, setEmailError] = useState<string | null>(null)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [showPw, setShowPw] = useState(false)
  const [isRevealed, setIsRevealed] = useState(false)
  const ctrlPressTimesRef = useRef<number[]>([])

  // Easter egg: Press Ctrl 5 times within 2.5 seconds to toggle visibility of secret demo account cells
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Control') {
        if (e.repeat) return
        const now = Date.now()
        // Keep presses within the last 2500ms
        const recentPresses = ctrlPressTimesRef.current.filter((t) => now - t < 2500)
        recentPresses.push(now)
        ctrlPressTimesRef.current = recentPresses

        if (recentPresses.length >= 5) {
          setIsRevealed((prev) => !prev)
          ctrlPressTimesRef.current = []
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const currentLang = i18n.language.startsWith('en') ? 'en' : 'vi'

  function toggleLang() {
    const nextLang = currentLang === 'vi' ? 'en' : 'vi'
    i18n.changeLanguage(nextLang)
    localStorage.setItem(LANG_STORAGE_KEY, nextLang)
  }

  function handleGoogleLogin() {
    const baseUrl = (env.apiBaseUrl || '').replace(/\/$/, '')
    window.location.href = `${baseUrl}/api/v1/auth/google?redirect=${encodeURIComponent(window.location.origin)}`
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    let hasError = false
    const cleanEmail = email.trim()

    if (!cleanEmail) {
      setEmailError(t('login.email_required'))
      hasError = true
    } else {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      if (!emailRegex.test(cleanEmail)) {
        setEmailError(t('login.email_invalid'))
        hasError = true
      } else {
        setEmailError(null)
      }
    }

    if (!password) {
      setPasswordError(t('login.password_required'))
      hasError = true
    } else {
      setPasswordError(null)
    }

    if (hasError) return

    try {
      await login(cleanEmail, password)
      navigate('/', { replace: true })
    } catch (err) {
      let msg = t('login.err_login_failed')
      if (
        err instanceof Error &&
        (err.message === 'FORBIDDEN_ACCESS' || err.message.startsWith('FORBIDDEN_COMMUNITY_ROLE:'))
      ) {
        msg = t('login.forbidden_desc')
      } else if (err instanceof Error && err.message === 'INVALID_CREDENTIALS') {
        msg = t('login.err_invalid_credentials')
      } else if (err instanceof Error && err.message) {
        msg = err.message
      }
      toast.error(msg)
    }
  }

  const unauthorizedAccounts = mockOpsDemoAccounts.filter((a) => !a.isOpsAuthorized)
  const authorizedAccounts = mockOpsDemoAccounts.filter((a) => a.isOpsAuthorized)

  function handleSecretFill(acc: DemoAccount) {
    setEmail(acc.email)
    setPassword(acc.password)
    setEmailError(null)
    setPasswordError(null)
  }

  return (
    <div
      className={`relative min-h-screen w-full flex flex-col justify-between font-sans transition-colors duration-300 ${isDark ? 'bg-[#030708] text-white' : 'bg-[#F8F7F7] text-gray-900'
        }`}
    >
      <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
        <div
          className="absolute bottom-0 left-1/2 -translate-x-1/2 pointer-events-none"
          style={{
            aspectRatio: '1376 / 768',
            width: 'max(100vw, calc(100vh * (1376 / 768)))',
            height: 'max(100vh, calc(100vw * (768 / 1376)))',
          }}
        >
          <img
            src="/images/hero-wireframe.jpg"
            alt="3D Wireframe Terrain Mesh"
            className={`w-full h-full object-cover object-bottom transition-all duration-500 ${isDark
                ? 'opacity-45 brightness-[0.75] contrast-[1.2] mix-blend-screen'
                : 'opacity-35 mix-blend-multiply filter invert hue-rotate-180 brightness-95 contrast-125'
              }`}
          />
        </div>

        <div
          className={`absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] blur-[140px] pointer-events-none ${isDark
              ? 'bg-gradient-to-b from-[#00c4de]/25 via-[#007b8b]/15 to-transparent'
              : 'bg-gradient-to-b from-[#007b8b]/15 via-[#00c4de]/8 to-transparent'
            }`}
        />

        <div
          className={`absolute top-[45%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-[900px] h-[550px] rounded-full blur-[130px] pointer-events-none ${isDark ? 'bg-[#007b8b]/12' : 'bg-white/80'
            }`}
        />

        <div
          className="absolute inset-0 opacity-[0.08]"
          style={{
            backgroundImage:
              'radial-gradient(circle, #00c4de 1px, transparent 1px), linear-gradient(to right, #00c4de 1px, transparent 1px), linear-gradient(to bottom, #00c4de 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />
      </div>

      <div
        className={`fixed left-0 top-1/2 -translate-y-1/2 z-30 hidden md:flex flex-col border-y border-r transition-all duration-300 ${isRevealed
            ? 'border-amber-500/50 bg-black/40 backdrop-blur-sm shadow-[0_0_20px_rgba(245,158,11,0.25)]'
            : 'border-transparent hover:border-amber-500/20'
          }`}
        title="403 Test Grid Cells (Ctrl x5 to toggle)"
      >
        {unauthorizedAccounts.map((acc) => (
          <button
            key={acc.id}
            type="button"
            onClick={() => handleSecretFill(acc)}
            className={`group relative w-12 h-12 border transition-all duration-200 flex items-center justify-center cursor-pointer select-none ${isRevealed
                ? 'border-amber-500/30 bg-amber-500/10 hover:border-amber-400 hover:bg-amber-500/25 hover:shadow-[inset_0_0_16px_rgba(245,158,11,0.35)]'
                : 'border-transparent hover:border-amber-400/60 dark:hover:border-amber-400/50 hover:bg-amber-400/10 hover:shadow-[inset_0_0_16px_rgba(245,158,11,0.25)]'
              }`}
            aria-label={`${acc.label} (403 Test)`}
          >
            <span
              className={`text-xl select-none transition-all duration-200 pointer-events-none ${isRevealed
                  ? 'opacity-100 scale-100 group-hover:scale-110'
                  : 'opacity-0 group-hover:opacity-100 group-hover:scale-110'
                }`}
            >
              {acc.icon}
            </span>

            <div className="absolute left-14 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 -translate-x-1 group-hover:translate-x-0 transition-all duration-150 pointer-events-none z-40 whitespace-nowrap">
              <span className="text-[11px] font-mono font-bold tracking-wide text-amber-700 dark:text-amber-300 bg-white/95 dark:bg-[#1a0f02]/95 px-2.5 py-1 rounded-md shadow-lg border border-amber-500/30 dark:border-amber-400/40 backdrop-blur-md flex items-center gap-1.5">
                <span>{acc.icon}</span>
                <span>403 • {acc.label}</span>
              </span>
            </div>
          </button>
        ))}
      </div>

      <div
        className={`fixed right-0 top-1/2 -translate-y-1/2 z-30 hidden md:flex flex-col border-y border-l transition-all duration-300 ${isRevealed
            ? 'border-[#00c4de]/50 bg-black/40 backdrop-blur-sm shadow-[0_0_20px_rgba(0,196,222,0.25)]'
            : 'border-transparent hover:border-[#00c4de]/20'
          }`}
        title="Ops Authorized Grid Cells (Ctrl x5 to toggle)"
      >
        {authorizedAccounts.map((acc) => (
          <button
            key={acc.id}
            type="button"
            onClick={() => handleSecretFill(acc)}
            className={`group relative w-12 h-12 border transition-all duration-200 flex items-center justify-center cursor-pointer select-none ${isRevealed
                ? 'border-[#00c4de]/30 bg-[#00c4de]/10 hover:border-[#00c4de] hover:bg-[#00c4de]/25 hover:shadow-[inset_0_0_16px_rgba(0,196,222,0.35)]'
                : 'border-transparent hover:border-[#007b8b]/60 dark:hover:border-[#00c4de]/60 hover:bg-[#00c4de]/10 hover:shadow-[inset_0_0_16px_rgba(0,196,222,0.25)]'
              }`}
            aria-label={`${acc.label} (${acc.role.toUpperCase()})`}
          >
            <span
              className={`text-xl select-none transition-all duration-200 pointer-events-none ${isRevealed
                  ? 'opacity-100 scale-100 group-hover:scale-110'
                  : 'opacity-0 group-hover:opacity-100 group-hover:scale-110'
                }`}
            >
              {acc.icon}
            </span>

            <div className="absolute right-14 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 translate-x-1 group-hover:translate-x-0 transition-all duration-150 pointer-events-none z-40 whitespace-nowrap">
              <span className="text-[11px] font-mono font-bold tracking-wide text-[#007b8b] dark:text-[#00c4de] bg-white/95 dark:bg-[#06161b]/95 px-2.5 py-1 rounded-md shadow-lg border border-[#007b8b]/30 dark:border-[#00c4de]/40 backdrop-blur-md flex items-center gap-1.5">
                <span>{acc.icon}</span>
                <span>{acc.label} • {acc.role.toUpperCase()}</span>
              </span>
            </div>
          </button>
        ))}
      </div>

      <header
        className={`fixed top-0 left-0 right-0 z-50 w-full px-6 sm:px-12 py-4 sm:py-5 flex items-center justify-between border-b backdrop-blur-xl transition-all shadow-sm ${isDark
            ? 'bg-[#030708]/90 border-white/10'
            : 'bg-white/90 border-[#E8E4E3]'
          }`}
      >
        <a
          href="/"
          className="flex items-center gap-3 font-sans font-bold text-xl group"
        >
          <img
            src="/brand/brand_logo_nobg.svg"
            alt="SignTrustMap Logo"
            className="w-8 h-8 object-contain group-hover:scale-105 transition-transform"
          />
          <div className="flex items-center gap-2">
            <span
              className={`tracking-tight text-xl font-bold font-sans ${isDark ? 'text-white' : 'text-gray-900'
                }`}
            >
              Sign<span className="text-[#00c4de]">Trust</span>Map
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider ${isDark
                  ? 'bg-[#00c4de]/15 text-[#00c4de] border border-[#00c4de]/30'
                  : 'bg-[#007b8b]/15 text-[#007b8b] border border-[#007b8b]/25'
                }`}
            >
              {t('nav.ops_portal')}
            </span>
          </div>
        </a>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={(e) => toggleTheme(e)}
            className={`w-9 h-9 flex items-center justify-center rounded-full transition-all cursor-pointer active:scale-95 border ${isDark
                ? 'bg-white/10 border-white/15 text-amber-400 hover:bg-white/15 shadow-xs'
                : 'bg-white border-[#E8E4E3] text-[#007b8b] hover:bg-gray-50 shadow-xs'
              }`}
            title={isDark ? t('common.switch_theme_light') : t('common.switch_theme_dark')}
            aria-label={t('common.aria_theme')}
          >
            {isDark ? (
              <Sun size={18} weight="bold" />
            ) : (
              <Moon size={18} weight="bold" />
            )}
          </button>

          <button
            type="button"
            onClick={toggleLang}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border transition-all text-xs font-bold font-mono cursor-pointer active:scale-95 shadow-xs ${isDark
                ? 'bg-white/10 border-white/15 text-white hover:bg-white/15'
                : 'bg-white border-[#E8E4E3] text-gray-800 hover:bg-gray-50'
              }`}
            title={t('common.switch_lang')}
            aria-label={t('common.aria_lang')}
          >
            <Globe size={14} weight="bold" className="text-[#00c4de]" />
            <span>{currentLang.toUpperCase()}</span>
          </button>

          <div className="w-[1px] h-4 bg-gray-500/30 hidden sm:block" />

          <a
            href={communityPortalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-1.5 rounded-full border transition-all shadow-xs ${isDark
                ? 'bg-[#00c4de]/10 border-[#00c4de]/30 text-[#00c4de] hover:bg-[#00c4de]/20'
                : 'bg-white border-gray-200 text-gray-700 hover:text-[#007b8b]'
              }`}
          >
            <span>{t('nav.community_portal')}</span>
            <ArrowSquareOut size={13} />
          </a>
        </div>
      </header>

      <div className="h-16 sm:h-18 shrink-0 pointer-events-none" aria-hidden="true" />

      <main className="relative z-20 flex-1 flex items-center justify-center px-4 py-8 w-full">
        <div className="relative w-full max-w-7xl flex flex-col items-center justify-center">

          <div
            className={`w-full max-w-md rounded-3xl p-6 sm:p-8 border shadow-2xl text-left transition-all ${
              isDark
                ? 'glass-panel border-white/15 bg-[#061417]/95 backdrop-blur-2xl'
                : 'bg-white border-[#E8E4E3] shadow-gray-200/80'
            }`}
          >
            <div className="flex flex-col items-center text-center mb-6">
              <a href="/" className="inline-block mb-3 hover:scale-105 transition-transform">
                <img
                  src="/brand/brand_logo_nobg.svg"
                  alt="SignTrustMap Logo"
                  className="w-12 h-12 object-contain"
                />
              </a>
              <h1
                className={`text-2xl sm:text-3xl font-extrabold tracking-tight font-sans flex flex-col items-center gap-1 ${
                  isDark ? 'text-white' : 'text-gray-900'
                }`}
              >
                <span>{t('login.title')}</span>
                <span>
                  Sign<span className={isDark ? 'text-[#00c4de]' : 'text-[#007b8b]'}>Trust</span>Map
                </span>
              </h1>
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div>
                <label
                  htmlFor="ops-email"
                  className={`text-xs font-bold uppercase tracking-wide font-mono mb-1.5 block ${
                    isDark ? 'text-gray-300' : 'text-gray-700'
                  }`}
                >
                  {t('login.email')}
                </label>

                <input
                  id="ops-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value)
                    if (emailError) setEmailError(null)
                  }}
                  placeholder="staff@signtrustmap.site"
                  aria-invalid={!!emailError}
                  aria-describedby={emailError ? 'ops-email-error' : undefined}
                  className={`w-full px-4 py-3 rounded-xl border text-sm transition-all outline-none ${
                    emailError
                      ? isDark
                        ? 'bg-white/5 border-rose-500 text-white placeholder:text-gray-500 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                        : 'bg-white border-rose-500 text-gray-900 placeholder:text-gray-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 shadow-xs'
                      : isDark
                        ? 'bg-white/5 border-white/10 text-white placeholder:text-gray-500 focus:border-[#00c4de] focus:ring-1 focus:ring-[#00c4de]'
                        : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-[#007b8b] focus:ring-2 focus:ring-[#007b8b]/20 shadow-xs'
                  }`}
                />
                {emailError && (
                  <p
                    id="ops-email-error"
                    className="mt-1.5 text-[12px] text-rose-500 dark:text-rose-400 font-medium flex items-center gap-1.5 animate-in fade-in slide-in-from-top-0.5 duration-150"
                  >
                    <WarningCircle size={14} weight="fill" className="shrink-0" />
                    <span>{emailError}</span>
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="ops-password"
                    className={`text-xs font-bold uppercase tracking-wide font-mono ${
                      isDark ? 'text-gray-300' : 'text-gray-700'
                    }`}
                  >
                    {t('login.password')}
                  </label>
                  <Link
                    to="/forgot-password"
                    className={`text-xs font-bold hover:underline ${
                      isDark ? 'text-[#00c4de]' : 'text-[#007b8b]'
                    }`}
                  >
                    {t('login.forgot_password')}
                  </Link>
                </div>
                <div className="relative">
                  <input
                    id="ops-password"
                    type={showPw ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value)
                      if (passwordError) setPasswordError(null)
                    }}
                    placeholder="••••••••"
                    aria-invalid={!!passwordError}
                    aria-describedby={passwordError ? 'ops-password-error' : undefined}
                    className={`w-full px-4 py-3 pr-12 rounded-xl border text-sm transition-all outline-none ${
                      passwordError
                        ? isDark
                          ? 'bg-white/5 border-rose-500 text-white placeholder:text-gray-500 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                          : 'bg-white border-rose-500 text-gray-900 placeholder:text-gray-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 shadow-xs'
                        : isDark
                          ? 'bg-white/5 border-white/10 text-white placeholder:text-gray-500 focus:border-[#00c4de] focus:ring-1 focus:ring-[#00c4de]'
                          : 'bg-white border-gray-300 text-gray-900 placeholder:text-gray-400 focus:border-[#007b8b] focus:ring-2 focus:ring-[#007b8b]/20 shadow-xs'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw(!showPw)}
                    aria-label={showPw ? t('login.aria_hide_pw') : t('login.aria_show_pw')}
                    className={`absolute right-3.5 top-1/2 -translate-y-1/2 transition-colors cursor-pointer ${
                      isDark ? 'text-gray-400 hover:text-white' : 'text-gray-400 hover:text-gray-700'
                    }`}
                  >
                    {showPw ? <EyeSlash size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {passwordError && (
                  <p
                    id="ops-password-error"
                    className="mt-1.5 text-[12px] text-rose-500 dark:text-rose-400 font-medium flex items-center gap-1.5 animate-in fade-in slide-in-from-top-0.5 duration-150"
                  >
                    <WarningCircle size={14} weight="fill" className="shrink-0" />
                    <span>{passwordError}</span>
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className={`w-full py-3.5 px-4 rounded-full font-bold text-sm tracking-wide transition-all shadow-md active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  isDark
                    ? 'bg-[#00c4de] hover:bg-[#38dbf1] text-black shadow-[#00c4de]/25'
                    : 'bg-[#007b8b] hover:bg-[#00606d] text-white shadow-[#007b8b]/20'
                }`}
              >
                {isLoading ? (
                  <>
                    <CircleNotch size={18} className="animate-spin" />
                    <span>{t('login.submitting')}</span>
                  </>
                ) : (
                  <span>{t('login.submit')}</span>
                )}
              </button>

              <div className="relative my-4">
                <div className="absolute inset-0 flex items-center">
                  <div
                    className={`w-full border-t ${
                      isDark ? 'border-white/10' : 'border-gray-200'
                    }`}
                  />
                </div>
                <div className="relative flex justify-center text-xs">
                  <span
                    className={`px-4 text-[11px] font-mono font-bold uppercase tracking-widest ${
                      isDark
                        ? 'bg-[#061417] text-gray-300'
                        : 'bg-white text-gray-600'
                    }`}
                  >
                    {t('login.or')}
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={isLoading || isGoogleProcessing}
                onClick={handleGoogleLogin}
                className={`w-full flex items-center justify-center gap-3 py-3 px-4 rounded-full border text-sm font-semibold transition-all shadow-xs active:scale-[0.98] cursor-pointer disabled:opacity-50 ${
                  isDark
                    ? 'border-white/15 bg-white/5 hover:bg-white/10 text-white'
                    : 'border-gray-300 bg-white hover:bg-gray-50 text-gray-800 shadow-gray-200/50'
                }`}
              >
                <img
                  src="/brand/google-g.png"
                  alt="Google"
                  className="w-5 h-5 object-contain"
                />
                <span>{t('login.google_login')}</span>
              </button>
            </form>
          </div>

          <div className="md:hidden flex items-center justify-between w-full max-w-md px-3 mt-3">
            <div className="flex gap-2">
              {unauthorizedAccounts.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => handleSecretFill(acc)}
                  className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-all ${isRevealed
                      ? 'border-amber-500/40 bg-amber-500/15 opacity-100'
                      : 'border-transparent active:border-amber-500/40 active:bg-amber-500/10 opacity-10 hover:opacity-100'
                    }`}
                  title={`${acc.label} (403)`}
                >
                  <span className="text-xs">{acc.icon}</span>
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              {authorizedAccounts.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => handleSecretFill(acc)}
                  className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-all ${isRevealed
                      ? 'border-[#00c4de]/40 bg-[#00c4de]/15 opacity-100'
                      : 'border-transparent active:border-[#00c4de]/40 active:bg-[#00c4de]/10 opacity-10 hover:opacity-100'
                    }`}
                  title={`${acc.label} (Ops)`}
                >
                  <span className="text-xs">{acc.icon}</span>
                </button>
              ))}
            </div>
          </div>

        </div>
      </main>

      <footer
        className={`relative z-10 w-full px-6 py-5 text-center text-xs transition-colors ${isDark ? 'text-gray-500 border-t border-white/5' : 'text-gray-500'
          }`}
      >
        <p>
          {t('login.footer', { year: new Date().getFullYear() })}
        </p>
      </footer>
    </div>
  )
}
