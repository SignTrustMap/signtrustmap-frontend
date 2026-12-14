import { useState, useEffect, useRef, type FormEvent } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { Eye, EyeSlash, CircleNotch, WarningCircle } from '@phosphor-icons/react'
import { useTheme } from '@/context/ThemeContext'
import { AuthTerrainBackground } from './components/AuthTerrainBackground'
import { DemoAccountSidebars } from './components/DemoAccountSidebars'
import { GoogleAuthDividerButton } from './components/GoogleAuthDividerButton'
import { MobileDemoQuickFill } from './components/MobileDemoQuickFill'
import { useToast } from '@/context/ToastContext'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/context/AuthContext'
import { authService } from '@/api/services/auth.service'
import { env } from '@/config/env'
import { demoAccounts, type DemoUserAccount } from '@/features/auth/demoAccounts'

/**
 * Authentication and Login view for the Community Portal.
 * Supports credential login, Google OAuth, and session persistence ("Remember Me").
 */
export default function Login() {
  const { isDark } = useTheme()
  const { t } = useTranslation('common')
  const { login } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()

  const rawFrom = (location.state as { from?: string })?.from || '/'
  const authPaths = ['/login', '/signup', '/register']
  const from = authPaths.includes(rawFrom) ? '/' : rawFrom

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [emailError, setEmailError] = useState<string | null>(null)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [rememberMe, setRememberMe] = useState(true)
  const [showPw, setShowPw] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [isRevealed, setIsRevealed] = useState(false)
  const ctrlPressTimesRef = useRef<number[]>([])

  // Easter egg: Press Ctrl 5 times within 2.5 seconds to toggle visibility of secret demo account cells
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Control') {
        if (e.repeat) return
        const now = Date.now()
        // Keep presses within the last 2500ms
        const recentPresses = ctrlPressTimesRef.current.filter((time) => now - time < 2500)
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

  // Handle Google OAuth callback redirect with ?token=...
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const token = params.get('token')
    if (token) {
      setIsLoading(true)
      localStorage.setItem('stm_access_token', token)
      authService
        .getMe()
        .then((profile) => {
          const rawRoles = profile.roles || []
          let role: 'driver' | 'surveyor' | 'reviewer' | 'staff' | 'admin' = 'driver'
          const upper = rawRoles.map((r: string) => r.toUpperCase())
          if (upper.includes('ADMIN')) role = 'admin'
          else if (upper.includes('STAFF')) role = 'staff'
          else if (upper.includes('REVIEWER')) role = 'reviewer'
          else if (upper.includes('SURVEYOR')) role = 'surveyor'

          const userObj = {
            id: profile.id,
            email: profile.email,
            name: profile.fullName || profile.email.split('@')[0],
            phone: profile.phone || undefined,
            role,
            label: role.charAt(0).toUpperCase() + role.slice(1),
            icon: role === 'surveyor' ? '📹' : role === 'reviewer' ? '⚖️' : '🚗',
            avatar: profile.avatarUrl || undefined,
            credits: profile.walletBalance ?? 0,
            trustScore: 90,
            joinDate: new Date().toLocaleDateString('vi-VN'),
          }
          localStorage.setItem('stm_web_user', JSON.stringify(userObj))
          toast.success(t('auth.login.success'))
          window.location.replace('/')
        })
        .catch((err) => {
          localStorage.removeItem('stm_access_token')
          localStorage.removeItem('stm_web_user')
          toast.error(err?.message || 'Google authentication failed')
          setIsLoading(false)
        })
    }
  }, [location.search, t, toast])

  const leftAccounts = demoAccounts.slice(0, 3)
  const rightAccounts = demoAccounts.slice(3)

  function handleSecretFill(acc: DemoUserAccount) {
    setEmail(acc.email)
    setPassword(acc.password || '')
    setEmailError(null)
    setPasswordError(null)
  }

  async function performLogin(targetEmail: string, targetPw: string) {
    setIsLoading(true)
    try {
      await Promise.all([
        login(targetEmail, targetPw, rememberMe),
        new Promise((resolve) => setTimeout(resolve, 450)),
      ])
      navigate(from, { replace: true })
    } catch (err: any) {
      let msg = t('auth.login.error_default')
      const rawMsg = err?.message || ''
      if (
        rawMsg.toLowerCase().includes('invalid credentials') ||
        rawMsg.toLowerCase().includes('unauthorized') ||
        rawMsg.toLowerCase().includes('không tìm thấy') ||
        rawMsg.toLowerCase().includes('sai mật khẩu')
      ) {
        msg = t('auth.login.error_default')
      } else if (rawMsg) {
        msg = rawMsg
      }
      toast.error(msg)
    } finally {
      setIsLoading(false)
    }
  }

  function handleGoogleLogin() {
    window.location.href = `${env.apiBaseUrl}/api/v1/auth/google`
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    let hasError = false
    const cleanEmail = email.trim()

    if (!cleanEmail) {
      setEmailError(t('auth.login.email_required'))
      hasError = true
    } else {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      if (!emailRegex.test(cleanEmail)) {
        setEmailError(t('auth.login.email_invalid'))
        hasError = true
      } else {
        setEmailError(null)
      }
    }

    if (!password) {
      setPasswordError(t('auth.login.password_required'))
      hasError = true
    } else {
      setPasswordError(null)
    }

    if (hasError) return

    await performLogin(cleanEmail, password)
  }

  return (
    <div
      className={`w-full flex-1 flex flex-col items-center justify-center px-4 pt-6 sm:pt-8 pb-12 relative overflow-hidden transition-colors ${isDark ? 'bg-[#030708] text-white' : 'bg-[#F8F7F7] text-gray-900'
        }`}
    >
      <AuthTerrainBackground isDark={isDark} />

      <DemoAccountSidebars
        leftAccounts={leftAccounts}
        rightAccounts={rightAccounts}
        isRevealed={isRevealed}
        onSelectAccount={handleSecretFill}
      />

      <div className="w-full max-w-md relative z-10 mx-auto">
        <div
          className={`rounded-3xl p-6 sm:p-8 border shadow-2xl text-left transition-all ${isDark
            ? 'glass-panel border-white/15 bg-[#061417]/95 backdrop-blur-2xl'
            : 'bg-white border-[#E8E4E3] shadow-gray-200/80'
            }`}
        >
          <div className="flex flex-col items-center text-center mb-6">
            <Link to="/" className="inline-block mb-3 hover:scale-105 transition-transform">
              <img
                src="/brand/brand_logo_nobg.svg"
                alt="SignTrustMap Logo"
                className="w-12 h-12 object-contain"
              />
            </Link>
            <h1
              className={`text-2xl sm:text-3xl font-extrabold tracking-tight font-sans flex flex-col items-center gap-1 ${isDark ? 'text-white' : 'text-gray-900'
                }`}
            >
              <span>{t('auth.login.title_action')}</span>
              <span>
                Sign<span className={isDark ? 'text-[#00c4de]' : 'text-[#007b8b]'}>Trust</span>Map
              </span>
            </h1>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className={`text-xs font-bold uppercase tracking-wide font-mono mb-1.5 block ${isDark ? 'text-gray-300' : 'text-gray-700'
                  }`}
              >
                {t('auth.login.email_label')}
              </label>
              <input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  if (emailError) setEmailError(null)
                }}
                placeholder="name@company.com"
                aria-invalid={!!emailError}
                aria-describedby={emailError ? 'login-email-error' : undefined}
                className={`w-full px-4 py-3 rounded-xl border text-sm transition-all outline-none ${emailError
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
                  id="login-email-error"
                  className="mt-1.5 text-[12px] text-rose-500 dark:text-rose-400 font-medium flex items-center gap-1.5 animate-in fade-in slide-in-from-top-0.5 duration-150"
                >
                  <WarningCircle size={14} weight="fill" className="shrink-0" />
                  <span>{emailError}</span>
                </p>
              )}
            </div>

            <div>
              <div className="mb-1.5">
                <label
                  htmlFor="login-password"
                  className={`text-xs font-bold uppercase tracking-wide font-mono ${isDark ? 'text-gray-300' : 'text-gray-700'
                    }`}
                >
                  {t('auth.login.password_label')}
                </label>
              </div>

              <div className="relative">
                <input
                  id="login-password"
                  type={showPw ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    if (passwordError) setPasswordError(null)
                  }}
                  placeholder="••••••••"
                  aria-invalid={!!passwordError}
                  aria-describedby={passwordError ? 'login-password-error' : undefined}
                  className={`w-full px-4 py-3 pr-12 rounded-xl border text-sm transition-all outline-none ${passwordError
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
                  aria-label={showPw ? t('auth.login.hide_pw') : t('auth.login.show_pw')}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white transition-colors cursor-pointer"
                >
                  {showPw ? <EyeSlash size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {passwordError && (
                <p
                  id="login-password-error"
                  className="mt-1.5 text-[12px] text-rose-500 dark:text-rose-400 font-medium flex items-center gap-1.5 animate-in fade-in slide-in-from-top-0.5 duration-150"
                >
                  <WarningCircle size={14} weight="fill" className="shrink-0" />
                  <span>{passwordError}</span>
                </p>
              )}
            </div>

            <div className="flex items-center justify-between text-xs py-0.5">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  id="login-remember-me"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className={`w-4 h-4 rounded transition-colors cursor-pointer ${isDark
                    ? 'border-white/20 bg-white/5 accent-[#00c4de]'
                    : 'border-gray-300 accent-[#007b8b]'
                    }`}
                />
                <span className={isDark ? 'text-gray-300' : 'text-gray-600'}>
                  {t('auth.login.remember_me')}
                </span>
              </label>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className={`w-full py-3.5 px-4 rounded-full font-bold text-sm tracking-wide transition-all shadow-md active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${isDark
                ? 'bg-[#00c4de] hover:bg-[#38dbf1] text-black shadow-[#00c4de]/25'
                : 'bg-[#007b8b] hover:bg-[#00606d] text-white shadow-[#007b8b]/20'
                }`}
            >
              {isLoading ? (
                <>
                  <CircleNotch size={18} className="animate-spin" />
                  <span>{t('auth.login.submitting')}</span>
                </>
              ) : (
                <span>{t('auth.login.submit')}</span>
              )}
            </button>

            <GoogleAuthDividerButton
              isDark={isDark}
              orLabel={t('auth.login.or')}
              buttonLabel={t('auth.login.google')}
              onClick={handleGoogleLogin}
            />
          </form>

          <div
            className={`text-center text-xs mt-6 pt-5 border-t ${isDark ? 'text-gray-400 border-white/10' : 'text-gray-600 border-gray-100'
              }`}
          >
            <span>{t('auth.login.no_account')} </span>
            <Link
              to="/signup"
              className={`font-bold hover:underline ${isDark ? 'text-[#00c4de]' : 'text-[#007b8b]'
                }`}
            >
              {t('auth.login.go_signup')}
            </Link>
          </div>
        </div>

        <MobileDemoQuickFill
          leftAccounts={leftAccounts}
          rightAccounts={rightAccounts}
          isRevealed={isRevealed}
          onSelectAccount={handleSecretFill}
        />
      </div>
    </div>
  )
}
