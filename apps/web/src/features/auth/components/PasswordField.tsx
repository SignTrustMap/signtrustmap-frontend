import { Eye, EyeSlash, WarningCircle } from '@phosphor-icons/react'

interface PasswordFieldProps {
  id: string
  errorId: string
  isDark: boolean
  label: string
  value: string
  placeholder: string
  autoComplete: string
  showPassword: boolean
  error: string | null
  showLabel: string
  hideLabel: string
  onChange: (val: string) => void
  onToggleShow: () => void
}

/**
 * Reusable password input with visibility toggle and validation error banner for SignupPage.
 */
export function PasswordField({
  id,
  errorId,
  isDark,
  label,
  value,
  placeholder,
  autoComplete,
  showPassword,
  error,
  showLabel,
  hideLabel,
  onChange,
  onToggleShow,
}: PasswordFieldProps) {
  return (
    <div className="flex flex-col gap-1">
      <label
        htmlFor={id}
        className={`text-xs font-bold uppercase tracking-wide font-mono ${
          isDark ? 'text-gray-300' : 'text-gray-700'
        }`}
      >
        {label} <span className="text-rose-500 font-bold ml-0.5" aria-hidden="true">*</span>
      </label>
      <div className="relative">
        <input
          id={id}
          type={showPassword ? 'text' : 'password'}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-invalid={!!error}
          aria-describedby={error ? errorId : undefined}
          className={`w-full px-4 py-2.5 pr-10 text-sm rounded-xl border transition-all outline-none ${
            error
              ? isDark
                ? 'bg-white/5 border-rose-500 text-white placeholder:text-gray-500 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                : 'bg-white border-rose-500 text-gray-900 placeholder:text-gray-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 shadow-xs'
              : isDark
                ? 'border-white/15 bg-black/40 text-white placeholder:text-gray-500 focus:border-[#00c4de] focus:ring-1 focus:ring-[#00c4de]'
                : 'border-gray-300 bg-gray-50/70 text-gray-900 placeholder:text-gray-400 focus:bg-white focus:border-[#007b8b] focus:ring-2 focus:ring-[#007b8b]/20 shadow-xs'
          }`}
        />
        <button
          type="button"
          onClick={onToggleShow}
          className={`absolute right-3 top-1/2 -translate-y-1/2 p-1 cursor-pointer transition-colors ${
            isDark ? 'text-gray-400 hover:text-white' : 'text-gray-400 hover:text-gray-800'
          }`}
          aria-label={showPassword ? hideLabel : showLabel}
        >
          {showPassword ? <EyeSlash size={18} /> : <Eye size={18} />}
        </button>
      </div>
      {error && (
        <p
          id={errorId}
          className="mt-1 text-[12px] text-rose-500 dark:text-rose-400 font-medium flex items-center gap-1.5 animate-in fade-in slide-in-from-top-0.5 duration-150"
        >
          <WarningCircle size={14} weight="fill" className="shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  )
}
