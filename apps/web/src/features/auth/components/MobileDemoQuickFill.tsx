import type { DemoUserAccount } from '@/features/auth/demoAccounts'

interface MobileDemoQuickFillProps {
  leftAccounts: DemoUserAccount[]
  rightAccounts: DemoUserAccount[]
  isRevealed: boolean
  onSelectAccount: (acc: DemoUserAccount) => void
}

/**
 * Mobile quick-fill row for demo accounts beneath the LoginPage card.
 */
export function MobileDemoQuickFill({
  leftAccounts,
  rightAccounts,
  isRevealed,
  onSelectAccount,
}: MobileDemoQuickFillProps) {
  return (
    <div className="md:hidden flex items-center justify-between w-full px-3 mt-3">
      {[leftAccounts, rightAccounts].map((group, idx) => (
        <div key={idx} className="flex gap-2">
          {group.map((acc) => (
            <button
              key={acc.id}
              type="button"
              onClick={() => onSelectAccount(acc)}
              className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-all ${
                isRevealed
                  ? 'border-[#00c4de]/40 bg-[#00c4de]/15 opacity-100'
                  : 'border-transparent active:border-[#00c4de]/40 active:bg-[#00c4de]/10 opacity-10 hover:opacity-100'
              }`}
              title={acc.label}
            >
              <span className="text-xs">{acc.icon}</span>
            </button>
          ))}
        </div>
      ))}
    </div>
  )
}
