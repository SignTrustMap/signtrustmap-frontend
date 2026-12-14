import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { useTheme } from '@/context/ThemeContext'
import { useToast } from '@/context/ToastContext'
import { useTranslation } from 'react-i18next'
import {
  walletService,
  type TopUpPackage,
  type WalletTransaction,
} from '@/api/services/wallet.service'
import {
  dailyTasksService,
  type DailyTaskItem,
  type MissionsOverviewResponse,
} from '@/api/services/daily-tasks.service'
import { usePersistedPageSize } from '@shared/ui'
import { useUrlPage } from '@/hooks/useUrlPage'
import { PageHeader } from '@/components/common/PageHeader'
import { PaymentCheckoutModal } from './components/PaymentCheckoutModal'
import { WalletTabsHeader } from './components/WalletTabsHeader'
import { WalletTopupTab } from './components/WalletTopupTab'
import { WalletMissionsTab } from './components/WalletMissionsTab'
import { WalletTransactionsSection } from './components/WalletTransactionsSection'

type TransactionFilter = 'ALL' | 'IN' | 'OUT'
type WalletTab = 'TOPUP' | 'MISSIONS'

export default function WalletPage() {
  const { claimDailyBonus, syncWalletBalance } = useAuth()
  const { isDark } = useTheme()
  const { t } = useTranslation('common')
  const toast = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const vnpayHandledRef = useRef(false)

  // ─── Top-level Tab Navigation ─────────────────────────────────────────────
  const resolveTabFromParam = (param: string | null): WalletTab =>
    param?.toLowerCase() === 'missions' ? 'MISSIONS' : 'TOPUP'

  const [activeTab, setActiveTab] = useState<WalletTab>(() =>
    resolveTabFromParam(searchParams.get('tab'))
  )

  useEffect(() => {
    const paramTab = searchParams.get('tab')
    if (paramTab) {
      setActiveTab(resolveTabFromParam(paramTab))
    }
  }, [searchParams])

  const handleSelectTab = (tab: WalletTab) => {
    setActiveTab(tab)
    const next = new URLSearchParams(searchParams)
    next.set('tab', tab === 'MISSIONS' ? 'missions' : 'topup')
    setSearchParams(next, { replace: true })
  }

  // ─── Top-up Packages & Custom Amount State ───────────────────────────────
  const [packages, setPackages] = useState<TopUpPackage[]>([])
  const [isLoadingPackages, setIsLoadingPackages] = useState(true)
  const [selectedPkgId, setSelectedPkgId] = useState<number | null>(null)
  const [isCustomMode, setIsCustomMode] = useState<boolean>(false)
  const [customCredits, setCustomCredits] = useState<number>(50)

  // ─── Payment Checkout Modal State ─────────────────────────────────────────
  const [isCheckoutModalOpen, setIsCheckoutModalOpen] = useState<boolean>(false)

  // ─── Transactions State & Filters ─────────────────────────────────────────
  const [transactions, setTransactions] = useState<WalletTransaction[]>([])
  const [totalTransactions, setTotalTransactions] = useState<number>(0)
  const [isLoadingTx, setIsLoadingTx] = useState(false)
  const [currentPage, setCurrentPage] = useUrlPage()
  const [pageSize, setPageSize] = usePersistedPageSize('web:wallet')
  const [txFilter, setTxFilter] = useState<TransactionFilter>('ALL')

  // ─── Daily Contributor Tasks & Missions State ─────────────────────────────
  const [dailyTasks, setDailyTasks] = useState<DailyTaskItem[]>([])
  const [missions, setMissions] = useState<MissionsOverviewResponse | null>(null)
  const [claimingTaskId, setClaimingTaskId] = useState<number | null>(null)

  // Active selected package
  const selectedPackage = useMemo(() => {
    if (isCustomMode || selectedPkgId === null) return null
    return packages.find((p) => p.id === selectedPkgId) || null
  }, [packages, selectedPkgId, isCustomMode])

  // Calculated Credits & VND (no fake bonusCredits; matches backend TopupPackage & 1000 VND/credit custom rate)
  const effectiveCredits = isCustomMode
    ? customCredits
    : selectedPackage?.creditAmount || 0

  const effectivePriceVnd = isCustomMode
    ? customCredits * 1000
    : Math.round(Number(selectedPackage?.priceVnd || 0))

  // ─── 1. Fetch Packages from Backend ───────────────────────────────────────
  const fetchPackages = useCallback(async () => {
    try {
      setIsLoadingPackages(true)
      const pkgs = await walletService.getTopupPackages()
      const sorted = [...pkgs].sort((a, b) => Number(a.priceVnd || 0) - Number(b.priceVnd || 0))
      setPackages(sorted)
      setSelectedPkgId((prev) => (prev !== null && sorted.some((p) => p.id === prev) ? prev : null))
    } catch (err) {
      console.warn('[WalletPage] Failed to fetch top-up packages:', err)
      setPackages([])
      setSelectedPkgId(null)
    } finally {
      setIsLoadingPackages(false)
    }
  }, [])

  // ─── 2. Fetch Transactions from Backend ───────────────────────────────────
  const fetchTransactions = useCallback(async (page: number, size: number) => {
    try {
      setIsLoadingTx(true)
      const res = await walletService.getTransactions({ page, pageSize: size })
      if (res && Array.isArray(res.items)) {
        setTransactions(res.items)
        setTotalTransactions(res.total)
      }
    } catch (err) {
      console.warn('[WalletPage] Failed to fetch transactions:', err)
    } finally {
      setIsLoadingTx(false)
    }
  }, [])

  // ─── 3. Fetch Daily Tasks & Missions from Backend ─────────────────────────
  const fetchDailyTasks = useCallback(async () => {
    try {
      const [tasks, missionData] = await Promise.all([
        dailyTasksService.getTasks(),
        dailyTasksService.getMissions(),
      ])

      setDailyTasks(tasks)
      setMissions(missionData)
    } catch (err) {
      console.warn('[WalletPage] Failed to fetch daily tasks:', err)
    }
  }, [])

  useEffect(() => {
    fetchPackages()
    fetchDailyTasks()
  }, [fetchPackages, fetchDailyTasks])

  useEffect(() => {
    fetchTransactions(currentPage, pageSize)
  }, [fetchTransactions, currentPage, pageSize])

  // ─── Claim Contributor Daily Task Reward ──────────────────────────────────
  const handleClaimTaskReward = async (task: DailyTaskItem) => {
    if (!task.isClaimable || task.isClaimed || claimingTaskId !== null) return
    setClaimingTaskId(task.id)
    try {
      await dailyTasksService.claim(task.id)
      const reward = task.rewardCredits || 10
      claimDailyBonus(reward)
      toast.success(t('wallet.toast_claim_success', { reward, name: task.name }))
      await fetchDailyTasks()
      await fetchTransactions(currentPage, pageSize)
    } catch (err: any) {
      toast.error(err.message || t('wallet.toast_claim_error'))
    } finally {
      setClaimingTaskId(null)
    }
  }

  // ─── Payment Success Callback from Modal ──────────────────────────────────
  const handlePaymentSuccess = async () => {
    await syncWalletBalance()
    await fetchTransactions(currentPage, pageSize)
  }

  // ─── VNPay Return URL Verification ────────────────────────────────────────
  useEffect(() => {
    const vnpTxnRef = searchParams.get('vnp_TxnRef')
    const vnpResponseCode = searchParams.get('vnp_ResponseCode')
    if (!vnpTxnRef && !vnpResponseCode) return
    if (vnpayHandledRef.current) return
    vnpayHandledRef.current = true

    const vnpParams: Record<string, string> = {}
    const nextParams = new URLSearchParams(searchParams)
    searchParams.forEach((value, key) => {
      if (key.startsWith('vnp_')) {
        vnpParams[key] = value
        nextParams.delete(key)
      }
    })

    const verifyReturn = async () => {
      try {
        const result = await walletService.verifyVnpayReturn(vnpParams)
        if (result.success) {
          const creditsText = result.creditAmount
            ? `+${result.creditAmount.toLocaleString('vi-VN')} Credit`
            : ''
          toast.success(
            creditsText
              ? t('wallet.vnpay_success_with_credits', { credits: creditsText })
              : t('wallet.vnpay_success'),
          )
          await syncWalletBalance()
          await fetchTransactions(1, pageSize)
          setCurrentPage(1)
        } else {
          toast.error(t('wallet.vnpay_failed'))
        }
      } catch (err: any) {
        toast.error(err?.message || t('wallet.vnpay_verify_error'))
      } finally {
        setSearchParams(nextParams, { replace: true })
      }
    }

    void verifyReturn()
  }, [searchParams, setSearchParams, syncWalletBalance, fetchTransactions, pageSize, toast])

  const formatTxType = (type?: string, description?: string) => {
    const raw = (description || '').trim()
    const tUpper = (type || '').toUpperCase()

    // 1. Map known types or description text to clean Vietnamese without parentheses
    if (tUpper === 'REVIEW_REWARD' || raw.toLowerCase().includes('review reward')) {
      return t('wallet.tx_review_reward')
    }
    if (tUpper === 'SURVEY_REWARD' || raw.toLowerCase().includes('survey reward')) {
      return t('wallet.tx_survey_reward')
    }
    if (
      tUpper === 'TOPUP' ||
      tUpper === 'TOP_UP' ||
      raw.toLowerCase().includes('topup') ||
      raw.toLowerCase().includes('top-up') ||
      raw.toLowerCase().includes('nạp')
    ) {
      return t('wallet.tx_topup')
    }
    if (
      tUpper === 'DAILY_CLAIM' ||
      tUpper === 'DAILY_REWARD' ||
      raw.toLowerCase().includes('daily') ||
      raw.toLowerCase().includes('nhiệm vụ')
    ) {
      return t('wallet.tx_mission_reward')
    }
    if (tUpper === 'NAVIGATION_FEE' || raw.toLowerCase().includes('navigation')) {
      return t('wallet.tx_nav_fee')
    }
    if (tUpper === 'ADMIN_ADJUSTMENT' || raw.toLowerCase().includes('admin')) {
      return t('wallet.tx_admin_adjust')
    }

    // 2. If description has content, strip any parentheses and explanations inside them
    if (raw.length > 0) {
      const sanitized = raw.replace(/\s*\([^)]*\)/g, '').trim()
      if (sanitized.length > 0) return sanitized
    }

    return type ? type.replace(/_/g, ' ') : t('wallet.tx_default')
  }

  const filteredTransactions = useMemo(() => {
    if (txFilter === 'IN') return transactions.filter((t) => Number(t.amount) > 0)
    if (txFilter === 'OUT') return transactions.filter((t) => Number(t.amount) < 0)
    return transactions
  }, [transactions, txFilter])

  const currentStreak = missions?.streak?.currentDays || 0

  return (
    <div
      className={`w-full min-h-[calc(100vh-80px)] py-6 sm:py-10 transition-colors ${
        isDark ? 'text-gray-100' : 'text-gray-900'
      }`}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-7">
        {/* ─── Page Header ───────────────────────────────────────────── */}
        <PageHeader
          title={t('wallet.title')}
        />

        {/* ─── Top-level Navigation Tabs ───────────────────────────────── */}
        <WalletTabsHeader
          isDark={isDark}
          activeTab={activeTab}
          currentStreak={currentStreak}
          onSelectTab={handleSelectTab}
        />

        {/* ─── TAB 1: Top-up Credits (Dedicated Checkout Workflow) ─────── */}
        {activeTab === 'TOPUP' && (
          <WalletTopupTab
            isDark={isDark}
            packages={packages}
            isLoadingPackages={isLoadingPackages}
            selectedPkgId={selectedPkgId}
            selectedPackage={selectedPackage}
            isCustomMode={isCustomMode}
            customCredits={customCredits}
            effectiveCredits={effectiveCredits}
            effectivePriceVnd={effectivePriceVnd}
            onSelectPackage={(pkgId) => {
              setIsCustomMode(false)
              setSelectedPkgId(pkgId)
            }}
            onFocusCustom={() => setIsCustomMode(true)}
            onChangeCustomCredits={setCustomCredits}
            onProceedPayment={() => setIsCheckoutModalOpen(true)}
          />
        )}

        {/* ─── TAB 2: Contributor Missions (Dedicated Contributor Hub) ───── */}
        {activeTab === 'MISSIONS' && (
          <WalletMissionsTab
            isDark={isDark}
            missions={missions}
            dailyTasks={dailyTasks}
            currentStreak={currentStreak}
            claimingTaskId={claimingTaskId}
            onClaimTaskReward={handleClaimTaskReward}
          />
        )}

        {/* ─── Bottom Section: Transaction History ─────────────────────── */}
        <WalletTransactionsSection
          isDark={isDark}
          txFilter={txFilter}
          isLoadingTx={isLoadingTx}
          filteredTransactions={filteredTransactions}
          totalTransactions={totalTransactions}
          currentPage={currentPage}
          pageSize={pageSize}
          formatTxType={formatTxType}
          onFilterChange={setTxFilter}
          onPageChange={setCurrentPage}
          onPageSizeChange={(sz) => {
            setPageSize(sz)
            setCurrentPage(1)
          }}
        />
      </div>

      {/* ─── Professional Payment Checkout Modal ────────────────────── */}
      <PaymentCheckoutModal
        isOpen={isCheckoutModalOpen}
        onClose={() => setIsCheckoutModalOpen(false)}
        isDark={isDark}
        packageItem={selectedPackage}
        isCustomMode={isCustomMode}
        customCredits={customCredits}
        effectiveCredits={effectiveCredits}
        effectivePriceVnd={effectivePriceVnd}
        onPaymentSuccess={handlePaymentSuccess}
      />
    </div>
  )
}
