import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowsClockwise, CircleNotch, Plus } from '@phosphor-icons/react'
import PageHeader from '@/components/common/PageHeader'
import { useToast } from '@/context/ToastContext'
import { extractApiErrorMessage } from '@/api/client'
import {
  economyService,
  type CreateTopupPackageInput,
  type RewardRuleItem,
  type TopupPackageAdminItem,
  type UpdateRewardRuleInput,
  type UpdateTopupPackageInput,
} from '@/api/services/economy.service'
import { RewardRuleModal } from './components/RewardRuleModal'
import { TopupPackageModal } from './components/TopupPackageModal'
import { PaymentOrdersTab } from './components/PaymentOrdersTab'
import { WalletManagementTab } from './components/WalletManagementTab'

const FEE_ACTIVITY_TYPES = new Set(['NAVIGATION_FEE', 'CUSTOM_PROFILE_SPEND'])
type EconomyTab = 'rules' | 'packages' | 'orders' | 'wallets'

function formatVnd(amount: string | number): string {
  const num = Math.round(Number(amount) || 0)
  return `${new Intl.NumberFormat('vi-VN').format(num)} ₫`
}

export default function CreditRulesPage({ defaultTab = 'rules' }: { defaultTab?: EconomyTab }) {
  const { t, i18n } = useTranslation('ops')
  const isEn = i18n.language?.startsWith('en')
  const toast = useToast()
  const [searchParams, setSearchParams] = useSearchParams()

  const tabParam = searchParams.get('tab')
  const activeTab: EconomyTab =
    tabParam === 'packages' || tabParam === 'orders' || tabParam === 'wallets' || tabParam === 'rules'
      ? tabParam
      : defaultTab
  const setActiveTab = useCallback(
    (tab: EconomyTab) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          next.set('tab', tab)
          return next
        },
        { replace: true }
      )
    },
    [setSearchParams]
  )

  const [rules, setRules] = useState<RewardRuleItem[]>([])
  const [packages, setPackages] = useState<TopupPackageAdminItem[]>([])
  const [packagesReadOnly, setPackagesReadOnly] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [rulesError, setRulesError] = useState<string | null>(null)
  const [packagesError, setPackagesError] = useState<string | null>(null)

  const [isRuleModalOpen, setIsRuleModalOpen] = useState(false)
  const [editingRule, setEditingRule] = useState<RewardRuleItem | null>(null)
  const [isSavingRule, setIsSavingRule] = useState(false)
  const [togglingRuleId, setTogglingRuleId] = useState<number | null>(null)

  const [isPkgModalOpen, setIsPkgModalOpen] = useState(false)
  const [editingPackage, setEditingPackage] = useState<TopupPackageAdminItem | null>(null)
  const [isSavingPkg, setIsSavingPkg] = useState(false)
  const [togglingPkgId, setTogglingPkgId] = useState<number | null>(null)
  const [isCleaningPkgs, setIsCleaningPkgs] = useState(false)

  const fetchAll = useCallback(
    async (silent = false) => {
      if (silent) setIsRefreshing(true)
      else setIsLoading(true)

      setRulesError(null)
      setPackagesError(null)

      const [rulesRes, pkgsRes] = await Promise.allSettled([
        economyService.getRules(),
        economyService.getTopupPackages(),
      ])

      if (rulesRes.status === 'fulfilled') {
        setRules(Array.isArray(rulesRes.value) ? rulesRes.value : [])
      } else {
        setRulesError(t('economy.err_load_rules'))
      }

      if (pkgsRes.status === 'fulfilled') {
        setPackages(pkgsRes.value.items)
        setPackagesReadOnly(pkgsRes.value.readOnlyFallback)
      } else {
        setPackagesReadOnly(false)
        setPackagesError(t('economy.err_load_packages'))
      }

      setIsLoading(false)
      setIsRefreshing(false)
    },
    [t]
  )

  useEffect(() => {
    void fetchAll(false)
  }, [fetchAll])

  const sortedRules = useMemo(() => {
    return [...rules].sort((a, b) => {
      const aIsFee = FEE_ACTIVITY_TYPES.has(a.activityType) ? 1 : 0
      const bIsFee = FEE_ACTIVITY_TYPES.has(b.activityType) ? 1 : 0
      if (aIsFee !== bIsFee) return aIsFee - bIsFee
      return a.id - b.id
    })
  }, [rules])

  const handleSaveRule = async (payload: UpdateRewardRuleInput) => {
    if (!editingRule) return
    setIsSavingRule(true)
    try {
      const updated = await economyService.updateRule(editingRule.id, payload)
      setRules((prev) => prev.map((r) => (r.id === updated.id ? updated : r)))
      toast.success(t('economy.toast_rule_updated'))
      setIsRuleModalOpen(false)
      setEditingRule(null)
    } catch (err: any) {
      toast.error(extractApiErrorMessage(err) || t('economy.err_save_rule'))
    } finally {
      setIsSavingRule(false)
    }
  }

  const handleOpenEditRule = async (rule: RewardRuleItem) => {
    setEditingRule(rule)
    setIsRuleModalOpen(true)
    try {
      const fresh = await economyService.getRuleById(rule.id)
      if (fresh) setEditingRule(fresh)
    } catch {
      // Keep row snapshot if detail fetch fails
    }
  }

  const handleToggleRule = async (rule: RewardRuleItem) => {
    setTogglingRuleId(rule.id)
    try {
      const updated = await economyService.toggleRule(rule.id)
      setRules((prev) => prev.map((r) => (r.id === updated.id ? updated : r)))
      toast.success(t('economy.toast_rule_toggled'))
    } catch (err: any) {
      toast.error(extractApiErrorMessage(err) || t('economy.err_save_rule'))
    } finally {
      setTogglingRuleId(null)
    }
  }

  const handleSavePackage = async (payload: CreateTopupPackageInput | UpdateTopupPackageInput) => {
    setIsSavingPkg(true)
    try {
      if (editingPackage) {
        const updated = await economyService.updateTopupPackage(
          editingPackage.id,
          payload as UpdateTopupPackageInput
        )
        setPackages((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
        toast.success(t('economy.toast_pkg_updated'))
      } else {
        const created = await economyService.createTopupPackage(payload as CreateTopupPackageInput)
        setPackages((prev) => [...prev, created])
        toast.success(t('economy.toast_pkg_created'))
      }
      setIsPkgModalOpen(false)
      setEditingPackage(null)
    } catch (err: any) {
      toast.error(extractApiErrorMessage(err) || t('economy.err_save_pkg'))
    } finally {
      setIsSavingPkg(false)
    }
  }

  const handleTogglePackage = async (pkg: TopupPackageAdminItem) => {
    if (packagesReadOnly) return
    setTogglingPkgId(pkg.id)
    try {
      const updated = await economyService.toggleTopupPackage(pkg.id)
      setPackages((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
      toast.success(t('economy.toast_pkg_toggled'))
    } catch (err: any) {
      toast.error(extractApiErrorMessage(err) || t('economy.err_save_pkg'))
    } finally {
      setTogglingPkgId(null)
    }
  }

  const handleDeletePackage = async (pkg: TopupPackageAdminItem) => {
    setIsSavingPkg(true)
    try {
      const res = await economyService.deleteTopupPackage(pkg.id, true)
      if (res?.hardDeleted === false) {
        setPackages((prev) =>
          prev.map((p) => (p.id === pkg.id ? { ...p, isActive: false } : p))
        )
      } else {
        setPackages((prev) => prev.filter((p) => p.id !== pkg.id))
      }
      toast.success(t('economy.toast_pkg_deleted'))
      setIsPkgModalOpen(false)
      setEditingPackage(null)
    } catch (err: any) {
      const status = err?.statusCode ?? err?.response?.status
      if (status === 409) {
        toast.error(t('economy.err_delete_pkg_conflict'))
      } else {
        toast.error(extractApiErrorMessage(err) || t('economy.err_save_pkg'))
      }
    } finally {
      setIsSavingPkg(false)
    }
  }

  const handleCleanupCustomPackages = async () => {
    setIsCleaningPkgs(true)
    try {
      const res = await economyService.cleanupCustomTopupPackages()
      toast.success(
        isEn
          ? `Cleaned ${res?.deleted ?? 0} deleted, ${res?.deactivated ?? 0} deactivated`
          : `Đã dọn ${res?.deleted ?? 0} gói xóa, ${res?.deactivated ?? 0} gói ẩn`
      )
      await fetchAll(true)
    } catch (err: any) {
      toast.error(extractApiErrorMessage(err) || t('economy.err_save_pkg'))
    } finally {
      setIsCleaningPkgs(false)
    }
  }

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-5 w-full text-left animate-in fade-in duration-200">
      <PageHeader
        title={t('economy.title')}
        actions={
          <button
            type="button"
            onClick={() => void fetchAll(true)}
            disabled={isLoading || isRefreshing}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold text-gray-700 dark:text-gray-300 bg-white dark:bg-[#071317] border border-[#E8E4E3] dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5 rounded-xl transition-all cursor-pointer disabled:opacity-50"
          >
            <ArrowsClockwise size={16} className={isRefreshing ? 'animate-spin' : ''} />
            <span>{isEn ? 'Refresh' : 'Làm mới'}</span>
          </button>
        }
      />

      {/* Segmented Tab Bar (/settings pattern) + Contextual Primary Action */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="p-1 bg-neutral-100 dark:bg-neutral-900/80 border border-neutral-200/80 dark:border-white/10 rounded-xl inline-flex items-center gap-1 shadow-2xs max-w-full overflow-x-auto flex-nowrap scrollbar-none">
          <button
            type="button"
            onClick={() => setActiveTab('rules')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors duration-150 whitespace-nowrap flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeTab === 'rules'
                ? 'bg-white dark:bg-[#0A171C] text-neutral-900 dark:text-white shadow-xs border border-neutral-200/60 dark:border-white/10'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/5 border border-transparent'
            }`}
          >
            <span>{t('economy.sec_rules')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('packages')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors duration-150 whitespace-nowrap flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeTab === 'packages'
                ? 'bg-white dark:bg-[#0A171C] text-neutral-900 dark:text-white shadow-xs border border-neutral-200/60 dark:border-white/10'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/5 border border-transparent'
            }`}
          >
            <span>{t('economy.sec_topup')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors duration-150 whitespace-nowrap flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeTab === 'orders'
                ? 'bg-white dark:bg-[#0A171C] text-neutral-900 dark:text-white shadow-xs border border-neutral-200/60 dark:border-white/10'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/5 border border-transparent'
            }`}
          >
            <span>{isEn ? 'Payment Orders' : 'Đơn thanh toán'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('wallets')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors duration-150 whitespace-nowrap flex items-center gap-1.5 cursor-pointer shrink-0 ${
              activeTab === 'wallets'
                ? 'bg-white dark:bg-[#0A171C] text-neutral-900 dark:text-white shadow-xs border border-neutral-200/60 dark:border-white/10'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/5 border border-transparent'
            }`}
          >
            <span>{isEn ? 'Wallets' : 'Quản lý ví'}</span>
          </button>
        </div>

        {activeTab === 'packages' && !packagesReadOnly ? (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isCleaningPkgs}
              onClick={() => void handleCleanupCustomPackages()}
              className="inline-flex items-center justify-center rounded-xl border border-neutral-200 dark:border-white/15 bg-white dark:bg-white/5 hover:bg-neutral-50 dark:hover:bg-white/10 px-3 py-2 text-xs font-semibold text-neutral-700 dark:text-neutral-200 transition-colors cursor-pointer disabled:opacity-50"
            >
              {isCleaningPkgs ? (isEn ? 'Cleaning...' : 'Đang dọn...') : isEn ? 'Clean custom' : 'Dọn gói cũ'}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingPackage(null)
                setIsPkgModalOpen(true)
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#007b8b] hover:bg-[#006977] px-3.5 py-2 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              <Plus size={14} weight="bold" />
              <span>{t('economy.btn_add_package')}</span>
            </button>
          </div>
        ) : null}
      </div>

      {/* Tab Content */}
      {activeTab === 'orders' ? (
        <PaymentOrdersTab />
      ) : activeTab === 'wallets' ? (
        <WalletManagementTab />
      ) : activeTab === 'rules' ? (
        <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl shadow-xs overflow-hidden">
          {isLoading ? (
            <div className="py-12 text-center">
              <CircleNotch size={18} className="animate-spin text-[#007b8b] dark:text-[#00c4de] mx-auto" />
            </div>
          ) : rulesError ? (
            <div className="px-6 py-8 text-xs font-medium text-red-600 dark:text-red-400">
              {rulesError}
            </div>
          ) : sortedRules.length === 0 ? (
            <div className="py-12 text-center text-xs font-medium text-gray-500 dark:text-gray-400">
              {t('economy.empty_rules')}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50/80 dark:bg-white/5 text-gray-500 dark:text-gray-400 font-mono border-b border-gray-200 dark:border-white/10">
                  <tr>
                    <th className="py-3 px-5 font-semibold">{t('economy.lbl_activity_type')}</th>
                    <th className="py-3 px-4 font-semibold">{t('economy.lbl_rule_category')}</th>
                    <th className="py-3 px-4 font-semibold text-right">{t('economy.lbl_base_amount')}</th>
                    <th className="py-3 px-4 font-semibold text-right">{t('economy.lbl_daily_limit')}</th>
                    <th className="py-3 px-5 font-semibold text-right">{t('economy.lbl_status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                  {sortedRules.map((rule) => {
                    const isFee = FEE_ACTIVITY_TYPES.has(rule.activityType)
                    const activityTitle = t(`economy.activities.${rule.activityType}`, {
                      defaultValue: rule.activityType,
                    })
                    const isToggling = togglingRuleId === rule.id

                    return (
                      <tr
                        key={rule.id}
                        onClick={() => void handleOpenEditRule(rule)}
                        className="hover:bg-neutral-50/80 dark:hover:bg-white/[0.03] transition-colors cursor-pointer group"
                      >
                        <td className="py-3.5 px-5 font-medium text-gray-900 dark:text-gray-100 group-hover:text-[#007b8b] dark:group-hover:text-[#00c4de] group-hover:underline">
                          {activityTitle}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-gray-600 dark:text-gray-300">
                          {isFee ? t('economy.cat_fee') : t('economy.cat_reward')}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-right font-mono font-semibold tabular-nums text-gray-900 dark:text-white">
                          {rule.baseAmount.toLocaleString('vi-VN')}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-right font-mono tabular-nums text-gray-500 dark:text-gray-400">
                          {rule.dailyLimit.toLocaleString('vi-VN')}
                        </td>
                        <td
                          className="py-3.5 px-5 whitespace-nowrap text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            disabled={isToggling}
                            onClick={() => void handleToggleRule(rule)}
                            className={`font-medium transition-opacity hover:opacity-75 disabled:opacity-50 cursor-pointer ${
                              rule.isActive
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-gray-400 dark:text-gray-500'
                            }`}
                          >
                            {rule.isActive ? t('economy.status_active') : t('economy.status_inactive')}
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white dark:bg-[#0A171C] border border-[#E8E4E3] dark:border-white/10 rounded-2xl shadow-xs overflow-hidden">
          {packagesReadOnly && (
            <div className="px-5 py-3 border-b border-amber-200/70 dark:border-amber-500/20 bg-amber-50/70 dark:bg-amber-500/10 text-xs font-medium text-amber-800 dark:text-amber-200">
              {t('economy.warn_packages_readonly')}
            </div>
          )}

          {isLoading ? (
            <div className="py-12 text-center">
              <CircleNotch size={18} className="animate-spin text-[#007b8b] dark:text-[#00c4de] mx-auto" />
            </div>
          ) : packagesError ? (
            <div className="px-6 py-8 text-xs font-medium text-red-600 dark:text-red-400">
              {packagesError}
            </div>
          ) : packages.length === 0 ? (
            <div className="py-12 text-center text-xs font-medium text-gray-500 dark:text-gray-400">
              {t('economy.empty_packages')}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50/80 dark:bg-white/5 text-gray-500 dark:text-gray-400 font-mono border-b border-gray-200 dark:border-white/10">
                  <tr>
                    <th className="py-3 px-5 font-semibold">{t('economy.lbl_pkg_name')}</th>
                    <th className="py-3 px-4 font-semibold text-right">{t('economy.lbl_price_vnd')}</th>
                    <th className="py-3 px-4 font-semibold text-right">{t('economy.lbl_credit_amount')}</th>
                    <th className="py-3 px-4 font-semibold text-right">{t('economy.lbl_unit_rate')}</th>
                    <th className="py-3 px-5 font-semibold text-right">{t('economy.lbl_status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                  {packages.map((pkg) => {
                    const unitRate =
                      pkg.creditAmount > 0
                        ? Math.round(Number(pkg.priceVnd) / pkg.creditAmount)
                        : 0
                    const isToggling = togglingPkgId === pkg.id

                    return (
                      <tr
                        key={pkg.id}
                        onClick={() => {
                          if (packagesReadOnly) return
                          setEditingPackage(pkg)
                          setIsPkgModalOpen(true)
                        }}
                        className={`transition-colors group ${
                          packagesReadOnly
                            ? ''
                            : 'hover:bg-neutral-50/80 dark:hover:bg-white/[0.03] cursor-pointer'
                        }`}
                      >
                        <td
                          className={`py-3.5 px-5 font-medium text-gray-900 dark:text-gray-100 ${
                            packagesReadOnly
                              ? ''
                              : 'group-hover:text-[#007b8b] dark:group-hover:text-[#00c4de] group-hover:underline'
                          }`}
                        >
                          {pkg.packageName}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-right font-mono font-semibold tabular-nums text-gray-900 dark:text-white">
                          {formatVnd(pkg.priceVnd)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-right font-mono font-semibold tabular-nums text-[#007b8b] dark:text-[#00c4de]">
                          {pkg.creditAmount.toLocaleString('vi-VN')}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-right font-mono tabular-nums text-gray-500 dark:text-gray-400">
                          {formatVnd(unitRate)}
                        </td>
                        <td
                          className="py-3.5 px-5 whitespace-nowrap text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            disabled={packagesReadOnly || isToggling}
                            onClick={() => void handleTogglePackage(pkg)}
                            className={`font-medium transition-opacity ${
                              packagesReadOnly
                                ? 'cursor-default'
                                : 'hover:opacity-75 cursor-pointer'
                            } disabled:opacity-60 ${
                              pkg.isActive
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-gray-400 dark:text-gray-500'
                            }`}
                          >
                            {pkg.isActive
                              ? t('economy.status_pkg_active')
                              : t('economy.status_pkg_inactive')}
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <RewardRuleModal
        isOpen={isRuleModalOpen}
        editingRule={editingRule}
        isSubmitting={isSavingRule}
        onClose={() => {
          if (!isSavingRule) {
            setIsRuleModalOpen(false)
            setEditingRule(null)
          }
        }}
        onSubmit={handleSaveRule}
      />

      <TopupPackageModal
        isOpen={isPkgModalOpen}
        editingPackage={editingPackage}
        isSubmitting={isSavingPkg}
        onClose={() => {
          if (!isSavingPkg) {
            setIsPkgModalOpen(false)
            setEditingPackage(null)
          }
        }}
        onSubmit={handleSavePackage}
        onDelete={handleDeletePackage}
      />
    </div>
  )
}
