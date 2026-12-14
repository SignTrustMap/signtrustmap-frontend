interface GoogleAuthDividerButtonProps {
  isDark: boolean
  orLabel: string
  buttonLabel: string
  onClick: () => void
}

/**
 * Shared "or" divider and Google OAuth button used by LoginPage and SignupPage.
 */
export function GoogleAuthDividerButton({
  isDark,
  orLabel,
  buttonLabel,
  onClick,
}: GoogleAuthDividerButtonProps) {
  return (
    <>
      <div className="relative my-4">
        <div className="absolute inset-0 flex items-center">
          <div className={`w-full border-t ${isDark ? 'border-white/10' : 'border-gray-200'}`} />
        </div>
        <div className="relative flex justify-center text-xs">
          <span
            className={`px-4 text-[11px] font-mono font-bold uppercase tracking-widest ${
              isDark ? 'bg-[#061417] text-gray-300' : 'bg-white text-gray-600'
            }`}
          >
            {orLabel}
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={onClick}
        className={`w-full flex items-center justify-center gap-3 py-3 px-4 rounded-full border text-sm font-semibold transition-all shadow-xs active:scale-[0.98] cursor-pointer ${
          isDark
            ? 'border-white/15 bg-white/5 hover:bg-white/10 text-white'
            : 'border-gray-300 bg-white hover:bg-gray-50 text-gray-800 shadow-gray-200/50'
        }`}
      >
        <img src="/brand/google-g.png" alt="Google" className="w-5 h-5 object-contain" />
        <span>{buttonLabel}</span>
      </button>
    </>
  )
}
