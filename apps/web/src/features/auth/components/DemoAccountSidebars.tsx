import type { DemoUserAccount } from '@/features/auth/demoAccounts'

interface DemoAccountSidebarsProps {
  leftAccounts: DemoUserAccount[]
  rightAccounts: DemoUserAccount[]
  isRevealed: boolean
  onSelectAccount: (acc: DemoUserAccount) => void
}

/**
 * Left and right floating demo-account quick-fill grids on LoginPage (toggled via Ctrl x5).
 */
export function DemoAccountSidebars({
  leftAccounts,
  rightAccounts,
  isRevealed,
  onSelectAccount,
}: DemoAccountSidebarsProps) {
  const columns = [
    { side: 'left' as const, accounts: leftAccounts },
    { side: 'right' as const, accounts: rightAccounts },
  ]

  return (
    <>
      {columns.map(({ side, accounts }) => {
        const isLeft = side === 'left'
        return (
          <div
            key={side}
            className={`fixed ${isLeft ? 'left-0 border-r' : 'right-0 border-l'} top-1/2 -translate-y-1/2 z-30 hidden md:flex flex-col border-y transition-all duration-300 ${
              isRevealed
                ? 'border-[#00c4de]/50 bg-black/40 backdrop-blur-sm shadow-[0_0_20px_rgba(0,196,222,0.25)]'
                : 'border-transparent hover:border-[#00c4de]/20'
            }`}
            title="Demo Account Grid Cells (Ctrl x5 to toggle)"
          >
            {accounts.map((acc) => (
              <button
                key={acc.id}
                type="button"
                onClick={() => onSelectAccount(acc)}
                className={`group relative w-12 h-12 border transition-all duration-200 flex items-center justify-center cursor-pointer select-none ${
                  isRevealed
                    ? 'border-[#00c4de]/30 bg-[#00c4de]/10 hover:border-[#00c4de] hover:bg-[#00c4de]/25 hover:shadow-[inset_0_0_16px_rgba(0,196,222,0.35)]'
                    : 'border-transparent hover:border-[#007b8b]/60 dark:hover:border-[#00c4de]/60 hover:bg-[#00c4de]/10 hover:shadow-[inset_0_0_16px_rgba(0,196,222,0.25)]'
                }`}
                aria-label={`${acc.label} (${acc.role.toUpperCase()})`}
              >
                <span
                  className={`text-xl select-none transition-all duration-200 pointer-events-none ${
                    isRevealed
                      ? 'opacity-100 scale-100 group-hover:scale-110'
                      : 'opacity-0 group-hover:opacity-100 group-hover:scale-110'
                  }`}
                >
                  {acc.icon}
                </span>

                <div
                  className={`absolute ${isLeft ? 'left-14 -translate-x-1' : 'right-14 translate-x-1'} top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150 pointer-events-none z-40 whitespace-nowrap`}
                >
                  <span className="text-[11px] font-mono font-bold tracking-wide text-[#007b8b] dark:text-[#00c4de] bg-white/95 dark:bg-[#06161b]/95 px-2.5 py-1 rounded-md shadow-lg border border-[#007b8b]/30 dark:border-[#00c4de]/40 backdrop-blur-md flex items-center gap-1.5">
                    <span>{acc.icon}</span>
                    <span>{acc.label} • {acc.role.toUpperCase()}</span>
                  </span>
                </div>
              </button>
            ))}
          </div>
        )
      })}
    </>
  )
}
