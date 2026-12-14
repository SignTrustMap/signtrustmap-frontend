import { ArrowUpRight, ArrowDownLeft, CircleNotch } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import { STANDARD_PAGE_SIZE_OPTIONS } from '@shared/ui'
import { Pagination } from '@/components/common/Pagination'
import type { WalletTransaction } from '@/api/services/wallet.service'

type TransactionFilter = 'ALL' | 'IN' | 'OUT'

interface WalletTransactionsSectionProps {
  isDark: boolean
  txFilter: TransactionFilter
  isLoadingTx: boolean
  filteredTransactions: WalletTransaction[]
  totalTransactions: number
  currentPage: number
  pageSize: number
  formatTxType: (type: string, desc?: string) => string
  onFilterChange: (filter: TransactionFilter) => void
  onPageChange: (page: number) => void
  onPageSizeChange: (size: number) => void
}

/**
 * Transaction history list with IN/OUT filter tabs and pagination for WalletPage.
 */
export function WalletTransactionsSection({
  isDark,
  txFilter,
  isLoadingTx,
  filteredTransactions,
  totalTransactions,
  currentPage,
  pageSize,
  formatTxType,
  onFilterChange,
  onPageChange,
  onPageSizeChange,
}: WalletTransactionsSectionProps) {
  const { t } = useTranslation('common')

  return (
    <div
      className={`rounded-2xl border shadow-xs overflow-hidden mt-8 ${
        isDark ? 'bg-[#071317] border-white/10' : 'bg-white border-[#E8E4E3]'
      }`}
    >
      <div className="p-5 sm:p-6 border-b border-gray-100 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 className="text-base sm:text-lg font-extrabold text-gray-900 dark:text-white">
            {t('wallet.history_title')}
          </h2>
          <span className="text-xs font-bold text-gray-500 bg-gray-100 dark:bg-white/5 px-2.5 py-0.5 rounded-full border border-gray-200 dark:border-white/10">
            {t('wallet.history_count', { count: totalTransactions })}
          </span>
        </div>

        {/* Transaction Filter Tabs */}
        <div className="inline-flex p-0.5 rounded-lg bg-gray-100 dark:bg-white/10 self-start sm:self-auto text-xs">
          <button
            type="button"
            onClick={() => onFilterChange('ALL')}
            className={`px-3 py-1 rounded-md font-bold transition-all cursor-pointer ${
              txFilter === 'ALL'
                ? 'bg-white dark:bg-[#071317] text-gray-900 dark:text-white shadow-xs'
                : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            {t('wallet.filter_all')}
          </button>
          <button
            type="button"
            onClick={() => onFilterChange('IN')}
            className={`px-3 py-1 rounded-md font-bold transition-all cursor-pointer ${
              txFilter === 'IN'
                ? 'bg-white dark:bg-[#071317] text-emerald-600 dark:text-emerald-400 shadow-xs'
                : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            {t('wallet.filter_in')}
          </button>
          <button
            type="button"
            onClick={() => onFilterChange('OUT')}
            className={`px-3 py-1 rounded-md font-bold transition-all cursor-pointer ${
              txFilter === 'OUT'
                ? 'bg-white dark:bg-[#071317] text-rose-600 dark:text-rose-400 shadow-xs'
                : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            {t('wallet.filter_out')}
          </button>
        </div>
      </div>

      <div className="divide-y divide-gray-100 dark:divide-white/5">
        {isLoadingTx ? (
          <div className="p-10 text-center text-gray-400">
            <CircleNotch
              size={24}
              className={`animate-spin mx-auto mb-2 ${
                isDark ? 'text-[#00c4de]' : 'text-[#007b8b]'
              }`}
            />
            <p className="text-xs">{t('wallet.loading_tx')}</p>
          </div>
        ) : filteredTransactions.length === 0 ? (
          <div className="p-10 text-center text-gray-400 text-sm">
            {t('wallet.empty_tx')}
          </div>
        ) : (
          filteredTransactions.map((tx) => {
            const isPositive = Number(tx.amount) > 0
            return (
              <div
                key={tx.id}
                className={`p-4 sm:p-5 flex items-center justify-between gap-4 transition-colors ${
                  isDark ? 'hover:bg-white/5' : 'hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-lg shrink-0 flex items-center justify-center ${
                      isPositive
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                        : 'bg-rose-100 text-rose-800 border border-rose-300 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
                    }`}
                  >
                    {isPositive ? (
                      <ArrowUpRight size={14} weight="bold" />
                    ) : (
                      <ArrowDownLeft size={14} weight="bold" />
                    )}
                  </div>

                  <div className="min-w-0">
                    <h4 className="font-bold text-sm text-gray-900 dark:text-white truncate">
                      {formatTxType(tx.transactionType, tx.description)}
                    </h4>
                    <div className="text-xs text-gray-400 font-mono mt-0.5">
                      <span>{new Date(tx.createdAt).toLocaleString('vi-VN')}</span>
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span
                    className={`text-sm sm:text-base font-extrabold block ${
                      isPositive
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {isPositive ? `+${tx.amount}` : tx.amount} Credit
                  </span>
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* Shared Pagination */}
      {totalTransactions > pageSize && (
        <div className="p-4 sm:px-6">
          <Pagination
            currentPage={currentPage}
            totalItems={totalTransactions}
            pageSize={pageSize}
            onPageChange={onPageChange}
            onPageSizeChange={onPageSizeChange}
            pageSizeOptions={STANDARD_PAGE_SIZE_OPTIONS}
            itemLabel={t('wallet.unit_transactions')}
          />
        </div>
      )}
    </div>
  )
}
