/**
 * Centralized API Endpoints registry for SignTrustMap Web Application
 */

export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: '/api/v1/auth/login',
    REGISTER: '/api/v1/auth/register',
    ME: '/api/v1/auth/me',
    GOOGLE: '/api/v1/auth/google',
    GOOGLE_CALLBACK: '/api/v1/auth/google/callback',
    FORGOT_PASSWORD: '/api/v1/auth/forgot-password',
    VERIFY_OTP: '/api/v1/auth/verify-otp',
    RESEND_OTP: '/api/v1/auth/resend-otp',
    RESET_PASSWORD: '/api/v1/auth/reset-password',
  },
  USER: {
    PROFILE: '/api/v1/users/profile',
    UPDATE_PROFILE: '/api/v1/users/profile',
    STATS: '/api/v1/users/stats',
  },
  SIGNS: {
    MAP: '/api/v1/spatial/signs',
    DETAIL: (id: string) => `/api/v1/spatial/signs/${id}`,
    NEARBY: '/api/v1/spatial/signs/nearby',
    REPORT_ISSUE: (id: string) => `/api/v1/spatial/signs/${id}/report`,
  },
  CATALOG: {
    CATEGORIES: '/api/v1/catalog/categories',
    SIGN_TYPES: '/api/v1/catalog/sign-types',
    SIGN_TYPE_DETAIL: (id: number | string) => `/api/v1/catalog/sign-types/${id}`,
    PROPOSE_NEW: '/api/v1/reviews/missing-type',
  },
  SURVEY: {
    UPLOAD_VIDEO: '/api/v1/surveys/upload/video',
    UPLOAD_PHOTO: '/api/v1/surveys/upload/photo',
    UPLOAD_GPX: '/api/v1/surveys/upload/gpx',
    SUBMISSIONS: '/api/v1/surveys/submissions',
    SUBMISSION_DETAIL: (id: string) => `/api/v1/surveys/submissions/${id}`,
  },
  SUBMISSIONS: {
    BASE: '/api/v1/submissions',
    ME: '/api/v1/submissions/me',
    STATUS: (id: string) => `/api/v1/submissions/status/${encodeURIComponent(id)}`,
    PENDING: '/api/v1/submissions/me/pending',
    STATS: '/api/v1/submissions/me/stats',
    UPLOADS: (id: string) => `/api/v1/submissions/${encodeURIComponent(id)}/uploads`,
    CHUNKS: (sessionId: string) => `/api/v1/submissions/uploads/${encodeURIComponent(sessionId)}/chunks`,
    COMPLETE: (sessionId: string) => `/api/v1/submissions/uploads/${encodeURIComponent(sessionId)}/complete`,
    SUBMIT: (id: string) => `/api/v1/submissions/${encodeURIComponent(id)}/submit`,
    MANUAL_ANNOTATION: (id: string) =>
      `/api/v1/submissions/${encodeURIComponent(id)}/manual-annotation`,
    MEDIA_FILES: (id: string) =>
      `/api/v1/submissions/${encodeURIComponent(id)}/media-files`,
    DETAIL: (id: string) => `/api/v1/submissions/${encodeURIComponent(id)}`,
  },
  REVIEWS: {
    QUEUE: '/api/v1/reviews/queue',
    VOTE: (candidateId: string) => `/api/v1/reviews/${encodeURIComponent(candidateId)}/vote`,
    SKIP: (candidateId: string) => `/api/v1/reviews/candidates/${encodeURIComponent(candidateId)}/skip`,
    REPORT: (candidateId: string) => `/api/v1/reviews/candidates/${encodeURIComponent(candidateId)}/report`,
    CAN_NOT_IDENTIFY: (candidateId: string) => `/api/v1/reviews/candidates/${encodeURIComponent(candidateId)}/can-not-identify`,
    CANDIDATE_DETAIL: (candidateId: string) => `/api/v1/reviews/candidates/${encodeURIComponent(candidateId)}`,
    CHECK_IN: (candidateId: string) => `/api/v1/reviews/candidates/${encodeURIComponent(candidateId)}/check-in`,
    STATS: '/api/v1/reviews/me/stats',
    HISTORY: '/api/v1/reviews/me/history',
    TEST_REVIEW: '/api/v1/reviews/test-review',
    TEST_ASSIGN: '/api/v1/reviews/test-assign',
    MY_RECAPTURES: '/api/v1/reviews/me/recaptures',
    SUBMIT_RECAPTURE: (candidateId: string) =>
      `/api/v1/reviews/candidates/${encodeURIComponent(candidateId)}/recapture`,
    BOUNTY_AVAILABLE: '/api/v1/reviews/bounty-board/available',
    BOUNTY_MY_CLAIMS: '/api/v1/reviews/bounty-board/my-claims',
    BOUNTY_CLAIM: '/api/v1/reviews/bounty-board/claim',
    BOUNTY_ABANDON: (claimId: string) =>
      `/api/v1/reviews/bounty-board/${encodeURIComponent(claimId)}/abandon`,
  },
  WALLET: {
    BASE: '/api/v1/wallet',
    BALANCE: '/api/v1/wallet',
    TRANSACTIONS: '/api/v1/wallet/transactions',
    PACKAGES: '/api/v1/wallet/top-up/packages',
    TOPUP: '/api/v1/wallet/top-up',
    TOPUP_CUSTOM: '/api/v1/wallet/top-up/custom',
    PAYMENT_METHODS: '/api/v1/wallet/payment-methods',
  },
  PAYMENTS: {
    PACKAGES: '/api/v1/payments/packages',
    MY_ORDERS: '/api/v1/payments/orders/me',
    MY_ORDER_DETAIL: (orderCode: string) =>
      `/api/v1/payments/orders/me/${encodeURIComponent(orderCode)}`,
    VNPAY_CREATE: '/api/v1/payments/vnpay/create',
    VNPAY_RETURN: '/api/v1/payments/vnpay/return',
  },
  TASKS: {
    REVALIDATION_LIST: '/api/v1/tasks/revalidations',
    SUBMIT_VOTE: (taskId: string) => `/api/v1/tasks/revalidations/${taskId}/vote`,
  },
  REVALIDATION: {
    TASKS: '/api/v1/revalidation/tasks',
    TASKS_MAP: '/api/v1/revalidation/tasks/map',
    TASK_DETAIL: (id: string) => `/api/v1/revalidation/tasks/${encodeURIComponent(id)}`,
    CHECK_IN: (id: string) => `/api/v1/revalidation/tasks/${encodeURIComponent(id)}/check-in`,
    EVIDENCE: (id: string) => `/api/v1/revalidation/tasks/${encodeURIComponent(id)}/evidence`,
    EVIDENCE_QUEUE: '/api/v1/revalidation/evidence/queue',
    VOTE_EVIDENCE: (evidenceId: string) =>
      `/api/v1/revalidation/evidence/${encodeURIComponent(evidenceId)}/vote`,
  },
  NAVIGATION: {
    ROUTING_DIRECTIONS: '/api/v1/routing/directions',
    VEHICLE_MODES: '/api/v1/routing/vehicle-modes',
    SIGNS_ALONG_ROUTE: '/api/v1/signs/along-route',
    SIGNS_IN_BOUNDS: '/api/v1/signs',
    ADDRESS_SEARCH: '/api/v1/addresses/search',
    GEOCODING_SEARCH: '/api/v1/geocoding/search',
    GEOCODING_REVERSE: '/api/v1/geocoding/reverse',
    SAVED_PLACES: '/api/v1/places/saved',
    SAVED_ROUTES: '/api/v1/saved-routes',
    SAVED_ROUTE_DETAIL: (id: string) => `/api/v1/saved-routes/${encodeURIComponent(id)}`,
    SAVED_ROUTE_SIGNS: (id: string) => `/api/v1/saved-routes/${encodeURIComponent(id)}/signs`,
    RECENT_SEARCHES: '/api/v1/places/recent-searches',
    RECENT_SEARCH_DETAIL: (id: string) => `/api/v1/places/recent-searches/${id}`,
  },
} as const
