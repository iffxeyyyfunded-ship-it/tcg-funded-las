import axios from "axios";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api/v1";

export const apiClient = axios.create({
  baseURL: API_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Request interceptor to add auth token
apiClient.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("sb-access-token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Response interceptor for error handling
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      if (typeof window !== "undefined") {
        localStorage.removeItem("sb-access-token");
        window.location.href = "/auth/login";
      }
    }
    return Promise.reject(error);
  },
);

// Auth API
export const authApi = {
  syncProfile: (data: { email: string; fullName?: string }) =>
    apiClient.post("/auth/sync-profile", data),
  getProfile: () => apiClient.get("/auth/me"),
  updateProfile: (data: {
    fullName?: string;
    phone?: string;
    country?: string;
  }) => apiClient.put("/auth/profile", data),
};

// Market API
export const marketApi = {
  getPrices: () => apiClient.get("/market/prices"),
  getPrice: (symbol: string) => apiClient.get(`/market/prices/${symbol}`),
  getCandles: (
    symbol: string,
    interval: string = "1day",
    from?: string,
    to?: string,
  ) =>
    apiClient.get("/market/candles", {
      params: { symbol, interval, from, to },
    }),
  getSymbols: () => apiClient.get("/market/symbols"),
  getSymbolInfo: (symbol: string) =>
    apiClient.get(`/market/symbol/${symbol}/info`),
};

// Trading API
export const tradingApi = {
  placeMarketOrder: (data: {
    accountId: string;
    symbol: string;
    direction: "buy" | "sell";
    lots: number;
  }) => apiClient.post("/trading/orders/market", data),
  placeLimitOrder: (data: {
    accountId: string;
    symbol: string;
    direction: "buy" | "sell";
    lots: number;
    limitPrice: number;
  }) => apiClient.post("/trading/orders/limit", data),
  placeStopOrder: (data: {
    accountId: string;
    symbol: string;
    direction: "buy" | "sell";
    lots: number;
    stopPrice: number;
  }) => apiClient.post("/trading/orders/stop", data),
  closePosition: (tradeId: string) =>
    apiClient.post(`/trading/positions/${tradeId}/close`),
  modifyPosition: (
    tradeId: string,
    data: { sl?: number; tp?: number; lots?: number },
  ) => apiClient.put(`/trading/positions/${tradeId}`, data),
  getOpenPositions: (accountId: string) =>
    apiClient.get(`/trading/positions/${accountId}`),
  getTradeHistory: (accountId: string, page?: number, limit?: number) =>
    apiClient.get(`/trading/history/${accountId}`, { params: { page, limit } }),
  getPnLSummary: (accountId: string) =>
    apiClient.get(`/trading/pnl/${accountId}`),
};

// Accounts API
export const accountsApi = {
  getAll: () => apiClient.get("/accounts"),
  getSummary: () => apiClient.get("/accounts/summary"),
  getDetail: (id: string) => apiClient.get(`/accounts/${id}`),
  getProgress: (id: string) => apiClient.get(`/accounts/${id}/progress`),
  startChallenge: (id: string) =>
    apiClient.post(`/accounts/${id}/start-challenge`),
};

// Payments API
export const paymentsApi = {
  createStripeSession: (data: {
    accountType: string;
    accountSize: number;
    couponCode?: string;
  }) => apiClient.post("/payments/stripe/create-session", data),
  createRazorpayOrder: (data: {
    accountType: string;
    accountSize: number;
    couponCode?: string;
  }) => apiClient.post("/payments/razorpay/create-order", data),
  verifyRazorpay: (data: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }) => apiClient.post("/payments/razorpay/verify", data),
  getHistory: () => apiClient.get("/payments/history"),
};

// Payouts API
export const payoutsApi = {
  request: (data: {
    accountId: string;
    amount: number;
    paymentMethod: string;
    walletAddress?: string;
  }) => apiClient.post("/payouts/request", data),
  getAll: () => apiClient.get("/payouts"),
  getDetail: (id: string) => apiClient.get(`/payouts/${id}`),
  cancel: (id: string) => apiClient.delete(`/payouts/${id}`),
  getEligible: (accountId: string) =>
    apiClient.get(`/payouts/eligible/${accountId}`),
};

// Analytics API
export const analyticsApi = {
  getEquityCurve: (accountId: string, from?: string, to?: string) =>
    apiClient.get(`/analytics/${accountId}/equity-curve`, {
      params: { from, to },
    }),
  getStats: (accountId: string) =>
    apiClient.get(`/analytics/${accountId}/stats`),
  getHeatmap: (accountId: string) =>
    apiClient.get(`/analytics/${accountId}/heatmap`),
  getSymbolBreakdown: (accountId: string) =>
    apiClient.get(`/analytics/${accountId}/symbol-breakdown`),
};

// Notifications API
export const notificationsApi = {
  getAll: () => apiClient.get("/notifications"),
  markRead: (id: string) => apiClient.put(`/notifications/${id}/read`),
  markAllRead: () => apiClient.put("/notifications/read-all"),
  getCount: () => apiClient.get("/notifications/count"),
};

export default apiClient;
