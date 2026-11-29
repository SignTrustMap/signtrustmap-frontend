import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowsClockwise, CircleNotch, Plus } from '@phosphor-icons/react'
import PageHeader from '@/components/common/PageHeader'
import { useToast } from '@/context/ToastContext'
import { extractApiErrorMessage } from '@/api/client'
import {
  economyService,
  type CreateRewardRuleInput,
  type CreateTopupPackageInput,
  type RewardRuleItem,
  type TopupPackageAdminItem,
  type UpdateRewardRuleInput,
  type UpdateTopupPackageInput,
} from '@/api/services/economy.service'
import { RewardRuleModal } from './components/RewardRuleModal'
import { TopupPackageModal } from './components/TopupPackageModal'

const FEE_ACTIVITY_TYPES = new Set(['NAVIGATION_FEE', 'CUSTOM_PROFILE_SPEND'])

function formatVnd(amount: string | number): string {
  const num = Math.round(Number(amount) || 0)
  return `${new Intl.NumberFormat('vi-VN').format(num)} ₫`
}

export default function CreditRulesPage() {
  const { t } = useTranslation('ops')
  const toast = useToast()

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

  const existingRuleCodes = useMemo(() => rules.map((r) => r.activityType), [rules])

  const handleSaveRule = async (payload: CreateRewardRuleInput | UpdateRewardRuleInput) => {
    setIsSavingRule(true)
    try {
      if (editingRule) {
        const updated = await economyService.updateRule(
          editingRule.id,
          payload as UpdateRewardRuleInput
        )
        setRules((prev) => prev.map((r) => (r.id === updated.id ? updated : r)))
        toast.success(t('economy.toast_rule_updated'))
      } else {
        const created = await economyService.createRule(payload as CreateRewardRuleInput)
        setRules((prev) => [...prev, created])
        toast.success(t('economy.toast_rule_created'))
      }
      setIsRuleModalOpen(false)
      setEditingRule(null)
    } catch (err: any) {
      toast.error(extractApiErrorMessage(err) || t('economy.err_save_rule'))
    } finally {
      setIsSavingRule(false)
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
      await economyService.deleteTopupPackage(pkg.id)
      setPackages((prev) => prev.filter((p) => p.id !== pkg.id))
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

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-6 w-full text-left">
      <PageHeader
        title={t('economy.title')}
        actions={
          <button
            type="button"
            onClick={() => void fetchAll(true)}
            disabled={isLoading || isRefreshing}
            title={t('economy.btn_refresh')}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-[#E8E4E3] dark:border-white/15 bg-white dark:bg-[#0A171C] text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors disabled:opacity-60"
          >
            <ArrowsClockwise className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{t('economy.btn_refresh')}</span>
          </button>
        }
      />

      {/* Section 1: Credit Rates by Activity */}
      <section className="rounded-2xl border border-[#E8E4E3] dark:border-white/10 bg-white dark:bg-[#0A171C] shadow-xs overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-[#E8E4E3] dark:border-white/10">
          <h2 className="text-base font-semibold text-gray-900 dark:text-white">
            {t('economy.sec_rules')}
          </h2>
          <button
            type="button"
            onClick={() => {
              setEditingRule(null)
              setIsRuleModalOpen(true)
            }}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#007b8b] hover:bg-[#006977] px-4 py-2 text-sm font-medium text-white transition-colors shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>{t('economy.btn_add_rule')}</span>
          </button>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12 text-gray-500 dark:text-gray-400">
            <CircleNotch className="h-5 w-5 animate-spin text-[#007b8b]" />
          </div>
        ) : rulesError ? (
          <div className="px-6 py-8 text-sm text-red-600 dark:text-red-400">{rulesError}</div>
        ) : sortedRules.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-gray-500 dark:text-gray-400">
            {t('economy.empty_rules')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E8E4E3] dark:border-white/10 bg-gray-50/70 dark:bg-white/[0.02] text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                  <th className="px-6 py-3">{t('economy.lbl_activity_type')}</th>
                  <th className="px-4 py-3">{t('economy.lbl_rule_category')}</th>
                  <th className="px-4 py-3 text-right">{t('economy.lbl_base_amount')}</th>
                  <th className="px-4 py-3 text-right">{t('economy.lbl_daily_limit')}</th>
                  <th className="px-6 py-3 text-right">{t('economy.lbl_status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-white/5 text-sm">
                {sortedRules.map((rule) => {
                  const isFee = FEE_ACTIVITY_TYPES.has(rule.activityType)
                  const activityTitle = t(`economy.activities.${rule.activityType}`, {
                    defaultValue: rule.activityType,
                  })
                  const isToggling = togglingRuleId === rule.id

                  return (
                    <tr
                      key={rule.id}
                      onClick={() => {
                        setEditingRule(rule)
                        setIsRuleModalOpen(true)
                      }}
                      className="cursor-pointer hover:bg-[#007b8b]/[0.04] dark:hover:bg-[#00c4de]/[0.05] transition-colors"
                    >
                      <td className="px-6 py-3.5 font-medium text-gray-900 dark:text-white">
                        {activityTitle}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${
                            isFee
                              ? 'bg-[#007b8b]/10 text-[#007b8b] dark:bg-[#00c4de]/15 dark:text-[#00c4de]'
                              : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                          }`}
                        >
                          {isFee ? t('economy.cat_fee') : t('economy.cat_reward')}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-right font-semibold tabular-nums text-gray-900 dark:text-white">
                        {rule.baseAmount.toLocaleString('vi-VN')}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-right tabular-nums text-gray-600 dark:text-gray-300">
                        {rule.dailyLimit.toLocaleString('vi-VN')}
                      </td>
                      <td
                        className="px-6 py-3.5 whitespace-nowrap text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          disabled={isToggling}
                          onClick={() => void handleToggleRule(rule)}
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium transition-opacity hover:opacity-80 disabled:opacity-50 ${
                            rule.isActive
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                              : 'bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-400'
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
      </section>

      {/* Section 2: Credit Packages */}
      <section className="rounded-2xl border border-[#E8E4E3] dark:border-white/10 bg-white dark:bg-[#0A171C] shadow-xs overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-[#E8E4E3] dark:border-white/10">
          <h2 className="text-base font-semibold text-gray-900 dark:text-white">
            {t('economy.sec_topup')}
          </h2>
          {!packagesReadOnly && (
            <button
              type="button"
              onClick={() => {
                setEditingPackage(null)
                setIsPkgModalOpen(true)
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#007b8b] hover:bg-[#006977] px-4 py-2 text-sm font-medium text-white transition-colors shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>{t('economy.btn_add_package')}</span>
            </button>
          )}
        </div>

        {packagesReadOnly && (
          <div className="px-6 py-3 border-b border-amber-200/70 dark:border-amber-500/20 bg-amber-50/70 dark:bg-amber-500/10 text-xs font-medium text-amber-800 dark:text-amber-200">
            {t('economy.warn_packages_readonly')}
          </div>
        )}

        {isLoading ? (
          <div className="flex items-center justify-center py-12 text-gray-500 dark:text-gray-400">
            <CircleNotch className="h-5 w-5 animate-spin text-[#007b8b]" />
          </div>
        ) : packagesError ? (
          <div className="px-6 py-8 text-sm text-red-600 dark:text-red-400">{packagesError}</div>
        ) : packages.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-gray-500 dark:text-gray-400">
            {t('economy.empty_packages')}
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 z-10 bg-gray-50 dark:bg-[#0D1E25]">
                <tr className="border-b border-[#E8E4E3] dark:border-white/10 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                  <th className="px-6 py-3">{t('economy.lbl_pkg_name')}</th>
                  <th className="px-4 py-3 text-right">{t('economy.lbl_price_vnd')}</th>
                  <th className="px-4 py-3 text-right">{t('economy.lbl_credit_amount')}</th>
                  <th className="px-4 py-3 text-right">{t('economy.lbl_unit_rate')}</th>
                  <th className="px-6 py-3 text-right">{t('economy.lbl_status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-white/5 text-sm">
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
                      className={`transition-colors ${
                        packagesReadOnly
                          ? ''
                          : 'cursor-pointer hover:bg-[#007b8b]/[0.04] dark:hover:bg-[#00c4de]/[0.05]'
                      }`}
                    >
                      <td className="px-6 py-3.5 font-medium text-gray-900 dark:text-white">
                        {pkg.packageName}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-right font-semibold tabular-nums text-gray-900 dark:text-white">
                        {formatVnd(pkg.priceVnd)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-right font-semibold tabular-nums text-[#007b8b] dark:text-[#00c4de]">
                        {pkg.creditAmount.toLocaleString('vi-VN')}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-right tabular-nums text-gray-600 dark:text-gray-300">
                        {formatVnd(unitRate)}
                      </td>
                      <td
                        className="px-6 py-3.5 whitespace-nowrap text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          disabled={packagesReadOnly || isToggling}
                          onClick={() => void handleTogglePackage(pkg)}
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium transition-opacity ${
                            packagesReadOnly ? 'cursor-default' : 'hover:opacity-80'
                          } disabled:opacity-70 ${
                            pkg.isActive
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                              : 'bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-400'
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
      </section>

      <RewardRuleModal
        isOpen={isRuleModalOpen}
        editingRule={editingRule}
        existingCodes={existingRuleCodes}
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
