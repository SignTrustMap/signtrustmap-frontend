import { http } from '../client'
import i18n from '@/i18n'
import { API_ENDPOINTS } from '../endpoints'

export type ContributorRole = 'surveyor' | 'reviewer' | 'contributor' | 'driver'

export interface CreditApprovalItem {
  id: string
  userId?: string
  walletId?: string
  isWalletFrozen?: boolean
  user: {
    name: string
    email: string
    avatarBg: string
    role: ContributorRole
  }
  activityType: 'Khảo sát thực địa' | 'Kiểm duyệt cộng đồng' | 'Tái xác thực biển báo' | 'Nhiệm vụ hàng ngày' | string
  activityKey: 'survey' | 'review' | 'revalidation' | 'daily' | string
  amount: number
  riskLevel: 'Thấp' | 'Nghi vấn' | 'Cảnh báo gian lận' | string
  evidenceSummary: string
  createdAt: string
  status: 'Pending' | 'Approved' | 'Rejected'
  evidenceUrl?: string
  riskScore?: number
  riskReason?: string
  deviceModel?: string
  gpsDistance?: number
  payoutMethod?: string
  reviewedBy?: string
  reviewedAt?: string
}

export interface RewardRuleItem {
  id: number
  activityType: string
  baseAmount: number
  dailyLimit: number
  multiplierConfig?: Record<string, any> | null
  isActive: boolean
  effectiveFrom?: string | null
  effectiveTo?: string | null
  createdAt?: string
  updatedAt?: string
}

export interface UpdateRewardRuleInput {
  baseAmount?: number
  dailyLimit?: number
  multiplierConfig?: Record<string, any>
  isActive?: boolean
  effectiveFrom?: string
  effectiveTo?: string
}

export interface TopupPackageAdminItem {
  id: number
  packageName: string
  priceVnd: string | number
  creditAmount: number
  isActive: boolean
  orderCount?: number
  settledOrderCount?: number
}

export interface TopupPackagesPaginatedResponse {
  items: TopupPackageAdminItem[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export interface CreateTopupPackageInput {
  packageName: string
  priceVnd: number
  creditAmount: number
  isActive?: boolean
}

export interface UpdateTopupPackageInput extends Partial<CreateTopupPackageInput> {}

export interface ManualWalletAdjustmentInput {
  amount: number
  reason: string
  referenceType?: string
  referenceId?: string
}

export interface FreezeWalletInput {
  freeze: boolean
  reason: string
}

export type PaymentOrderStatus = 'PENDING' | 'SUCCESS' | 'FAILED' | 'EXPIRED'

export interface AdminPaymentOrderItem {
  id: string
  orderCode: string
  userId: string
  user?: {
    id: string
    email?: string
    fullName?: string
  } | null
  packageId?: number | null
  package?: {
    id: number
    packageName: string
  } | null
  amountVnd: number | string
  creditAmount: number
  gateway: string
  status: PaymentOrderStatus | string
  createdAt: string
  updatedAt: string
}

export interface PaymentOrdersSummaryResponse {
  totalOrders: number
  totalSettledAmountVnd?: number
  totalSettledCredits?: number
  byStatus?: Record<string, { count: number; amountVnd: number }>
  byGateway?: Record<string, { total: number; settled: number; settledAmountVnd: number }>
}

export interface PaginatedPaymentOrdersResponse {
  items: AdminPaymentOrderItem[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export interface QueryAdminPaymentOrdersParams {
  page?: number
  pageSize?: number
  status?: string
  gateway?: string
  search?: string
  sortBy?: 'createdAt' | 'updatedAt' | 'amountVnd' | 'status'
  sortOrder?: 'ASC' | 'DESC'
}

export interface CreditApprovalQueryParams {
  status?: string
  role?: string
  risk?: string
  search?: string
  page?: number
  pageSize?: number
}

export interface CreditApprovalDecisionInput {
  decision: 'Approved' | 'Rejected'
  reason?: string
}

export interface PaginatedCreditApprovalsResponse {
  items: CreditApprovalItem[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export const economyService = {
  // ── Dynamic Reward Rules (Admin Rewards) ────────────────────────
  getRules: async (): Promise<RewardRuleItem[]> => {
    return http.get<RewardRuleItem[]>(API_ENDPOINTS.ECONOMY.RULES)
  },

  getRuleById: async (id: number): Promise<RewardRuleItem> => {
    return http.get<RewardRuleItem>(API_ENDPOINTS.ECONOMY.RULE_DETAIL(id))
  },

  updateRule: async (id: number, data: UpdateRewardRuleInput): Promise<RewardRuleItem> => {
    return http.put<RewardRuleItem>(API_ENDPOINTS.ECONOMY.RULE_DETAIL(id), data)
  },

  toggleRule: async (id: number): Promise<RewardRuleItem> => {
    return http.patch<RewardRuleItem>(API_ENDPOINTS.ECONOMY.RULE_TOGGLE(id))
  },

  // ── User Wallet Adjustments & Anti-Fraud ────────────────────────
  adjustWalletBalance: async (walletId: string, data: ManualWalletAdjustmentInput): Promise<any> => {
    return http.post<any>(API_ENDPOINTS.ECONOMY.WALLET_ADJUST(walletId), data)
  },

  freezeWallet: async (walletId: string, data: FreezeWalletInput): Promise<any> => {
    return http.patch<any>(API_ENDPOINTS.ECONOMY.WALLET_FREEZE(walletId), data)
  },

  // ── Credit & Reward Approval Review (Xét duyệt điểm thưởng) ─────
  getCreditApprovals: async (
    params?: CreditApprovalQueryParams
  ): Promise<PaginatedCreditApprovalsResponse> => {
    try {
      const res = await http.get<any>(API_ENDPOINTS.ECONOMY.CREDITS_APPROVAL.BASE, { params })
      const raw = res?.data ?? res

      if (raw && (Array.isArray(raw.items) || Array.isArray(raw))) {
        const rawItems: any[] = Array.isArray(raw.items) ? raw.items : raw
        const items: CreditApprovalItem[] = rawItems.map((r: any) => ({
          id: r.id || `CRD-${Math.floor(1000 + Math.random() * 9000)}`,
          userId: r.userId || r.user_id,
          walletId: r.walletId || r.wallet_id || r.userId,
          isWalletFrozen: !!(r.isWalletFrozen || r.wallet_is_frozen),
          user: {
            name: r.user?.name || r.userName || r.user_name || i18n.t('ops:map_svc.contributor_default_name'),
            email: r.user?.email || r.userEmail || r.user_email || '',
            avatarBg: r.user?.avatarBg || 'bg-[#dbeafe] text-[#1d4ed8]',
            role: r.user?.role || r.role || 'surveyor',
          },
          activityType: r.activityType || i18n.t('ops:map_svc.activity_field_survey'),
          activityKey: r.activityKey || 'survey',
          amount: Number(r.amount ?? r.rewardAmount ?? r.reward_amount ?? 0),
          riskLevel:
            r.riskLevel ||
            (r.riskScore > 80
              ? i18n.t('ops:map_svc.risk_fraud_alert')
              : r.riskScore > 40
                ? i18n.t('ops:map_svc.risk_suspicious')
                : i18n.t('ops:map_svc.risk_low')),
          evidenceSummary: r.evidenceSummary || r.title || i18n.t('ops:map_svc.evidence_default_summary'),
          createdAt: r.createdAt || (r.created_at ? new Date(r.created_at).toLocaleString('vi-VN') : ''),
          status: r.status || (r.rewardStatus === 'PAID' ? 'Approved' : r.rewardStatus === 'REJECTED' ? 'Rejected' : 'Pending'),
          evidenceUrl: r.evidenceUrl || r.firstImg,
          riskScore: r.riskScore !== undefined ? Number(r.riskScore) : undefined,
          riskReason: r.riskReason,
          deviceModel: r.deviceModel,
          gpsDistance: r.gpsDistance,
          payoutMethod: r.payoutMethod || i18n.t('ops:map_svc.payout_wallet_default'),
          reviewedBy: r.reviewedBy,
          reviewedAt: r.reviewedAt,
        }))

        return {
          items,
          total: raw.total ?? items.length,
          page: raw.page ?? (params?.page ?? 1),
          pageSize: raw.pageSize ?? (params?.pageSize ?? 10),
          totalPages: raw.totalPages ?? (Math.ceil((raw.total ?? items.length) / (params?.pageSize ?? 10)) || 1),
        }
      }
    } catch (err) {
      console.warn('[EconomyService] Backend credit approvals unavailable:', err)
    }

    // Zero mock fallback - return empty list on API error / unavailability
    return {
      items: [],
      total: 0,
      page: params?.page ?? 1,
      pageSize: params?.pageSize ?? 10,
      totalPages: 0,
    }
  },

  decideCreditApproval: async (
    id: string,
    data: CreditApprovalDecisionInput
  ): Promise<{ id: string; status: 'Approved' | 'Rejected'; reason?: string }> => {
    const res = await http.post<any>(API_ENDPOINTS.ECONOMY.CREDITS_APPROVAL.DECIDE(id), data)
    const unwrapped = res?.data ?? res
    return {
      id,
      status: data.decision,
      reason: data.reason,
      ...unwrapped,
    }
  },

  // ── Top-up Packages (Admin CRUD) ─────────────────────────────────
  getTopupPackages: async (): Promise<{ items: TopupPackageAdminItem[]; readOnlyFallback: boolean }> => {
    try {
      const res = await http.get<TopupPackageAdminItem[] | TopupPackagesPaginatedResponse>(
        API_ENDPOINTS.ECONOMY.TOPUP_PACKAGES,
        {
          params: {
            page: 1,
            pageSize: 100,
            excludeCustom: 'true',
          },
        }
      )
      const items = Array.isArray(res) ? res : Array.isArray(res?.items) ? res.items : []
      return { items, readOnlyFallback: false }
    } catch (err: any) {
      const status = err?.statusCode ?? err?.response?.status
      if (status === 404) {
        const publicRes = await http.get<TopupPackageAdminItem[]>(
          API_ENDPOINTS.ECONOMY.TOPUP_PACKAGES_PUBLIC
        )
        return { items: Array.isArray(publicRes) ? publicRes : [], readOnlyFallback: true }
      }
      throw err
    }
  },

  createTopupPackage: async (data: CreateTopupPackageInput): Promise<TopupPackageAdminItem> => {
    return http.post<TopupPackageAdminItem>(API_ENDPOINTS.ECONOMY.TOPUP_PACKAGES, data)
  },

  updateTopupPackage: async (
    id: number,
    data: UpdateTopupPackageInput
  ): Promise<TopupPackageAdminItem> => {
    return http.put<TopupPackageAdminItem>(API_ENDPOINTS.ECONOMY.TOPUP_PACKAGE_DETAIL(id), data)
  },

  toggleTopupPackage: async (id: number): Promise<TopupPackageAdminItem> => {
    return http.patch<TopupPackageAdminItem>(API_ENDPOINTS.ECONOMY.TOPUP_PACKAGE_TOGGLE(id))
  },

  deleteTopupPackage: async (
    id: number,
    hard = true
  ): Promise<{ deleted: boolean; hardDeleted?: boolean; id: number; isActive?: boolean }> => {
    return http.delete<{ deleted: boolean; hardDeleted?: boolean; id: number; isActive?: boolean }>(
      API_ENDPOINTS.ECONOMY.TOPUP_PACKAGE_DETAIL(id),
      { params: { hard: hard ? 'true' : 'false' } }
    )
  },

  cleanupCustomTopupPackages: async (): Promise<{ deactivated: number; deleted: number }> => {
    return http.post<{ deactivated: number; deleted: number }>(
      API_ENDPOINTS.ECONOMY.TOPUP_PACKAGES_CLEANUP
    )
  },

  // ── Admin Payment Orders ─────────────────────────────────────────
  getPaymentOrdersSummary: async (params?: {
    from?: string
    to?: string
  }): Promise<PaymentOrdersSummaryResponse> => {
    return http.get<PaymentOrdersSummaryResponse>(API_ENDPOINTS.ECONOMY.PAYMENT_ORDERS_SUMMARY, {
      params,
    })
  },

  getPaymentOrders: async (
    params?: QueryAdminPaymentOrdersParams
  ): Promise<PaginatedPaymentOrdersResponse> => {
    return http.get<PaginatedPaymentOrdersResponse>(API_ENDPOINTS.ECONOMY.PAYMENT_ORDERS, {
      params,
    })
  },

  getPaymentOrderDetail: async (id: string): Promise<AdminPaymentOrderItem & Record<string, any>> => {
    return http.get<AdminPaymentOrderItem & Record<string, any>>(
      API_ENDPOINTS.ECONOMY.PAYMENT_ORDER_DETAIL(id)
    )
  },

  updatePaymentOrderStatus: async (
    id: string,
    data: { status: 'SUCCESS' | 'FAILED' | 'EXPIRED'; reason: string }
  ): Promise<AdminPaymentOrderItem> => {
    return http.patch<AdminPaymentOrderItem>(API_ENDPOINTS.ECONOMY.PAYMENT_ORDER_STATUS(id), data)
  },

  expireStalePaymentOrders: async (
    olderThanMinutes = 60
  ): Promise<{ expiredCount: number }> => {
    return http.post<{ expiredCount: number }>(
      API_ENDPOINTS.ECONOMY.PAYMENT_ORDERS_EXPIRE_STALE,
      { olderThanMinutes }
    )
  },
}

export const EconomyService = economyService
