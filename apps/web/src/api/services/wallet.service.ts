import { http } from '../client'
import { API_ENDPOINTS } from '../endpoints'

export interface WalletTransaction {
  id: string
  amount: number
  balanceAfter?: number | null
  transactionType: string
  referenceType?: string | null
  referenceId?: string | null
  idempotencyKey?: string
  metadata?: any
  description: string
  createdAt: string
}

export interface WalletResponse {
  wallet: {
    id: string
    userId: string
    balance: number
    isFrozen?: boolean
    updatedAt: string
  }
  recentTransactions: WalletTransaction[]
}

export interface TransactionsResponse {
  items: WalletTransaction[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export interface TopUpPackage {
  id: number
  packageName: string
  priceVnd: string
  creditAmount: number
  isActive: boolean
}

export interface PaymentGatewayOption {
  id: 'VIETQR' | 'MOMO' | 'VNPAY'
  name: string
}

export interface MyPaymentOrderDetail {
  id: string
  orderCode: string
  packageId: number
  amountVnd: number
  gateway: string
  status: 'PENDING' | 'SUCCESS' | 'FAILED' | 'EXPIRED' | string
  paidAt?: string | null
  createdAt: string
  package?: {
    id: number
    packageName: string
    creditAmount: number
    priceVnd: number
  } | null
}

export interface TopUpOrderResponse {
  paymentOrder: {
    id: string
    orderCode: string
    packageId: number
    packageName?: string
    amountVnd: string
    creditAmount?: number
    gateway: string
    status: string
    createdAt: string
  }
  payUrl?: string
  deeplink?: string
  qrCodeUrl?: string
  bankInfo?: {
    bankId: string
    accountNo: string
    accountName: string
    amount: number
    transferContent: string
  }
  message: string
}

export const DEFAULT_TOP_UP_PACKAGES: TopUpPackage[] = [
  { id: 1, packageName: 'Gói Khởi đầu', priceVnd: '50000.00', creditAmount: 50, isActive: true },
  { id: 2, packageName: 'Gói Tiêu chuẩn', priceVnd: '100000.00', creditAmount: 100, isActive: true },
  { id: 3, packageName: 'Gói Chuyên nghiệp', priceVnd: '200000.00', creditAmount: 200, isActive: true },
  { id: 4, packageName: 'Gói Doanh nghiệp', priceVnd: '500000.00', creditAmount: 500, isActive: true },
]

export const AVAILABLE_PAYMENT_GATEWAYS: PaymentGatewayOption[] = [
  { id: 'VIETQR', name: 'Chuyển khoản VietQR' },
  { id: 'MOMO', name: 'Ví MoMo' },
  { id: 'VNPAY', name: 'VNPay' },
]

export interface CreateVnpayPaymentPayload {
  packageId?: number
  customAmount?: number
  returnUrl?: string
  bankCode?: string
  locale?: 'vn' | 'en'
  idempotencyKey?: string
}

export interface VnpayReturnVerifyResponse {
  success: boolean
  responseCode: string
  orderCode: string
  status: string
  amountVnd: number
  credited: boolean
  creditAmount: number
  transactionNo: string | null
  bankCode: string | null
  message: string
}

function sortPackagesByPrice(items: TopUpPackage[]): TopUpPackage[] {
  return [...items]
    .filter((pkg) => pkg.isActive !== false)
    .sort((a, b) => {
      const priceDiff = Number(a.priceVnd || 0) - Number(b.priceVnd || 0)
      if (priceDiff !== 0) return priceDiff
      return (a.creditAmount || 0) - (b.creditAmount || 0)
    })
}

export const walletService = {
  /**
   * Get user wallet balance and recent transactions
   */
  getWallet: async (): Promise<WalletResponse> => {
    return http.get<WalletResponse>(API_ENDPOINTS.WALLET.BASE)
  },

  /**
   * Paginated list of transactions
   */
  getTransactions: async (params?: {
    page?: number
    pageSize?: number
    type?: string
    from?: string
    to?: string
  }): Promise<TransactionsResponse> => {
    return http.get<TransactionsResponse>(API_ENDPOINTS.WALLET.TRANSACTIONS, { params })
  },

  /**
   * Get available top-up packages sorted by price ascending
   */
  getTopupPackages: async (): Promise<TopUpPackage[]> => {
    try {
      const data = await http.get<TopUpPackage[]>(API_ENDPOINTS.WALLET.PACKAGES)
      if (Array.isArray(data) && data.length > 0) {
        return sortPackagesByPrice(data)
      }
    } catch {
      // try payments endpoint fallback
    }

    try {
      const fallback = await http.get<TopUpPackage[]>(API_ENDPOINTS.PAYMENTS.PACKAGES)
      if (Array.isArray(fallback) && fallback.length > 0) {
        return sortPackagesByPrice(fallback)
      }
    } catch {
      // use default fallback
    }

    return sortPackagesByPrice(DEFAULT_TOP_UP_PACKAGES)
  },

  /**
   * Create credit top-up order
   */
  topUp: async (packageId: number, gateway: string = 'VIETQR', idempotencyKey?: string): Promise<TopUpOrderResponse> => {
    return http.post<TopUpOrderResponse>(API_ENDPOINTS.WALLET.TOPUP, {
      packageId,
      gateway,
      ...(idempotencyKey ? { idempotencyKey } : {}),
    })
  },

  /**
   * Create custom amount credit top-up order
   */
  topUpCustom: async (amount: number, gateway: string = 'VIETQR', idempotencyKey?: string): Promise<TopUpOrderResponse> => {
    return http.post<TopUpOrderResponse>(API_ENDPOINTS.WALLET.TOPUP_CUSTOM, {
      amount,
      gateway,
      ...(idempotencyKey ? { idempotencyKey } : {}),
    })
  },

  /**
   * Get my payment order status by orderCode
   */
  getMyOrder: async (orderCode: string): Promise<MyPaymentOrderDetail> => {
    return http.get<MyPaymentOrderDetail>(API_ENDPOINTS.PAYMENTS.MY_ORDER_DETAIL(orderCode))
  },

  /**
   * Create VNPay 2.1.0 payment order and get redirect payUrl
   */
  createVnpayPayment: async (
    payload: CreateVnpayPaymentPayload,
  ): Promise<TopUpOrderResponse> => {
    return http.post<TopUpOrderResponse>(API_ENDPOINTS.PAYMENTS.VNPAY_CREATE, payload)
  },

  /**
   * Verify VNPay return URL query parameters and settle order idempotently
   */
  verifyVnpayReturn: async (
    queryParams: Record<string, string>,
  ): Promise<VnpayReturnVerifyResponse> => {
    const search = new URLSearchParams(queryParams).toString()
    const url = search
      ? `${API_ENDPOINTS.PAYMENTS.VNPAY_RETURN}?${search}`
      : API_ENDPOINTS.PAYMENTS.VNPAY_RETURN
    return http.get<VnpayReturnVerifyResponse>(url)
  },
}
