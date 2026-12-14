import { Link } from 'react-router-dom'

interface AuthCardHeaderProps {
  isDark: boolean
  titleAction: string
  subtitle?: string
}

/**
 * Shared brand logo and SignTrustMap heading for LoginPage and SignupPage cards.
 */
export function AuthCardHeader({ isDark, titleAction, subtitle }: AuthCardHeaderProps) {
  return (
    <div className="flex flex-col items-center text-center mb-6">
      <Link to="/" className="inline-block mb-3 hover:scale-105 transition-transform">
        <img
          src="/brand/brand_logo_nobg.svg"
          alt="SignTrustMap Logo"
          className="w-12 h-12 object-contain"
        />
      </Link>
      <h1
        className={`text-2xl sm:text-3xl font-extrabold tracking-tight font-sans flex flex-col items-center gap-1 ${
          isDark ? 'text-white' : 'text-gray-900'
        }`}
      >
        <span>{titleAction}</span>
        <span>
          Sign<span className={isDark ? 'text-[#00c4de]' : 'text-[#007b8b]'}>Trust</span>Map
        </span>
      </h1>
      {subtitle && (
        <p className={`text-xs sm:text-sm mt-1.5 leading-relaxed ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
          {subtitle}
        </p>
      )}
    </div>
  )
}
